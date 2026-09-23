# A failed turn leaves no trace

The specification is the step "A failed turn leaves no trace" in `documentation/roadmap_and_milestones.md`, section "Current Milestone", milestone "Meeting polish — the meet-Otis step". Its decisions are closed. This plan makes a meeting turn binary like a conversation turn: either it ends in `reply_ready` and everything it wrote lands in one transaction, or nothing is stored.

## Design

### The commit function

The commit is `commit_meeting_turn` in a new module `src/storage/meeting_turn_commit.ts`. It mirrors `commit_conversation_turn` in `src/storage/conversation_turn_commit.ts`.

```ts
export async function commit_meeting_turn(parts: {
  user_id: string;
  meeting_kind: Meeting_kind;
  turn: Complete_meeting_turn;
  closes_meeting: boolean;
  staged_steps: readonly Storage_transaction_step[];
}): Promise<void>
```

It calls `run_storage_transaction_steps` once, with these arguments:

- `store_names`: `[meetings_store_name, notebooks_store_name, person_information_store_name]`, imported from `src/storage/indexed_db.ts`.
- `steps`: `append_meeting_turn_step({ user_id, meeting_kind, turn, closes_meeting })` first, then `...parts.staged_steps` in the order given.

The meeting composes no history bundle, so its `Turn_write_set` stages no history write, and no staged step touches `conversations` or `conversation_categories`. The transaction therefore needs only the three stores.

### The new pieces in `meeting_store.ts`

`Complete_meeting_turn` is an exported type: `Stored_meeting_turn & { messages: Message_param[]; message_id: string | null }`. It makes `tsc` refuse a commit of a turn without its transcript. The stored shape does not change: `Stored_meeting_turn` keeps `messages` and `message_id` optional, and `validate_stored_meeting_turn` and `is_meeting_wrapped` do not change.

`build_meeting_record(user_id: string, meeting_kind: Meeting_kind): Stored_meeting` is a module-private function that returns `{ user_id, meeting_kind, wrapped: false, created_at: new Date().toISOString(), turns: [] }`. It is the body of the `create` callback that `mutate_meeting` holds today.

`append_meeting_turn_step(parts: { user_id: string; meeting_kind: Meeting_kind; turn: Complete_meeting_turn; closes_meeting: boolean }): Storage_transaction_step` is exported. It returns a step that calls `handle.mutate_record<Stored_meeting>` with:

- `store_name`: `meetings_store_name`.
- `key`: `[parts.user_id, parts.meeting_kind]`.
- `validate`: `validate_stored_meeting`.
- `create`: `() => build_meeting_record(parts.user_id, parts.meeting_kind)`. The seam runs `change` on the created record and puts it, so the first successful turn creates the meeting record.
- `change`: push `parts.turn` onto `meeting.turns`; when `parts.closes_meeting` is true, set `meeting.wrapped = true`; return `"changed"`.
- `receive_outcome`: `() => continue_with()`. The outcome is `"created"` or `"written"`; `"absent"` cannot occur because `create` is given.

The step is synchronous and continues exactly once, as the `Storage_transaction_step` contract in `src/storage/seam/database_seam.ts` requires.

### Failure semantics of the commit

- A throw inside a staged step or a `change` callback, and an IndexedDB error, abort the transaction. `commit_meeting_turn` rejects with the original error. Nothing is stored, including the meeting record of a first turn. The application does not halt.
- A validation failure or an unusable key halts the application through `report_storage_failure`, as on every seam path.

### How the page runs a turn

`src/pages/onboarding/meet_otis_step.ts` has one turn function, `submit_new_turn`. `run_pending_turn` and `trailing_pending_turn` are removed, and their bodies merge into `submit_new_turn`.

The Send click handler:

```ts
send_button.addEventListener("click", () => {
  if (turn_in_flight) return;
  const text_at_send = prompt_input.value;
  const user_message = text_at_send.trim();
  if (!user_message) {
    status_line.textContent = text.prompt_box.type_something_first;
    return;
  }
  prompt_input.value = "";
  void submit_new_turn(user_message, false, text_at_send);
});
```

The rather-not-say click handler:

```ts
rather_not_say_button.addEventListener("click", () => {
  if (turn_in_flight) return;
  void submit_new_turn(text.onboarding.meet_otis.rather_not_say_button, true, null);
});
```

`submit_new_turn(user_message: string, wraps: boolean, text_at_send: string | null): Promise<void>` runs these steps in order:

1. `set_log_key("meet_otis")`, then `set_in_flight(true)`.
2. `const pending_turn = build_meeting_turn_record(user_message, wraps)`. The pending turn exists in memory only. It is not pushed onto `turns`. `build_meeting_turn_record` keeps its signature; it fixes `turn_id` and `created_at` at Send.
3. `reply_container.replaceChildren()`, `status_line.textContent = text.onboarding.meet_otis.waiting_for_otis_line`, `scroll_viewport_to_top()`.
4. `let committed = false;`, then a `try` block:
   1. Read the API key with `read_stored_api_key()`. When it is absent, set `status_line.textContent = text.prompt_box.no_api_key` and `return`.
   2. `const write_set = create_turn_write_set();` (from `src/otis/turn_write_set.ts`).
   3. Build `end_meeting_bundle` as today.
   4. `const replayed_turns = replayed_prefix_from_turns(turns);`. `turns` holds only committed turns, so the `.slice(0, -1)` of today goes.
   5. Build `user_context`, `recall_message`, `new_user_message`, `selected_model`, and `selected_effort` as today.
   6. Call `run_otis_turn` as today, with `tool_bundles: [...otis_tool_bundles(user_id, write_set), realm_tool_bundle, end_meeting_bundle]`.
   7. When `outcome.status !== "reply_ready"`, set the status line to `` `${text.conversation.thinking_interrupted} ${describe_reply_failure(outcome)}` `` and `return`.
   8. `const closes_meeting = wraps || otis_ended_meeting;`
   9. `const complete_turn: Complete_meeting_turn = { ...pending_turn, messages: compose_turn_transcript(recall_message, new_user_message, outcome), message_id: outcome.message_id };`
   10. `await commit_meeting_turn({ user_id, meeting_kind: meet_otis_meeting_kind, turn: complete_turn, closes_meeting, staged_steps: write_set.staged_steps() });`
   11. After the commit resolves: `turns.push(complete_turn)`, `committed = true`, `status_line.textContent = ""`. When `closes_meeting` is true: `wrapped = true` and `show_wrapped_state()`.
5. The `catch` block sets the status line to `text.conversation.thinking_interrupted` followed by the error message, as today.
6. The `finally` block runs, in this order: when `!committed && text_at_send !== null`, `prompt_input.value = text_at_send`; then `render_latest_reply()`; then `set_in_flight(false)`.

The in-memory state follows the commit's completion and never precedes it. No field of `pending_turn` is assigned before the commit, and nothing is pushed onto `turns` before the commit resolves.

### The in-memory state after each outcome

- `reply_ready` and the commit resolves: `turns` gains `complete_turn` as its last element. `wrapped` is `true` exactly when `closes_meeting` is `true`. The status line is empty.
- Absent API key, an outcome other than `reply_ready`, a throw from `run_otis_turn` or from any code before the commit, or a rejected commit: `turns` and `wrapped` are unchanged. The `Turn_write_set` is dropped with the function's scope. The status line shows the failure text.

### The textarea after each outcome

- Typed turn, committed: empty. The Send handler cleared it, and nothing writes it afterwards.
- Typed turn, any failure: exactly the value it held at Send, untrimmed (`text_at_send`).
- Rather-not-say turn, any outcome: `submit_new_turn` never writes the textarea. It holds what it held at the click.

### What does not change

- `initialize_meet_otis_step` keeps `discard_unwrapped_meeting` and the empty creation `write_person_information(user_id, "")` as direct writes outside any turn.
- The empty-Send branch keeps showing `text.prompt_box.type_something_first`. Only the retry through `trailing_pending_turn` goes.
- `set_in_flight` keeps `rather_not_say_button.hidden = turns.length > 0`. After a failed first typed turn, `turns` is empty and the button shows again. This is accepted for this step.
- The usage ledger (`record_model_usage`) and the diagnostics log are not staged.
- `direct_otis_tool_storage` stays, because `create_turn_write_set` reads the notebook through it.
- `src/storage/unwrapped_meeting_discard.ts` does not change.

## Implementation steps

1. Add the commit.
   - `src/storage/meeting_store.ts`: add the exported type `Complete_meeting_turn`, the module-private function `build_meeting_record`, and the exported function `append_meeting_turn_step`, as the Design section specifies. Change the `create` callback of `mutate_meeting` to `() => build_meeting_record(user_id, meeting_kind)`. Add the import of `Storage_transaction_step` from `./seam/database_seam`. Replace the comment on `Stored_meeting_turn.messages`, "Absent until the turn's reply is stored.", with: "Optional because stored meetings may hold turns written without them; `commit_meeting_turn` always writes `messages` and `message_id`."
   - New file `src/storage/meeting_turn_commit.ts`: `commit_meeting_turn` as the Design section specifies. Give it a doc comment stating that it commits a whole meeting turn as one transaction — the complete turn first, then every write the tools staged during the turn in staging order — and that either everything lands or nothing does.
   - `tsc` reports no errors: this step only adds code.
2. Rewrite the page's turn.
   - `src/pages/onboarding/meet_otis_step.ts`: rewrite the Send click handler, the rather-not-say click handler, and `submit_new_turn` as the Design section specifies. Remove `run_pending_turn` and `trailing_pending_turn`. Remove the imports of `append_meeting_turn`, `store_meeting_reply`, and `direct_otis_tool_storage`. Add the imports of `create_turn_write_set` from `../../otis/turn_write_set`, `commit_meeting_turn` from `../../storage/meeting_turn_commit`, and the type `Complete_meeting_turn` from `../../storage/meeting_store`. Keep the imports of `build_meeting_turn_record` and `Stored_meeting_turn`.
   - `tsc` reports no errors: `append_meeting_turn` and `store_meeting_reply` are still exported, and an unused export is not an error under `noUnusedLocals`.
3. Remove the replaced storage functions.
   - `src/storage/meeting_store.ts`: remove `append_meeting_turn`, `store_meeting_reply` with its comment, `Meeting_turn_absent_error`, and `mutate_meeting` with its comment. Remove the imports that become unused: `mutate_record` and `Record_change_answer`. Keep `read_record`, `build_meeting_turn_record`, both validators, `is_meeting_wrapped`, and `read_meeting`.
   - `src/otis/otis_tool_storage.ts`: replace the comment above `Otis_tool_storage` with: "How the notebook and person-information tools reach storage. Every turn, a conversation turn and a meeting turn alike, hands its tools a `Turn_write_set` (turn_write_set.ts), which stages the writes. `direct_otis_tool_storage` reads and writes the stores at once; the write set reads the notebook through it."
   - `src/otis/turn_write_set.ts`: in the comment above `create_turn_write_set`, replace "every staged write of a conversation turn" with "every staged write of a turn, a conversation turn or a meeting turn,". Add one sentence: "A meeting turn stages no history write, because it composes no history bundle."
   - `tsc` reports no errors in `src/`. `tsconfig.json` includes `tests/`, so a test file that imports `append_meeting_turn`, `store_meeting_reply`, or `Meeting_turn_absent_error` makes `tsc` report an error in that test file. The implementer does not edit `tests/`; such an error is handed to the test-writer, who rewrites that test against `commit_meeting_turn`.
4. Update the documentation.
   - Apply every change of the Documentation section below, in the files it names, except `documentation/roadmap_and_milestones.md`.
   - `tsc` is unaffected: this step changes only markdown.

## Documentation

### `documentation/platform/data_and_storage.md`

Section "Data model", the paragraph that begins "Conversations outside the conversation loop (meet-Otis)": replace the sentence "Every conversation with Otis is persisted; a transcript never lives only in memory." with:

"Every conversation with Otis is persisted turn by turn: a meeting turn is stored only when it succeeded, together with everything it wrote (Unsent prompts and atomic turns, below). `messages` and `message_id` are optional in the meeting-turn validator, because stored meetings may hold turns written without them; `commit_meeting_turn` always writes both."

Section "Unsent prompts and atomic turns", the introductory paragraph: replace the sentence "The meeting (`onboarding/meet_otis.md`) is outside this: its tools write immediately and its interruption restarts it." with:

"A meeting turn is binary in the same way (The atomic meeting turn, below). The meeting keeps no unsent prompt, and a reload restarts it (`onboarding/meet_otis.md`)."

Section "Unsent prompts and atomic turns": add a new subsection "### The atomic meeting turn" after the paragraph that begins "Not staged:" and before "### Turns in flight". It carries:

- Send starts the turn in `submit_new_turn` (`src/pages/onboarding/meet_otis_step.ts`). Nothing is written at Send, and the pending turn exists in memory only.
- During the turn, the notebook and person-information tools stage their writes in the turn's own `Turn_write_set`, and a read inside the same turn sees the turn's own staged writes. The meeting composes no history bundle, so it stages no history write.
- On `reply_ready`, `commit_meeting_turn` (`src/storage/meeting_turn_commit.ts`) writes, in one transaction over `meetings`, `notebooks`, and `person_information`: the complete turn first — `user_message`, `wraps`, `messages`, `message_id` — through `append_meeting_turn_step`, which creates the meeting record on the first turn and sets `wrapped` when the turn closes the meeting; then the staged writes in staging order.
- Any other outcome — an absent API key, an outcome other than `reply_ready`, or a throw — writes nothing. A message the person typed returns to the textarea exactly as it was at Send. A failed rather-not-say turn writes nothing to the textarea.
- Not staged, as in a conversation turn: the usage ledger and the diagnostics log. The empty person information that the meet-Otis step creates on load is a direct write outside any turn.

### `documentation/INDEX.md`

The entry for `platform/data_and_storage.md`: replace "the unsent prompts and the atomic conversation turn" with "the unsent prompts and the atomic conversation and meeting turns".

### `documentation/onboarding/meet_otis.md`

Section "Composition and tools": append a new paragraph after the existing one:

"A meeting turn is binary, like a conversation turn. The tools stage their writes in the turn's `Turn_write_set`, and on `reply_ready` one transaction stores the complete turn together with the staged writes (`platform/data_and_storage.md`, Unsent prompts and atomic turns). Any other outcome stores nothing. A message the person typed returns to the textarea exactly as it was at Send, and the person sends it again as a new turn. A failed "I'd rather not say at the moment" returns nothing to the textarea, because its text is the button's label, not something the person wrote."

Section "The meeting runs in one go", first paragraph: append the sentence "A failed turn is not an interruption: it stores nothing, the page stays, and only a reload restarts the meeting."

### `documentation/otis/prompt_composition.md`

The paragraph that begins "The tools that write reach storage through an `Otis_tool_storage`" is replaced in full with:

"The tools that write reach storage through an `Otis_tool_storage` (`src/otis/otis_tool_storage.ts`) handed to their bundle. Every turn hands them its own `Turn_write_set` (`src/otis/turn_write_set.ts`): the writes are staged, a read later in the same turn sees them, and they commit together with the turn only when it ends in a reply (`platform/data_and_storage.md`, Unsent prompts and atomic turns). A conversation turn stages notebook, person-information, and conversation-history writes. A meeting turn stages notebook and person-information writes, because it composes no history bundle."

### `documentation/otis/notebook.md`

Section on the notebook tools, the paragraph that begins "Every result is one line of plain language": replace the two sentences "In a conversation turn that is the turn's `Turn_write_set`: the effect is staged, a later read in the same turn sees it, and it commits with the turn only when the turn ends in a reply. In the meeting it is `direct_otis_tool_storage`, which writes to the store at once." with:

"That is the turn's `Turn_write_set`, in a conversation turn and in a meeting turn alike: the effect is staged, a later read in the same turn sees it, and it commits with the turn only when the turn ends in a reply."

Section "Person information", the paragraph that begins "The write goes through the same `Otis_tool_storage`": replace "staged in a conversation turn and committed with it, written at once in the meeting" with "staged in the turn, a conversation turn or a meeting turn, and committed with it".

### `documentation/roadmap_and_milestones.md`

No implementer edits this file. The main model applies these changes at the close, after the step is verified, because the roadmap step is the specification the verification reads.

The roadmap holds future work only, so the built step leaves it, and statements that name removed identifiers are corrected. The decisions of the other steps do not change.

- Remove the subsection "A failed turn leaves no trace".
- Remove the subsection "Rather-not-say with a pending turn is a dead branch". This step removes that branch together with `trailing_pending_turn`.
- Remove the subsection "`store_meeting_reply` raising is out of scope". The function no longer exists; a rejected `commit_meeting_turn` is a failed turn and stores nothing.
- Subsection "The state `wrapped_awaiting_continue`": replace "It opens when `store_meeting_reply` writes the closing reply and the `wrapped` flag in one transaction." with "It opens when `commit_meeting_turn` writes the closing turn and the `wrapped` flag in one transaction."
- Subsection "The rather-not-say offer is spent at the first Send": replace "Removal at the click, not after `append_meeting_turn` commits: the append-failure path pops the turn, which would restore any button whose visibility reads the turn count." with "Removal at the click, not after the turn commits: a failed first turn leaves `turns` empty, which would restore any button whose visibility reads the turn count." In the same subsection, replace "is what would otherwise return the button whenever the failed-turn step removes a record" with "is what returns the button after a failed first turn".

## Asserted behaviours

The test-writer turns each item into a test. Existing tests that call `append_meeting_turn`, `store_meeting_reply`, or `Meeting_turn_absent_error` are rewritten against `commit_meeting_turn` or removed, because those identifiers no longer exist. "Nothing stored" means: `read_meeting(user_id, "meet_otis")` returns `null` (or the record as it was before the turn), the notebook of the user is unchanged, and the person information of the user is unchanged.

### `commit_meeting_turn`

- With no meeting record for the user, a commit with `closes_meeting: false` creates the record with the given `user_id`, `meeting_kind` `"meet_otis"`, `wrapped: false`, and `turns` equal to exactly the given turn.
- With an existing meeting record of one turn, a commit appends the given turn as the second element of `turns` and leaves the first turn unchanged.
- A commit with `closes_meeting: true` stores `wrapped: true`.
- The stored turn carries the given `turn_id`, `user_message`, `wraps`, `created_at`, `messages`, and `message_id` unchanged.
- A commit whose staged steps are a notebook page write followed by a person-information write stores both, together with the turn.
- A commit whose staged steps are a write of notebook page "A" followed by a delete of notebook page "A" stores a notebook without page "A": the staged writes replay in staging order.
- A commit whose staged steps include a step that throws rejects with that step's error, and stores nothing: no meeting record for a first turn, the notebook unchanged, the person information unchanged.
- A stored meeting whose turn has neither `messages` nor `message_id` still reads through `read_meeting` without error.

### The meet-Otis page

- While the model request of the first typed turn is unresolved, `read_meeting` returns `null`: nothing is written at Send.
- While the model request is unresolved, a `person_information_write` the model made earlier in the same turn is not in storage: `read_person_information` returns `""`.
- Inside one turn, a `notebook_write_page` followed by a `notebook_read_page` of the same page in a later tool call of the same turn returns the written content.
- A typed turn that ends in `reply_ready` stores a meeting with one turn whose `user_message` is the trimmed text, whose `wraps` is `false`, and whose `messages` and `message_id` are present. The textarea is empty afterwards.
- A turn whose `person_information_write` and `notebook_write_page` precede a `reply_ready` outcome stores the person information and the notebook page together with the turn.
- A typed turn whose outcome is other than `reply_ready` (for example `refused`) stores nothing, and the textarea afterwards holds exactly the value it held at Send, including leading and trailing whitespace.
- A typed turn whose model request throws stores nothing, and the textarea afterwards holds exactly the value it held at Send.
- A typed turn whose `run_otis_turn` call ends in `reply_ready` but whose `commit_meeting_turn` call rejects stores nothing, keeps the composer shown and the Continue forward step hidden, and the textarea afterwards holds exactly the value it held at Send.
- A typed turn with no stored API key stores nothing, the status line shows `text.prompt_box.no_api_key`, and the textarea afterwards holds exactly the value it held at Send.
- A failed typed turn followed by a second Send runs the second turn as a new turn: its request's `replayed_turns` is empty, its new user message carries the second text, and after `reply_ready` the stored meeting holds exactly one turn, the second.
- After a failed typed turn, a Send with an emptied textarea does not start a model request: there is no retry of the failed turn.
- A second successful typed turn sends the first turn's stored `messages` as its `replayed_turns`, and the stored meeting holds both turns in order.
- A typed turn in which the model calls `end_meeting` and which ends in `reply_ready` stores `wrapped: true`, hides the composer, and shows the Continue forward step.
- A rather-not-say turn that ends in `reply_ready` stores one turn with `wraps: true` and `user_message` equal to `text.onboarding.meet_otis.rather_not_say_button`, and stores `wrapped: true`.
- A rather-not-say turn clicked with an empty textarea whose outcome is other than `reply_ready` stores nothing, leaves the textarea empty, and leaves the rather-not-say button not hidden.

Do not assert the rather-not-say button's visibility after a failed typed turn, and do not assert the status text of an empty Send. The later steps "The rather-not-say offer is spent at the first Send" and "Send is disabled on whitespace alone" change both.

## Out of scope

- "Send is disabled on whitespace alone". The empty-Send branch keeps showing `text.prompt_box.type_something_first`; only the retry through `trailing_pending_turn` goes in this step.
- "The rather-not-say offer is spent at the first Send". `set_in_flight` keeps `rather_not_say_button.hidden = turns.length > 0`, and the construction-time `hidden` assignment stays.
- "The meeting gates Home".
- "A confirmed-invalid API key is removed".
- "The unload guard covers the meeting". `begin_unload_guard` and `end_unload_guard` stay in `set_in_flight`.
- The state `wrapped_awaiting_continue`, which is vocabulary only. This step corrects only the identifier its roadmap text names.
