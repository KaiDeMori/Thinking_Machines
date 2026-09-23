# Unsent prompts and atomic turns

## Context

A person's typed text can be lost in a conversation today:

- The draft is one `turn_draft` per user in `thinking_machines.session_state.<user_id>`, not per conversation.
- The Home fixed action calls `clear_turn_draft()`, so leaving a conversation discards the text.
- Send clears the textarea and the draft. A turn that then fails is stored as a `complete` turn with a `resolved_status` notice, and its `user_prompt` is not offered back. After a network loss the person types the prompt again.
- A turn is not atomic. Tool effects (notebook, person information, conversation history) commit per call inside the tool loop, while the transcript commits once at the end. A request failure in a later round stores `messages: []`, keeps the effects, and writes `tool_results` rows that nothing renders.

The intended outcome:

- Everything a person types in a conversation's prompt box survives navigation, reload, a closed tab, a network loss, and a failed turn, per conversation, until the turn that sends it has succeeded.
- A conversation turn is binary. Either Otis completes the whole turn and everything commits in one transaction, or nothing is stored and the text is still in the prompt box.
- Switching between conversations keeps each conversation's unsent prompt.

The meet-Otis step is out of scope and keeps its behaviour.

## Decisions

- Name: `unsent_prompt`. It pairs with `Stored_turn.user_prompt`: the text is the `unsent_prompt` until Send, the `user_prompt` after it.
- Storage: localStorage, because the write must be synchronous for the save on `pagehide`, and because a conversation record carries every transcript and must not be rewritten per keystroke.
- One entry per user: `thinking_machines.unsent_prompts.<user_id>`, a map from `conversation_id` to text.
- The 1 s debounce stays. A browser input event handler that writes on every keystroke is out of scope.
- A single module-level `pagehide` listener runs the pending save. No `visibilitychange`: the app targets desktop only (`documentation/platform/technology.md`, Target platform).
- The unsent prompt is removed only after the successful turn has committed. Send does not remove it.
- `turn_draft` is dropped without migration. Its text is lost on update; the user announces this in the update note.
- Stored `awaiting_reply` turns are removed when their conversation is opened. Their text is not kept.
- Deleting a conversation removes its unsent prompt silently. Deleting a user removes the whole entry.
- Entries left behind by an interruption between two storage areas are accepted as unreachable leftovers.
- Every outcome other than `reply_ready` fails the turn: nothing is stored, the failure shows transiently, the text stays in the box. This includes `refused`, `reply_truncated`, `reply_empty`, `context_exhausted`, and `tool_rounds_exhausted`.
- No automatic re-send on load. A reload in flight is a failed turn.
- The unload guard stays: a reload in flight discards a reply that has been paid for.
- The meeting keeps immediate tool writes.
- Showing the person's prompt on every page is a separate milestone after this one.
- This milestone comes before "Meeting polish" in the roadmap.

## Design

### The unsent prompt store

New module `src/storage/unsent_prompt_store.ts`, beside `session_state_store.ts`, on `local_storage_seam.ts`.

- `unsent_prompts_key_prefix = "thinking_machines.unsent_prompts."`
- `Stored_unsent_prompts`: `Record<string, string>`, `conversation_id` to text.
- `validate_stored_unsent_prompts`: an object whose values are strings, built entry by entry like `validate_stored_notebook` builds `pages`.
- `read_unsent_prompt(user_id, conversation_id): string | null`
- `save_unsent_prompt(user_id, conversation_id, text)`: text that is empty after `trim()` removes the conversation's entry instead.
- `remove_unsent_prompt(user_id, conversation_id)`
- `delete_unsent_prompts(user_id)`: removes the whole key.
- The key is removed when the map becomes empty, the way `update_current_session_state` removes an empty session state.

The functions take `user_id` explicitly, unlike `session_state_store.ts`. A debounced save and the post-commit removal can run after navigation, so they must not depend on the current user at that moment.

The module comment carries the rationale that leaves `session_state_store.ts`: synchronous localStorage, so a save survives a reload.

### Session state

- Remove `turn_draft` from `Stored_session_state`, from `validate_stored_session_state`, and remove `read_turn_draft`, `save_turn_draft`, `clear_turn_draft`.
- The validator builds the record field by field, so a stored `turn_draft` disappears on the next session-state write. Archives carrying it still restore.
- Update the module comment: the router reads the active-conversation pointer and the onboarding resume step at boot, before any async work, so the reads must be synchronous.

### Backup, restore, deletion

- `src/backup/archive_validation.ts`: `JSON_entry_validator_for` returns `validate_stored_unsent_prompts` for keys starting with `unsent_prompts_key_prefix`, beside the session-state prefix check. The backup sweep picks the key up by its prefix without change.
- `src/storage/user_deletion.ts`: `delete_user` calls `delete_unsent_prompts(user_id)` beside `delete_session_state(user_id)`.
- `delete_conversation` (`src/storage/conversation_store.ts`): after its transaction resolves, and only when the record existed, call `remove_unsent_prompt` with the record's `user_id` and the `conversation_id`. The record is read inside the transaction today; capture its `user_id` there.

### Transaction steps in the seam

The turn commit chains operations from five stores in one transaction. The seam gets one generic building block in `src/storage/seam/database_seam.ts`:

- `Storage_transaction_step`: `(handle: Storage_transaction_handle, continue_with: () => void) => void`.
- `run_storage_transaction_steps({ store_names, steps })`: runs `run_storage_transaction` and chains the steps through their continuations.

The rules a step follows:

- It calls `continue_with` only after it has issued every request that depends on an earlier result of its own. IndexedDB executes requests in the order they are issued, and a read-modify-write issued before an earlier step's put would read the old value.
- It calls `continue_with` exactly once on every path, including every early return. A step that never continues leaves the later steps unissued, and IndexedDB commits whatever was issued so far.
- It is synchronous. It never awaits and is never an `async` function; it continues only from inside handle callbacks. A throw after an `await` would escape the seam's abort path. The `void` return type does not enforce this, so the rule goes into the type's doc comment.

`run_storage_transaction_steps` detects an unfinished chain. When the transaction completes and the last step has not called its continuation, it rejects with an error naming the index of the step that stalled. The partial commit cannot be undone at that point, but it surfaces instead of passing silently.

Each store exports the step for each write it owns. The existing single-operation function becomes a one-step transaction over that step, so each change exists once:

- `src/storage/conversation_store.ts`
  - `sort_conversation_step(conversation_id, sort_fields, sorted_at)` and `move_conversations_step(conversation_ids, category_id)`, from today's `operate` bodies. `sorted_at` becomes a parameter, so a staged sort writes the value the overlay showed. `sort_conversation` generates it and runs the step; `move_conversations` runs its step.
  - `delete_categories_left_empty` gains a continuation. It first removes the kept category from the set to check. With nothing left, it calls `continue_with` at once. Otherwise it calls `continue_with` once the last `receive_count` has run and issued its delete. Re-sorting a conversation into its current category leaves nothing to check, and that path must continue too.
  - `delete_conversation`, the third caller of `delete_categories_left_empty`, passes a continuation that ends its chain.
  - `append_turn_step(conversation_id, turn)`: mutates the conversation and pushes the turn; `absent` throws `Conversation_absent_error`.
- `src/storage/conversation_category_store.ts`
  - `build_category_record(user_id, name)`, extracted from `create_category` (id, normalised name, `created_at`).
  - `put_category_step(category)` and `rename_category_step(category_id, name)`. `create_category` and `rename_category` run them. `absent` in the rename step throws `Category_absent_error`.
- `src/storage/notebook_store.ts`: `write_notebook_page_step(user_id, page_title, markdown)` and `delete_notebook_page_step(user_id, page_title)` on `handle.mutate_record` with the existing `create`. `write_notebook_page` and `delete_notebook_page` run them.
- `src/storage/person_information_store.ts`: `write_person_information_step(user_id, content)` on `handle.put_record`. `write_person_information` runs it.
- `src/storage/tool_result_store.ts`: `put_tool_results_step(records)`. `write_tool_results_for_turn` is removed; the commit is its only caller.

### The atomic turn commit

New module `src/storage/conversation_turn_commit.ts`:

- `commit_conversation_turn({ conversation_id, turn, tool_results, staged_steps })` runs one `run_storage_transaction_steps` over `conversations`, `conversation_categories`, `notebooks`, `person_information`, and `tool_results`.
- Step order: `append_turn_step` first, so a conversation deleted meanwhile aborts before anything else is issued; then the staged steps in the order the tools staged them; then `put_tool_results_step`.
- Any throw aborts the whole transaction through the seam's abort-once rule. Nothing lands.

The staged writes are replayed as change steps against the stored records at commit time, never as final records computed during the turn. A person can go Home during a turn and delete a conversation a staged move targets. A replayed mutate then reports `absent` and aborts, while a put of a precomputed record would bring the deleted conversation back.

### Tool storage: direct and staged

The notebook and person-information tools serve both the meeting (immediate writes) and the conversation turn (staged writes). They take their storage access as a parameter instead of calling the stores.

New module `src/otis/otis_tool_storage.ts`:

- `Otis_tool_storage`:
  - `read_notebook_pages(user_id): Promise<Record<string, string>>`
  - `apply_notebook_effect(user_id, effect: Notebook_effect): Promise<void>`
  - `write_person_information(user_id, content): Promise<void>`
- `direct_otis_tool_storage`: today's behaviour, on `read_notebook`, `write_notebook_page`, `delete_notebook_page`, `write_person_information`.

Changes to the bundles:

- `create_notebook_dispatch(user_id, tool_storage)` and `notebook_tool_bundle(user_id, tool_storage)` read and apply through it. `evaluate_notebook_tool` stays pure and unchanged.
- `create_person_information_dispatch(user_id, tool_storage)` and `person_information_tool_bundle(user_id, tool_storage)` likewise.
- `otis_tool_bundles(user_id, tool_storage)`.
- `src/pages/onboarding/meet_otis_step.ts` passes `direct_otis_tool_storage`. This is the only change to the meeting, and its behaviour stays identical.

New module `src/otis/turn_write_set.ts`: `Turn_write_set` implements `Otis_tool_storage` for one conversation turn and adds the history access.

- Notebook: `apply_notebook_effect` stages the effect. `read_notebook_pages` reads the stored notebook and applies the staged effects in order (write sets the page, delete removes it), so Otis reads its own writes within the turn.
- Person information: `write_person_information` stages the content. No tool reads it back; it rides the recall message, which is built once at turn start.
- History:
  - `read_history_snapshot(user_id, active_conversation_id)`: `read_conversation_history_snapshot`, then the staged history writes applied by a pure overlay.
  - `stage_history_effect(user_id, effect)`: resolves a `Category_target` of kind `new` into a record from `build_category_record` at staging time. It stages the category creation followed by the sort or move with that `category_id`, so a later call in the same turn finds the category by name as `existing`.
- `staged_steps(): Storage_transaction_step[]`: the staged writes as store steps, in staging order.

The staged history write, in `src/conversation_history/staged_history_writes.ts`:

- `Staged_history_write`, one of:
  - `create_category` with a category record
  - `sort` with `conversation_id` and `sort_fields`
  - `move` with `conversation_ids` and `category_id`
  - `rename_category` with `category_id` and `new_name`
- `apply_staged_history_writes(snapshot, writes): Conversation_history_snapshot`, pure. It mirrors the store rules exactly:
  - the sort fields, including the `sorted_at` generated at staging time;
  - `category_id` on moved conversations;
  - the normalised name on rename;
  - the emptied-category rule: a category a sorted or moved conversation left is dropped when no conversation in the snapshot references it, except the target category.
- `to_storage_step(write)`: maps each write to the matching store step.

The emptied-category rule exists twice by necessity: as an index count inside the commit transaction, and in memory in the overlay. The asserted behaviours pin the two together: for each scenario, the overlaid snapshot equals the snapshot read after the commit.

Accepted: a legacy `awaiting_reply` turn in a conversation not yet opened stays visible to `conversation_history_read` and `conversation_history_search` until that conversation is opened once.

History tool changes (`src/conversation_history/`):

- `create_conversation_history_write_dispatch(user_id, active_conversation_id, write_set)`: reads through `write_set.read_history_snapshot`, evaluates as today, stages through `write_set.stage_history_effect`. The injectable `apply` parameter and `apply_conversation_history_write_effect` are removed.
- `create_conversation_history_read_dispatch(user_id, active_conversation_id, write_set)` reads through `write_set.read_history_snapshot`.
- Both bundle functions take the write set. History tools run only in conversation turns, so they have no direct mode. `sort_conversation_flow.ts` keeps calling `create_category` and `sort_conversation` directly.

Deliberately not staged:

- `record_model_usage`: the usage ledger records every response the provider billed.
- The diagnostics log.
- Server-side native tools.

### The conversation turn runner

`src/otis/conversation_turn.ts` replaces `execute_pending_turn` and `execute_pending_turn_unguarded`.

- `Conversation_turn_result`, one of:
  - `{ kind: "reply_ready" }`
  - `{ kind: "reply_failed"; reply_status: Stored_reply_status }`
  - `{ kind: "could_not_complete"; detail: string }`
- The registry: a module-level `Map<conversation_id, Registered_conversation_turn>`, where an entry holds the result promise and whether it has settled.
- `start_conversation_turn({ api_key, user_id, conversation_id, intent, user_prompt })`: registers the running turn. A start for a conversation whose turn is still running does nothing. A start replaces a settled entry.
- On settling:
  - `reply_ready` deletes the entry, since the committed turn is in storage.
  - A failure keeps the entry until a page has shown it. A person who went Home during the turn still sees the failure when they come back. That matters for notices that say what to do, such as `context_exhausted` and `access_rejected`.
- `registered_conversation_turn(conversation_id): Promise<Conversation_turn_result> | null`: the running turn, or the settled failure not yet shown.
- `dismiss_conversation_turn_failure(conversation_id)`: deletes a settled failure entry. The page calls it once it has rendered the failure.
- A reload loses the registry, so a failure pending at the reload is not shown. The turn never finished, and the text is in the box.

The run, which never rejects:

1. `begin_unload_guard()`; `end_unload_guard()` in `finally`.
2. `set_log_key(conversation_id)`; generate `turn_id` and `created_at`.
3. Read the conversation with `read_conversation_by_id(conversation_id)`, never through the active-conversation pointer, which can change during the turn. Absent: `could_not_complete`.
4. Prior turns are the stored turns whose status is not `awaiting_reply`.
5. No current user: `could_not_start` becomes `could_not_complete`.
6. Create a `Turn_write_set` and pass it to `otis_tool_bundles` and to both history bundles. The other bundles are unchanged.
7. Run the turn as today, or `resolve_thinking_visuals_debug_outcome` in debug mode. Logging (`turn_log`, `log_turn_start`, `log_turn_outcome`) is unchanged.
8. Any status other than `reply_ready`: `apply_artificial_thinking_delay()` as today, then return `reply_failed` with `to_stored_reply_status(outcome)`. Nothing is written.
9. `reply_ready`: the delay as today (skipped in debug mode). Build the turn record with `turn_status: "ready_to_reveal"`, `user_prompt`, `intent_id`, `messages` from `compose_turn_transcript`, and `message_id`. Call `commit_conversation_turn` with `to_stored_tool_results(turn_id, outcome.entries)` and `write_set.staged_steps()`. Then `remove_unsent_prompt(user_id, conversation_id)`. Return `reply_ready`.
10. Any throw: `could_not_complete` with the error message. A storage validation failure has already halted the application through the seam.

Removed:

- `max_send_attempts` and the attempt-cap branch.
- `record_send_attempt`, `store_resolved_failure`, `store_reply_awaiting_reveal`, `append_turn_to_conversation`, `build_pending_turn_record` in `conversation_store.ts`.
- `Turn_execution_result`.

`to_stored_reply_status`, `compose_turn_transcript`, `replayed_prefix_from_turns`, and `compose_new_user_message` stay.

Stored shapes stay readable:

- `turn_statuses` keeps `awaiting_reply`.
- `Stored_turn` keeps `send_attempt_count`.
- `Stored_reply_status` keeps `send_attempts_exhausted`.
- Stored resolved-failure turns keep rendering through `chat_notice_for`.

Comments on these fields state that they are read and never written.

### Legacy `awaiting_reply` turns

`remove_awaiting_reply_turns(conversation_id)` in `conversation_store.ts`:

- One `run_storage_transaction` over `conversations` and `tool_results`.
- It removes every `awaiting_reply` turn (`unchanged` when there is none) and deletes their rows through `delete_tool_results_of_turns`.
- `render_conversation_page` calls it before rendering when the read conversation holds such a turn, then works with the filtered turns.

### The prompt box

`src/pages/prompt_box.ts`:

- On construction, the user id is read once and captured. When `get_session()` returns a session (the Conversation page), the box restores `read_unsent_prompt(user_id, conversation_id)` into the textarea. The start page always opens empty.
- `input`:
  - The first input with non-whitespace text calls `session.persist_if_needed()` once. The conversation record exists before any unsent prompt has to survive an unload.
  - Pending saves live in a module-level `pending_unsent_prompt_saves: Map<conversation_id, () => void>`. Each prompt box keeps at most one entry, under its own conversation. A second box within the same second has its own entry, so neither overwrites the other.
  - Each input restarts the box's 1 s timer and sets its entry to a save function that captures the `user_id`, the `conversation_id`, and the textarea.
  - When the timer fires, it runs the box's own captured save and deletes the map entry only while that entry is still its own function. The timer is not cancelled by navigation, so a save pending when the person leaves still lands under the right conversation.
- `pagehide`: one module-level listener, installed on first use, runs every entry in `pending_unsent_prompt_saves` synchronously.
- Send:
  1. Check the API key, the session, and non-empty text as today.
  2. Disable the button.
  3. Cancel the timer, delete the box's entry from `pending_unsent_prompt_saves`, and run the save synchronously, so the stored unsent prompt equals the text being sent. Without the deletion, a `pagehide` after the successful commit would write the sent text back.
  4. Await `persist_if_needed()`.
  5. Call `start_conversation_turn` with the trimmed text as `user_prompt`.
  6. Call `on_turn_started()`.
  7. Re-enable the button.

  Send neither clears the textarea nor removes the unsent prompt.
- `clear_input()`: empties the textarea without writing storage. The page calls it after `reply_ready`, since the runner has already removed the entry.
- Removed:
  - `execute_request_on_send`, `on_turn_sent`, `on_reply_ready`, `on_reply_resolved`, `on_reply_failed`, `set_send_enabled`.
  - The `Conversation_absent_error` branch and its hard-coded message. A deleted conversation now fails the commit and shows as a failed turn.

`src/pages/conversation_session.ts`: `persist_if_needed` of a new session memoises its promise, so concurrent calls create the record once.

### The start page

`src/pages/conversation_start_page.ts`: `on_turn_started` navigates to `{ name: "conversation" }`. The turn is already registered, so the Conversation page follows it. `persist_if_needed` has set the pointer.

### The conversation page

`src/pages/conversation_page.ts`:

- Waiting states: `idle`, `thinking`, `ready`, and `failed` carrying a `Conversation_turn_failure`: either `reply_failed` with its `reply_status`, or `could_not_complete` with its `detail`.
- Mount:
  1. Read the conversation and remove legacy `awaiting_reply` turns.
  2. A registered turn for this conversation (`registered_conversation_turn`): follow it. A running turn shows `thinking` first; a settled failure shows `failed` at once.
  3. A `ready_to_reveal` turn: prepare the reveal, `ready`.
  4. Otherwise `idle`.

  `resume_unfinished_turn` is removed.
- `follow_registered_turn()`, used both on mount and from the prompt box's `on_turn_started`:
  - Render `thinking` unless the entry has settled, then await the registry promise.
  - `reply_ready`: `prompt_box.clear_input()`, prepare the reveal from storage, `ready`.
  - Any failure: `failed`, then `dismiss_conversation_turn_failure(conversation_id)`.
- The `failed` display, in `waiting_area`:
  - `failure_line` shows a new UI string, `conversation.turn_failed`.
  - A new `div.system-notice`, appended to `waiting_area` directly after `failure_line`, holds `chat_notice_for(reply_status)` rendered through `render_markdown_to_safe_html`, the same rendering a stored notice gets. It is visible only in `failed` with a `reply_failed`.
  - The existing `waiting_failure_detail` block holds the detail. It is visible only in `failed` with a `could_not_complete`.
  - No turn was stored, so the view stays on the last complete turn.
- The prompt box is visible while viewing the latest page in `idle` or `failed`. The sort action shows in `idle` or `failed` under its existing reply condition.
- `initial_waiting_state` no longer reads `awaiting_reply`.

### The Home fixed action

`src/ui/fixed_actions.ts`: the Home action on `conversation_start` and `conversation` keeps `clear_active_conversation_pointer()` and drops `clear_turn_draft()`.

### UI strings

- Add `conversation.turn_failed` to `UI_strings_contract.ts` and the three catalogs.
  - English: "Otis could not answer this time. Your prompt is still in the box below — send it again whenever you are ready."
  - German and Spanish are drafted by the implementer and flagged for the user's review.
- `conversation.thinking_interrupted` stays for the meeting.
- `conversation.no_api_key_detail` stays for `sort_conversation_flow.ts`.
- `conversation.intent_not_recognised` stays for the mount guard of the Conversation page; only its use in `resume_unfinished_turn` goes.

## Steps

The source steps are for the implementer. The gate after each is a clean `tsc`, and tests are not touched.

1. **Seam and store steps.**
   - `Storage_transaction_step` and `run_storage_transaction_steps`.
   - The store steps; the existing single-operation functions over them.
   - `delete_categories_left_empty` with its continuation.
   - No behaviour change.
2. **Unsent prompt store and its surroundings.**
   - `unsent_prompt_store.ts`.
   - Archive validation, user deletion, conversation deletion.
   - `remove_awaiting_reply_turns`.
   - `conversation_turn_commit.ts`.
3. **Tool storage.**
   - `otis_tool_storage.ts`, `turn_write_set.ts`, `staged_history_writes.ts`.
   - The bundle signature changes, the meeting passing `direct_otis_tool_storage`, the history dispatches on the write set.
4. **Turn runner.** The registry with `start_conversation_turn`, `registered_conversation_turn`, and `dismiss_conversation_turn_failure`, and the run, added beside the old runner, which the pages still call.
5. **Pages and strings.** Prompt box, `conversation_session.ts`, start page, conversation page, the Home action, `conversation.turn_failed`. With the pages switched over, the removals follow: the old runner and the old turn functions from `conversation_turn.ts` and `conversation_store.ts`, and `turn_draft` from session state, whose only callers are the prompt box and the Home action.
6. **Main model verification.** Read the diff against this plan; run `tsc`.
7. **Tests** (test agent, with read and write permission for `tests/`). Update and write tests from the asserted behaviours below and from the new code. Gate: the targeted vitest files, then `tsc`, one after the other.
8. **Documentation** (below).
9. **Browser check** (`Tasks/the_human_tests`): only the questions the unit tests cannot answer (below).

## Asserted behaviours

- A typed text is saved under its conversation 1 s after the last input, and a whitespace-only text removes the entry.
- `pagehide` runs the pending save.
- A pending save that fires after navigation writes under the `conversation_id` captured when it was scheduled.
- The prompt box on the Conversation page restores that conversation's unsent prompt; the start page opens empty.
- Two conversations keep separate unsent prompts.
- The Home action clears the pointer and leaves the unsent prompt in place.
- Send writes the current text synchronously and cancels the pending timer.
- Send neither clears the textarea nor removes the entry.
- A `reply_ready` turn commits the turn as `ready_to_reveal` together with its staged writes and its `tool_results` rows in one transaction. The unsent prompt is removed after the commit.
- Any other outcome stores nothing: no turn, no notebook change, no person-information change, no history change, no `tool_results` row. The unsent prompt stays.
- Within one turn, a notebook read sees the turn's own staged notebook writes.
- Within one turn, a history read sees the turn's own staged history writes: a created category, sorted and moved conversations, a renamed category, and a category emptied by a move.
- A commit whose staged move targets a conversation deleted during the turn aborts, and nothing lands.
- A commit for a deleted active conversation aborts, and nothing lands.
- The meeting's notebook and person-information writes still land immediately.
- Opening a conversation removes its `awaiting_reply` turns and their `tool_results` rows.
- Nothing re-sends on load.
- A mount while a turn is in flight shows `thinking` and follows the running turn.
- A second start for the same conversation while one is in flight does nothing.
- A turn that fails while no page follows it shows `failed` on the next mount of its conversation, once. The failure is dismissed after it has been shown.
- A start after a settled failure replaces the failure entry.
- Send deletes the box's pending save, so a `pagehide` after the commit writes nothing back.
- Two prompt boxes with pending saves inside the same second each save under their own conversation, and `pagehide` runs both.
- `delete_categories_left_empty` continues when the only category left is the kept one: a turn that re-sorts a conversation into its current category and then writes the notebook commits both.
- `run_storage_transaction_steps` rejects when a step never continues.
- A commit with several staged writes to the same record lands all of them: two notebook writes in one turn, and a category created and then renamed in one turn.
- For each history scenario above, the snapshot the overlay shows equals the snapshot read after the commit, `sorted_at` included.
- Deleting a conversation still deletes the categories it leaves empty.
- The `failed` state shows `conversation.turn_failed`, the notice or the detail, and the prompt box with the text.
- Stored resolved-failure turns still render their notice.
- Deleting a conversation removes its unsent prompt.
- Deleting a user removes the `unsent_prompts` key.
- Restore validates an `unsent_prompts` entry and refuses a malformed one.
- A stored `turn_draft` is dropped on the next session-state write, and an archive carrying it still restores.

Test files the change touches, by name:

- `tests/pages/prompt_box.test.ts`
- `tests/pages/conversation_page.test.ts`
- `tests/otis/conversation_turn.test.ts`
- `tests/otis/notebook_tools.test.ts`
- `tests/otis/person_information_tool.test.ts`
- `tests/otis/tool_composition.test.ts`
- `tests/conversation_history/conversation_history_write_tools.test.ts`
- `tests/conversation_history/conversation_history_read_tools.test.ts`
- `tests/storage/conversation_store.test.ts`
- `tests/storage/conversation_category_store.test.ts`
- `tests/storage/notebook_store.test.ts`
- `tests/storage/person_information_store.test.ts`
- `tests/storage/tool_result_store.test.ts`
- `tests/storage/session_state_store.test.ts`
- `tests/storage/user_deletion.test.ts`
- `tests/storage/seam/database_seam.test.ts`
- `tests/backup/archive_validation.test.ts`
- `tests/ui/fixed_actions.test.ts`
- `tests/localisation/UI_strings.test.ts`

New test files:

- `tests/storage/unsent_prompt_store.test.ts`
- `tests/storage/conversation_turn_commit.test.ts`
- `tests/otis/turn_write_set.test.ts`
- `tests/conversation_history/staged_history_writes.test.ts`

`tests/storage/seam_boundary.test.ts` must stay green: the new modules reach storage only through the seam.

## Documentation

- `documentation/platform/data_and_storage.md`
  - The localStorage key list: the new key; session state without `turn_draft`.
  - The Data model: user deletion; conversation deletion; the turn and its statuses, with `awaiting_reply`, `send_attempt_count`, and `send_attempts_exhausted` read and never written; failures not stored.
  - The Persist-early lifecycle section, rewritten around the unsent prompt and the atomic turn commit.
  - The storage seam: transaction steps.
  - Restore: four JSON entry kinds.
- `documentation/experience/application_flow.md`: the flowchart nodes for the draft and the pending turn; the Home fixed action; Structure; Conversation start (the hand-off); the lifecycle state diagram and its paragraph; the Conversation paragraph.
- `documentation/experience/thinking_time.md`: the waiting states and the failure display.
- `documentation/platform/technology.md`, Markdown rendering: the transient failure notice beside the stored one.
- `documentation/platform/model_refusals.md`: the conversation turn no longer stores a refused turn. The meeting sentence stays.
- `documentation/otis/prompt_composition.md` and `documentation/otis/notebook.md`: tool storage, staged writes, the meeting's direct writes.
- `documentation/experience/conversation_history.md`: the write dispatch stages instead of applying. The sentence that places the write bundle "beside the realm ternary in `execute_pending_turn_unguarded`" names a removed function.
- `documentation/Otis_Manual.md`:
  - Starting a conversation: the unsent prompt, per conversation, kept on Home.
  - Leaving and returning.
  - The reply.
  - When something fails.
  - The glossary: "draft" becomes "unsent prompt".
- `documentation/roadmap_and_milestones.md`: the new milestone "Unsent prompts and atomic turns" before "Meeting polish", pointing to this task file.
- `Status.md`: the current milestone and the next step.
- `documentation/misc/Issues.md`: remove "persist entered prompts per conversation", which moves into the roadmap by the file's own rule. Add "Show the prompt on every page".

## Browser check

Candidate questions only the browser answers, each one deterministic:

1. Type, reload within 1 s of the last keystroke: the text is back in the box.
2. Send with the network offline in devtools: the failure shows, the text is in the box, and no turn was added to the stored conversation.
3. A `talked_about` turn that sorts a conversation, then fails: the shelf is unchanged.

The flight plan is written after implementation, in the established shape.

## Verification

- `tsc` after every source step and after the test agent.
- Targeted vitest runs of the files listed above, never concurrently with `tsc`.
- `npm run build` once at the end.
- The browser check above, run by the user.
