# Conversation history — the plan

The plan for two milestones, M-Rename and M-History, scheduled ahead of the M-Tester release (`roadmap_and_milestones.md`). The work spans several sessions. Nothing described here is built unless the Progress section at the end says so. When M-History closes, the design sections of this file become `experience/conversation_history.md`, and this file is removed.

## How a session uses this file

1. `Status.md` names the current step.
2. Read the Vocabulary section, then the current step, then the design sections the step refers to.
3. Work the step in the usual rhythm: discuss, decide, build, browser check by the user, tests, docs.
4. Tick the step in Progress. At a milestone close, run the test reconciliation and update `Status.md`.

## Vocabulary

One name per thing, two to four words where a single word is ambiguous. The same name in code, docs, and UI.

- **conversation** — one exchange between the person and Otis, started from an intent button. The record, the store, the page. Replaces the term of art "Topic".
- **intent** — one of the buttons on the conversation start page. The intent sets the initial direction; the subject of the conversation drifts freely. Unchanged in code and stored data (`intent_id`).
- **earned intent** — an intent whose button appears only when a condition holds. Today the clouds intent; after M-History also the history intent. Replaces "dynamic topic".
- **topic** — plain English only: the subject of a conversation. Never an identifier, a heading, or a term of art after M-Rename.
- **conversation category** — the one-level container a conversation is sorted into. In UI text the short form "category" is allowed where the context is the shelf.
- **unsorted conversation** — a conversation without a category. The exception carries the word; a conversation with a category is simply a conversation.
- **sort** — the verb for giving a conversation its title, summary, and category. "Sort conversation" is the action label, `sort_conversation` the store function.
- **sort proposal** — what the model call returns: a title, a summary, and a category name.
- **the shelf** — the list of previous conversations on Home, as today.
- **categories region** and **unsorted region** — the two parts of the shelf.
- **shelf title** — what a row shows: the title if the conversation has one, else its first prompt line. A computed value, not a field.
- **abbreviated transcript** — a conversation rendered as text with every prompt whole and every reply cut to its head.
- **conversation history** — the feature: the shelf with categories, sorting, deletion, and Otis's access to previous conversations. `src/conversation_history/` in code.
- **conversation history overview** — one text rendering of the shelf: every category with its conversations, then the unsorted conversations. Used as the sort proposal's context and as a tool result.
- **meeting** — the meet-Otis conversation. Renamed from the current `conversations` store so the name is free for conversations.

## Principles

Distilled from the chat history of WinGPT (`https://github.com/KaiDeMori/WinGPT`, the `Taxonomy/` folder), which worked for years. Verified against its source: the classifier there saw only the folder names, the whole chat went in unchanged, and the form offered a summary box, a filename box, a category combobox with a "new category" entry, OK, and Reroll.

- **Positions are stable.** An entry never moves once it is placed. The only ordering is creation order. People remember the approximate position of an item and the position of the scrollbar; reordering by activity destroys that memory.
- **Every conversation starts unsorted.** A conversation leaves the unsorted region only through the person's act, never automatically.
- **The person judges, the machine files.** Only the person decides that a conversation is worth sorting, and whether it is worth keeping at all. Naming, summarising, and placing are model work.
- **Name late.** Title and summary are generated at sorting, from the whole conversation. A title from the first prompt is a guess about a conversation that has not happened yet.
- **The structure is emergent.** No predefined categories. A category is created by the sorting step when no existing one fits. An emptied category vanishes.
- **The classifier sees the structure.** The proposal call receives every category with the titles and summaries of its conversations.
- **Propose, confirm, edit.** One proposal, one dialog, three exits: sort, propose again, cancel. A wrong proposal costs one edit.
- **Categories are stable too.** Category order is creation order.
- **The store is readable outside the app.** The backup archive already carries every store as plain data.
- **Mark the exception, never the norm.** Only "unsorted" carries a word.

## Design

### Data model

Additive fields on the conversation record and one new object store. All of it lands before the first tester install, because the database version never changes and the restore check refuses an archive whose set of object stores differs from the live database (`platform/data_and_storage.md`).

`Stored_conversation` — object store `conversations`, key `conversation_id`, indexes `by_created_at`, `by_user`, and `by_category` on `category_id` (a conversation without the field is absent from that index, so the index holds exactly the conversations with a category):

- Existing fields: `conversation_id`, `user_id`, `intent_id`, `first_prompt_line`, `created_at`, `conversation_opening`, `turns[]`.
- `title?: string` — set at sorting. Required by the dialog, so present on every conversation with a category.
- `summary?: string` — set at sorting. May be empty.
- `category_id?: string` — present exactly when the conversation has a category.
- `sorted_at?: string` — ISO time of the last sort. Recorded because it is free now and costly later; nothing is ordered by it.

`Stored_conversation_category` — object store `conversation_categories`, key `category_id`, index `by_user`:

- `category_id` — `crypto.randomUUID()`.
- `user_id`.
- `name` — unique per user, compared trimmed, whitespace-collapsed, and case-insensitively.
- `created_at`.

No description on a category: the proposal call gets a better description from the titles and summaries of the conversations inside. One level, no nesting.

Session state (`session_state_store.ts`, localStorage, per user): `folded_category_ids?: string[]` — the categories the person folded shut on Home. Default open, so only the exceptions are stored.

`tool_results` keeps its compound key `[turn_id, tool_use_id]` and its `by_turn_id` index; deleting a conversation finds its rows through that index, per turn, and deletes them.

### Store functions

In `conversation_store.ts` and a new `conversation_category_store.ts`:

- `read_conversations_for_user(user_id)` — every conversation of the user in creation order, ascending. Callers order further.
- `read_categories_for_user(user_id)` — creation order, ascending.
- `create_category(user_id, name)`.
- `rename_category(category_id, name)`.
- `sort_conversation(conversation_id, { title, summary, category_id })` — writes the four sort fields. If the previous category is now empty, it is deleted. One transaction across `conversations` and `conversation_categories`, so the move and the vanishing land together.
- `move_conversations(conversation_ids, category_id)` — the category only; the same emptied-category rule.
- `delete_conversation(conversation_id)` — the record, its `tool_results` rows (by the `by_turn_id` index, per turn), then the emptied-category rule. One transaction across three stores.
- `find_category_by_name(categories, name)` — pure. Trim, collapse whitespace, compare case-insensitively. The one matching rule for the dialog and the tools.

`run_write_transaction` takes one store name today. The multi-store writes need a sibling that opens one `readwrite` transaction over several stores and hands the callback the transaction. Inside it, every follow-up request is issued from the previous request's `onsuccess` handler and nothing is awaited, the way `mutate_conversation` chains its get and its put: a transaction stays open while a request issued from a callback is pending and auto-commits the moment none is. The emptied-category rule is one `count` on the `by_category` index for the previous `category_id`, issued after the conversation's own write, followed by a `delete` on `conversation_categories` when the count is zero. `delete_conversation` finds the `tool_results` rows with `getAllKeys` on the `by_turn_id` index for each turn and deletes them in the same chain.

### Home

The shelf grouped into the two regions, the categories region above the unsorted region:

```
Otis                                                      Configuration
[Start new conversation]

Previous conversations

▾ Physics
    Mar 12, 2026, 9:14 PM    Black holes and what falls in            ×
    Jun 3, 2026, 10:40 PM    Entropy, and why the coffee cools        ×
▸ Cooking (4)
▾ Family
    Jul 21, 2026, 8:02 PM    Grandma's garden, as she told it         ×

Unsorted
    Sep 18, 2026, 1:12 AM    what is the difference between a…        ×
    Sep 17, 2026, 11:05 PM   I keep thinking about the sea            ×
```

- **Categories region.** One native `<details>` per category, in creation order, the name in its `<summary>`. Inside, the category's conversations in creation order, oldest first, so a category reads as a timeline and a newly sorted conversation lands at its chronological place. A count shows in the summary line only while the group is folded. The fold state is remembered per user; a `toggle` event writes it. Default open.
- **Unsorted region.** A plain heading "Unsorted" and the rows beneath, newest first as today, so the pile has new things on top and old things sink to the end of the page. Never folded. Absent when empty, as is the categories region.
- **The row.** The quiet row as today: the date column, then the shelf title cut with an ellipsis. The tooltip carries the whole title and, below it, the summary. The date column must keep one width across all groups; a subgrid cannot cross the `<details>` boundary, so the width is measured once from the longest formatted date and set as a custom property on the shelf.
- **The delete control.** A "×" at the row's end, a sibling of the row button in a third grid column, since a button cannot nest a button. Always present so the row's width never changes; drawn in the soft ink colour, red on hover. A native `confirm` names the shelf title and states that deletion cannot be undone. On confirmation `delete_conversation` runs and Home re-renders. The theme tokens have no red today; a `--color-danger` token per palette is the smallest addition, with the two pure themes setting it to their ink colour.

### Sorting a conversation

**The action.** A fixed action "Sort conversation" in the free top-right corner of the Conversation page, appended by the page the way it already appends Show me to the bottom centre. Shown while no turn is in flight and at least one complete turn carries a reply; a conversation whose only complete turns are resolved failures has nothing to sort. On a conversation that already has a category the same action opens the dialog prefilled from the stored fields and makes no model call; "Propose again" then runs one. A per-row sort control on Home is a possible later addition, not part of M-History.

**The dialog.** `src/conversation_history/sort_conversation_dialog.ts` with its CSS. A native `<dialog>` on the document, modal, built like the custom style dialog: Escape and backdrop click cancel through one teardown path, and the dialog only reports its outcome while persistence stays with the caller.

```
┌ Sort this conversation ────────────────────────────────────┐
│ Title      [ Black holes and what falls in               ] │
│ Summary    [ What crosses the event horizon, why nothing ] │
│            [ comes back, and where the information goes. ] │
│ Category   [ Physics                                   ▾ ] │
│ Name       [                                             ] │   only with "New category…"
│                                                            │
│              [Cancel]   [Propose again]   [Sort conversation] │
└────────────────────────────────────────────────────────────┘
```

- Opens at once with a quiet waiting line, the fields disabled and Cancel enabled, then fills in when the proposal lands.
- The category select lists the existing categories in creation order plus "New category…" as the last entry, which enables the name field. A new name that matches an existing category by the matching rule selects that category instead of creating a duplicate.
- Sorting requires a title and a category. The summary may be empty.
- If the proposal call fails or is refused, the fields open empty and editable with one quiet line saying so. Sorting must work without the model.
- On "Sort conversation" the page creates the category if it is new, calls `sort_conversation`, and closes the dialog.

**The proposal call.** `src/conversation_history/sort_proposal.ts`, `request_sort_proposal`. One `call_model` request on `auxiliary_model` with a JSON schema `output_format` — `{ title, summary, category }`, all required, `additionalProperties: false` — parsed with `extract_structured_output` and validated. Structured output on the auxiliary model is verified browser-direct (`anthropic_experiments/notebook_and_structured_output/`). Usage purpose `sort_proposal`. The instruction lives in `src/conversation_history/prompts/sort_proposal_instruction.md`, in the technical register like the salient-words instruction. The context has two labelled sections: the conversation history overview without the conversation being sorted, and the abbreviated transcript of that conversation. The returned category name goes through the matching rule; an unmatched name means a new category. The instruction says nothing about language; the model decides, the person judges in the first test.

### Otis reads the history

A read-only tool bundle composed into every conversation turn, beside the notebook, person-information, ruse_generator, and realm bundles. Not composed into the meeting: a new person has no history. Built like the notebook tools: strict definitions, a pure evaluate function over a snapshot of the user's conversations and categories, a dispatch that reads the snapshot once per call. The bundle factory takes the user id and the active conversation id; both are in scope where the per-turn bundles are assembled, `execute_pending_turn_unguarded` in `conversation_turn.ts`, the one place the composition changes.

- `conversation_history_overview()` — the conversation history overview: every category with its conversations as date, title, summary, and `conversation_id`; then the unsorted conversations as date and first prompt line. The active conversation is left out.
- `conversation_history_read(conversation_id)` — the abbreviated transcript of one previous conversation with its date, title, and category. Errors: unknown id, or the active conversation itself.
- `conversation_history_search(query)` — case-insensitive search of the query as a phrase over titles, summaries, first prompt lines, prompts, and reply texts of every previous conversation. Returns hits as date, shelf title, category, `conversation_id`, and up to three excerpts around the matches. Capped at twenty conversations, and the result says when the cap cut something.

Rules:

- Silent in chat. The tools return text to Otis only, like the notebook tools; Otis mentions a lookup only when it has a reason to. Every call lands in the diagnostics log through the existing tool-composition logging.
- No standing prose layer. Otis reaches for the tools when the tool descriptions make it fitting, the way it reaches for a realm.
- Nothing rides in the recall message. Whether the overview should ride there every turn is judged once the tools are in use.

The shared helpers live in `src/conversation_history/`: `render_conversation_history_overview` and `render_abbreviated_transcript`, the latter with the reply head length as a parameter, since the proposal call and the read tool want different lengths. It builds on the existing `reply_text_of_transcript` for each turn's reply text.

### Otis restructures the history

A seventh intent and the second earned one, "What have we talked about?", `talked_about`: its button appears once the user has at least one conversation. Its intent file `otis/intents/talked_about.intent.md` is persona prose, drafted in the build step and judged by the user in a real session. The prose carries the discipline: read the overview first, propose before writing, confirm, then act.

A write bundle composed only on the `talked_about` turn, added by its own condition beside the realm ternary in `execute_pending_turn_unguarded`; the ternary that picks the realm bundle for the clouds intent stays as it is. Categories are addressed by name, since names are unique per user and are what the overview shows; conversations by id.

- `conversation_history_sort(conversation_id, title, summary, category_name)` — the same effect as the dialog. An unmatched category name creates the category.
- `conversation_history_move(conversation_ids, category_name)` — a list, so a merge does not run into the tool-round cap. An emptied category vanishes; an unmatched name creates one.
- `conversation_history_rename_category(category_name, new_name)`.

Every write shows in chat as a statement block ahead of Otis's reply, the way the ruse_generator's entries do: the dispatch returns an `entry`, the record lands in `tool_results`, and a renderer registered in `tool_entry_registry` turns it into one sentence for the person. The text to Otis wraps the same sentence in `<shown_in_chat>`, so Otis never restates it. Sentences:

- `Sorted “<title>” into <category>.` — with "the new category" when one was created.
- `Moved <count> conversations into <category>.`
- `Renamed the category <old> to <new>.`

Deletion stays the person's own act on Home. Otis never deletes. A tool that returns conversations to the unsorted region is a possible later addition.

The earned-intent check today is synchronous and reads localStorage; the history intent needs a count from IndexedDB, so the check becomes asynchronous and the conversation start page awaits it.

### Strings

English only. The German catalog is declared `satisfies UI_strings`, so every new key needs a value there; the new keys carry their English text as placeholders until the German pass.

- `home` — the unsorted heading, the delete tooltip, the delete confirmation with the shelf title.
- `conversation` — the sort action label.
- `sort_dialog` — heading, field labels, the "New category…" entry, the waiting line, the failure line, the three buttons, the two validation lines.
- `conversation_start.intent_questions.talked_about` — "What have we talked about?".

### Unchanged

- The turn loop, the recall message, the cached prefix apart from the added tool definitions.
- Backup and restore: the sweep enumerates stores and keys at runtime, so the new store and fields ride along with no change.
- The first prompt line: unsorted conversations keep it as their shelf title. No late title call per conversation.
- `tabula_rasa` deletes every database it finds.

## Milestones

### M-Rename — Topic becomes conversation

One session. Purely mechanical apart from the listed prose decisions. The persisted names are the reason it precedes everything: the store name, the key field, and the field names inside every record are frozen at the first tester install. The sweep detail is in the section The rename sweep below.

Order within the session:

1. Move the meeting aside: store `conversations` → `meetings`, its types, functions, and dev helper.
2. Rename the persisted names of the conversation: the store, the index name, `topic_id`, `topic_opening`, the session state key, the usage record field and purpose.
3. Rename files, identifiers, routes, CSS comments, and UI strings.
4. Sweep the documentation with the two mappings: the record becomes "conversation", a button becomes "intent".
5. Update the tests, with the read permission for `tests/` asked for at the session start.
6. Close: `tsc`, the production build, the full suite with the user's go.

### M-History — the conversation history

Five steps and a closing step. Steps 1 and 2 pair well in one session, as do steps 4 and 5. Each step ends with the user's browser check before its tests are written.

#### Step 1 — Storage

- `first_prompt_line` replaces `description` on the record, `derive_first_prompt_line` its deriving function. Decide at the start of the step; the alternative is to keep `description`.
- The four sort fields on `Stored_conversation`, the `by_user` and `by_category` indexes on `conversations`.
- The `conversation_categories` store and `conversation_category_store.ts`.
- The multi-store write helper beside `run_write_transaction`.
- The store functions listed under Store functions, including `delete_conversation` with its `tool_results` cleanup and the emptied-category rule.
- The session state field for folded categories.
- Docs: `platform/data_and_storage.md`.

Done when the store functions exist, `tsc` is green, and the pure matching rule has its tests.

#### Step 2 — Home

- The two regions, the `<details>` groups, the ordering, the count while folded, the fold state.
- The date column width across groups.
- The delete control with its confirmation and the re-render.
- The `--color-danger` token in every palette.
- Strings for the heading, the tooltip, and the confirmation.
- Docs: `experience/application_flow.md`, Home.

Done when the user has seen it in Firefox and Chrome, and the grouping and ordering are unit-tested as pure functions.

#### Step 3 — Sort

- The abbreviated transcript and the overview renderers in `src/conversation_history/`.
- The proposal call, its instruction file, the schema, the validation, the matching rule applied.
- The dialog with its CSS, the waiting and failure states, the prefilled path for a conversation that has a category.
- The fixed action on the Conversation page and its visibility rule.
- Strings for the action and the dialog.
- Docs: `experience/application_flow.md`, Conversation and Fixed actions; `platform/model_providers.md`, the new usage purpose.

Done when the user has sorted real conversations, including one with a new category and one re-sorted, and the renderers and the validation are unit-tested.

#### Step 4 — Otis reads

- The read bundle: definitions, evaluate function, dispatch, the search with its excerpts and cap.
- Composed into the conversation turn for every intent; not into the meeting.
- Docs: `otis/prompt_composition.md`, Tools per turn.

Done when a real conversation shows Otis using the tools sensibly, judged by the user, and the evaluate function is unit-tested over a fixed snapshot.

#### Step 5 — Otis restructures

- The `talked_about` intent: id, intent file, string, the earned-intent entry with the asynchronous check.
- The write bundle, gated to the intent, with its entry renderers and the `<shown_in_chat>` wrapping.
- Docs: `experience/interaction_loop.md`; `experience/thinking_visuals.md`, where it states there will only ever be one earned button; `otis/prompt_composition.md`, the gated bundle; `platform/data_and_storage.md`, where `tool_results` is described as holding only the ruse_generator's records.

Done when the user has renamed a category, merged two, and sorted from the pile through Otis in a real session, and the write tools' evaluate function is unit-tested.

#### Closing step

- The full suite with the user's go, `tsc`, the production build.
- The design sections of this file become `experience/conversation_history.md`; this file is removed; `INDEX.md`, `roadmap_and_milestones.md`, and `Status.md` are updated.
- The German placeholders are listed in `platform/internationalisation.md` under Known gaps.

## The rename sweep

The inventory as of the plan's writing: 33 files under `src/` with 233 occurrences, 19 files under `documentation/` with 94, three files under `otis/`. The executing session re-runs the search; the counts only size the work.

### Persisted names

- Object store `topics` → `conversations`, after the meeting store has moved to `meetings`. Index `by_created_at` keeps its name.
- Record field `topic_id` → `conversation_id`; `topic_opening` → `conversation_opening`.
- Session state field `active_topic_id` → `active_conversation_id`.
- Usage record field `topic_id` → `conversation_id` (`usage_records_store.ts`, `record_model_usage.ts`); usage purpose `topic_turn` → `conversation_turn`.
- Meeting record: `conversation_kind` → `meeting_kind`; the compound key stays.

### Files

- `src/storage/conversation_store.ts` (the meeting) → `meeting_store.ts`, first.
- `src/storage/topic_store.ts` → `conversation_store.ts`.
- `src/otis/topic_turn.ts` → `conversation_turn.ts`; `src/otis/topic_opening.ts` → `conversation_opening.ts`.
- `src/pages/topic_session.ts` → `conversation_session.ts`; `src/pages/topic_start_page.ts` → `conversation_start_page.ts`.
- `src/otis/dynamic_topics.ts` → `dynamic_intents.ts`, with `Dynamic_topic` → `Dynamic_intent` and `dynamic_topics` → `dynamic_intents`.
- `src/dev/conversation_dump_console_helper.ts` → `meeting_dump_console_helper.ts`, `dump_conversations` → `dump_meetings`.
- Not renamed, but opened by the sweep for what is inside them: `src/app_router.ts` (the route and the page import), `src/localisation/UI_strings_contract.ts`, `UI_strings_english.ts`, and `UI_strings_deutsch.ts` (the keys and values), `src/otis/otis_prose_layers.ts` (the comments).

### Identifiers

- Meeting: `Stored_conversation` → `Stored_meeting`, `Stored_conversation_turn` → `Stored_meeting_turn`, `Conversation_kind` → `Meeting_kind`, `conversations_store_name` → `meetings_store_name`, `read_conversation` → `read_meeting`, `append_conversation_turn` → `append_meeting_turn`, `store_conversation_reply` → `store_meeting_reply`, `build_conversation_turn_record` → `build_meeting_turn_record`.
- Conversation: `Stored_topic` → `Stored_conversation`, `topics_store_name` → `conversations_store_name`, `topics_created_at_index_name` → `conversations_created_at_index_name`, `create_topic` → `create_conversation`, `read_topics_for_user` → `read_conversations_for_user`, `read_topic_by_id` → `read_conversation_by_id`, `read_active_topic` → `read_active_conversation`, `update_topic_intent` → `update_conversation_intent`, `append_turn_to_topic` → `append_turn_to_conversation`, `derive_topic_title` → `derive_conversation_description`, `mutate_topic` → `mutate_conversation`, `max_topic_title_length` → `max_conversation_description_length`.
- Session state: `read_active_topic_pointer`, `set_active_topic_pointer`, `clear_active_topic_pointer` → the `active_conversation_pointer` forms.
- Session: `Topic_session` → `Conversation_session`, `begin_new_topic_session` → `begin_new_conversation_session`, `resume_topic_session` → `resume_conversation_session`.
- Opening: `render_topic_opening` → `render_conversation_opening`, `topic_opening_template` → `conversation_opening_template`, `absent_topic_label` → `absent_conversation_label`.
- Route `topic_start` → `conversation_start`; `render_topic_start_page` → `render_conversation_start_page`; every `switch` and `column_width_applies_to` case.
- Function parameters and locals named `topic_id`, `active_topic`, `topic` in `conversation_page.ts`, `home_page.ts`, `prompt_box.ts`, `file_log.ts`, `record_model_usage.ts`, `usage_analysis.ts`, `usage_report_console_helper.ts`, `thinking_visual_content.ts`, `meet_otis_step.ts`.
- The callers of renamed functions and the single occurrences in `fixed_actions.ts`, `initial_route.ts`, `realm_tools.ts`, `system_notices.ts`, `browser_log_store.ts`.
- The comments in `tool_composition.ts`, `anthropic_models.ts`, `indexed_db.ts`, `otis_prose_layers.ts`, `home.css`.
- Log labels: `topic ${topic_id}` in `file_log.ts` and the diagnostics loggers.

### UI strings

- `home.start_new_topic` → `start_new_conversation`, "Start new conversation".
- `home.previous_topics_heading` → `previous_conversations_heading`, "Previous conversations".
- `home.untitled_topic` → `untitled_conversation`, "Untitled conversation".
- Section `topic_start` → `conversation_start`, page heading "Start a new conversation".
- The backup explanation and the restore confirmation list "Topics" and "conversations"; they become "conversations" and the meeting is not listed separately.
- German: the same keys, values as the user decides; English placeholders are acceptable.

### Prose, for the user's eye

Not mechanical. Each occurrence is a wording decision.

- `otis/system_notices.md` — "A new topic is the way forward." The word means a new conversation.
- `otis/README.md` — "the Topic loop".
- `otis/realms/README.md` — "a single dynamic topic", meaning the earned intent.
- The wire text `<topic_label>` and `(no topic label yet)` in the conversation opening: recommended kept verbatim. In the prompt, topic means the subject in plain English, and the opening is a stored message.
- `documentation/prose/Philosophy.md` — one occurrence.
- `documentation/misc/misc_ideas.md` — "new Topics", "Topic ideas", "topic button" all mean intents.
- `CLAUDE.md` ("Topic-specific detail") and the letter to the next session use the word in plain English. Untouched.

### Documentation

The two mappings, applied per occurrence: the record is "conversation"; a button is "intent"; a plain-English subject stays "topic". Files: `experience/application_flow.md`, `platform/data_and_storage.md`, `experience/interaction_loop.md`, `experience/thinking_visuals.md`, `experience/thinking_time.md`, `experience/cloud_worlds_consolidation.md`, `otis/prompt_composition.md`, `otis/realms/realms.md`, `platform/model_providers.md`, `platform/technology.md`, `platform/internationalisation.md`, `onboarding/meet_otis.md`, `soundscapes/Soundscapes.md`, `misc/V2_features.md`, `INDEX.md`, `roadmap_and_milestones.md`, and `Status.md` at the root.

### Tests

Every test that imports a renamed module or names a renamed identifier, store, key, or string. Reading `tests/` needs the user's permission, asked for at the start of the session.

## Decided by testing

Defaults the plan sets and the user judges in the browser. Each is one small change to flip.

- The sort action on the Conversation page only, versus an additional per-row control on Home.
- Categories region above the unsorted region.
- Within a category, creation order oldest first, versus the order of sorting with new entries at the end.
- One label "Sort conversation" whether or not the conversation has a category.
- The count in a folded category's summary line only, versus always.
- The delete control's colour: soft ink at rest, `--color-danger` on hover.
- The proposal's language: left to the model.
- Whether the read tools stay silent in chat or Otis is told to name the conversation it looked at.
- The reply head lengths of the abbreviated transcript for the proposal and for the read tool.

## Progress

- [x] M-Rename
- [x] M-History, Step 1 — Storage
- [x] M-History, Step 2 — Home
- [ ] M-History, Step 3 — Sort — built and unit-tested; the user's browser session is pending
- [ ] M-History, Step 4 — Otis reads — built and unit-tested; the user's browser session is pending
- [ ] M-History, Step 5 — Otis restructures — built and unit-tested; the user's browser session is pending
- [ ] M-History, Closing step
