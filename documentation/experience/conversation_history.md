# Conversation history

The shelf of previous conversations on Home grouped into categories, the sorting of a conversation, its deletion, and Otis's access to the previous conversations through tools. The feature lives in `src/conversation_history/`; its stores are in `src/storage/` (`platform/data_and_storage.md`).

## Vocabulary

One name per thing, two to four words where a single word is ambiguous. The same name in code, docs, and UI.

- **conversation** — one exchange between the person and Otis, started from an intent button. The record, the store, the page.
- **intent** — one of the buttons on the conversation start page. The intent sets the initial direction; the topic of the conversation drifts freely (`intent_id`).
- **earned intent** — an intent whose button appears only when a condition holds: the clouds intent, and the history intent.
- **topic** — what a conversation is about after a few turns. A term of the docs and the manual, never of UI text: no UI element shows the topic; the title describes it.
- **conversation category** — the one-level container a conversation is sorted into. In UI text the short form "category" is allowed where the context is the shelf.
- **unsorted conversation** — a conversation without a category. The exception carries the word; a conversation with a category is simply a conversation.
- **sort** — the verb for giving a conversation its title, summary, and category. "Sort conversation" is the action label, `sort_conversation` the store function.
- **title** — the sort field that describes the conversation's topic. Written by sorting; an unsorted conversation has none.
- **sort proposal** — what the model call returns: a title, a summary, and a category name.
- **the shelf** — the list of previous conversations on Home.
- **categories region** and **unsorted region** — the two parts of the shelf.
- **shelf title** — what a row shows: the title if the conversation has one, else its first prompt line. A computed value (`shelf_title_of`), not a field.
- **first prompt line** — the first non-empty line of a conversation's first prompt, whitespace collapsed and capped. A computed value (`first_prompt_line_of`), not a field; `full_first_prompt_line_of` computes the same line uncapped. The whole prompt is the **first prompt**.
- **abbreviated transcript** — a conversation rendered as text with every prompt whole and every reply cut to its head.
- **conversation history overview** — one text rendering of the shelf: every category with its conversations, then the unsorted conversations. Used as the sort proposal's context and as a tool result.
- **cap** — a default limit on how much of a stored text a read tool shows. A cap shortens the result, never the stored conversation.
- **frame line** — the first line of a read tool result that shows conversation content. It states whether a cap cut anything.
- **meeting** — the meet-Otis conversation, in its own store.

## Principles

Distilled from the chat history of WinGPT (`https://github.com/KaiDeMori/WinGPT`, the `Taxonomy/` folder), which worked for years.

- **Positions are stable.** An entry never moves once it is placed. The only ordering is creation order. People remember the approximate position of an item and the position of the scrollbar; reordering by activity destroys that memory.
- **Every conversation starts unsorted.** A conversation leaves the unsorted region only through the person's act, never automatically.
- **The person judges, the machine files.** Only the person decides that a conversation is worth sorting, and whether it is worth keeping at all. Naming, summarising, and placing are model work.
- **Name late.** Title and summary are generated at sorting, from the whole conversation. A title from the first prompt is a guess about a conversation that has not happened yet.
- **The structure is emergent.** No predefined categories. A category is created by the sorting step when no existing one fits. An emptied category vanishes.
- **The classifier sees the structure.** The proposal call receives every category with the titles and summaries of its conversations.
- **Propose, confirm, edit.** One proposal, one dialog, three exits: sort, propose again, cancel. A wrong proposal costs one edit.
- **Categories are stable too.** Category order is creation order.
- **The store is readable outside the app.** The backup archive carries every store as plain data.
- **Mark the exception, never the norm.** Only "unsorted" carries a word.

## Data model

`Stored_conversation` (object store `conversations`) carries, beside its existing fields, the four sort fields written together by `sort_conversation`: `title`, `summary` (may be empty), `category_id` (present exactly while the conversation has a category, which is what the `by_category` index relies on), and `sorted_at` (the ISO time of the last sort; nothing is ordered by it). The person's words are stored once, as the `user_prompt` of the turn that carries them; nothing derived from a prompt is persisted beside it. **first prompt line** — the first non-empty line of the first prompt, whitespace collapsed and capped at a generous ceiling against a pasted document — is the shelf title of an unsorted conversation, and is computed on demand by `first_prompt_line_of` in `shelf.ts`.

`Stored_conversation_category` (object store `conversation_categories`, `src/storage/conversation_category_store.ts`): `category_id`, `user_id`, `name`, `created_at`. One level, no nesting, no description: the titles and summaries of the conversations inside describe a category better than a stored line could. Names are unique per user under the one matching rule, `find_category_by_name` — trimmed, inner whitespace collapsed, compared case-insensitively — applied by every caller that takes a name; the store writes the name it is given, trimmed and collapsed.

The store functions and the emptied-category rule — `sort_conversation`, `move_conversations`, and `delete_conversation` each count the categories the conversations left and delete the empty ones in the same transaction — are described in `platform/data_and_storage.md`, with the multi-store write helper they run on. `delete_conversation` also removes the conversation's `tool_results` rows.

`otis_dio_folded_categories` (`src/storage/folded_categories_store.ts`): the ids of the categories the person folded shut on Home, a JSON entry. Default open, so only the exceptions are stored, and the entry goes with the last of them.

## Home — the shelf

`src/pages/home_page.ts`, `home.css`; the grouping is the pure `build_shelf_regions` in `src/conversation_history/shelf.ts`, which sorts its inputs itself and treats a conversation whose category is unknown as unsorted, so nothing is ever hidden.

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

- **The shelf grid.** The whole shelf is one three-column grid — date, title, delete control — so the date column is sized by the browser to the widest date on the page and every title starts at the same x, whatever the locale's date format and the reading font produce. This is the reason there is no `<details>` anywhere in the shelf: a grid cannot reach across that boundary, and every row has to be a child of the one grid. Nothing about the column is measured in JavaScript.
- **Categories region.** One header button per category, in creation order, carrying a fold marker, the name, and the count. Its rows follow it as siblings, in creation order, oldest first, so a category reads as a timeline and a newly sorted conversation lands at its chronological place. The count shows only while the group is folded. Folding sets `hidden` on the group's rows, which takes them out of the grid, and writes the fold state to `otis_dio_folded_categories`. A category with no conversation in it is not shown.
- **Unsorted region.** A plain heading "Unsorted" and the rows beneath, newest first, so the pile has new things on top and old things sink to the end of the page. Never folded. Absent when empty, as is the categories region.
- **The row.** The quiet row: the date, then the shelf title cut with an ellipsis. The tooltip carries the whole title and, below it, the summary. The row itself generates no box — it hands its cells straight to the shelf grid — so the hover surface is painted on the cells and marks the whole row, delete control included. The row button spans the date and title columns as a subgrid and carries neither inline padding nor a border, since both are subtracted from the subgridded tracks; the row's inset and the space before the title sit on the date, where they size the column along with it.
- **The delete control.** A "×" at the row's end, a sibling of the row button in a third grid column, since a button cannot nest a button. Always present, so the row's width never changes; soft ink at rest, `--color-danger` on hover — a token in every palette, equal to the ink in the two pure themes. A native `confirm` names the shelf title and states that deletion cannot be undone. On confirmation `delete_conversation` runs and Home re-renders in place. Deletion is the person's own act; Otis has no tool for it.

## Sorting a conversation

**The action.** The fixed action "Sort conversation" in the top-right corner of the Conversation page, appended by the page the way it appends Show me to the bottom centre. Shown while no turn is in flight and at least one complete turn carries a reply; a conversation whose only complete turns are resolved failures has nothing to sort. On a conversation that already has a category the same action opens the dialog prefilled from the stored fields and makes no model call; "Propose again" then runs one. The flow around the dialog is `sort_conversation_flow.ts`: it reads the conversation and the categories, opens the dialog, and on "Sort conversation" creates the category if it is new and calls `sort_conversation`. When the flow returns `"sorted"`, the Conversation page reads the conversation again and shows the new title and category above its flip controls.

**The dialog.** `sort_conversation_dialog.ts` with `sort_conversation_dialog.css`. A native `<dialog>` on the document, modal, in the app theme: Escape and a backdrop click cancel through one teardown path, and the dialog only reports its outcome while persistence stays with the flow.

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

- Without stored fields it opens at once with a quiet waiting line, the fields disabled and Cancel enabled, then fills in when the proposal lands.
- The category select lists the existing categories in creation order plus "New category…" as the last entry, which reveals the name field. Opened without stored fields, the select starts on "New category…", so a failed proposal never leaves a category chosen by default. A new name that matches an existing category by the matching rule selects that category instead of creating a duplicate.
- Sorting requires a title and a category; a missing one shows its validation line. The summary may be empty.
- If the proposal call fails or is refused, the fields open empty and editable with one quiet line saying so. Sorting works without the model.
- A proposal whose request removed the API key (`platform/model_providers.md`, API key and cost) closes the dialog through the teardown path: `request_proposal_for` answers `API_key_removed`, a state of `Sort_dialog_proposal_outcome` that `request_sort_proposal` never produces. The Conversation page then navigates to the Technical config page.
- The Sort button carries the submit-shortcut marker, so Enter in a text field and Ctrl+Enter in the summary submit.

**The proposal call.** `sort_proposal.ts`, `request_sort_proposal`. One `call_model` request on `auxiliary_model` with a JSON schema `output_format` — `{ title, summary, category }`, all required, `additionalProperties: false` — parsed with `extract_structured_output` and validated by `parse_sort_proposal` (a title and a category are required, every field trimmed). Usage purpose `sort_proposal` with the `conversation_id`. The instruction lives in `src/conversation_history/prompts/sort_proposal_instruction.md`, in the technical register. The context has two labelled sections: the conversation history overview without the conversation being sorted, and the abbreviated transcript of that conversation with a reply head of 400 characters. The returned category name goes through the matching rule; an unmatched name means a new category. The instruction names the interface language, taken from the language hint (`platform/internationalisation.md`, The seam), and asks for the title, the summary, and a new category name in it; an existing category keeps its listed spelling. The sort fields are shelf text and follow the language selector like the shelf's catalog strings; the conversation itself keeps its freedom through Otis's soft hint. The instruction carries the language as a `{{language}}` slot, filled by `build_sort_proposal_instruction`.

## The renderers

In `src/conversation_history/`:

- `render_conversation_history_overview(conversations, categories, { exclude_conversation_id, render_title })` — the overview: one `## <category>` heading per category with its conversations as `- [date] title (conversation_id: …)` and the summary on the line beneath, then `## Unsorted` with the unsorted conversations by date and first prompt line. "No categories yet." stands in for an empty categories region, "No previous conversations." for an empty shelf. `render_title` renders the title segment of each entry; without it, the entry shows the escaped shelf title, with "(untitled)" for a conversation that has neither a title nor a prompt. Shared by the proposal call, which passes no `render_title`, and the overview tool.
- `render_abbreviated_transcript(conversation, reply_head_length)` — the proposal call's rendering of the conversation to sort: `Person:` and `Otis:` lines per turn, every prompt whole, every reply cut to the head with an ellipsis; "(no reply)" for a turn without one.
- `resolve_history_title(conversation, uncapped)` — the shelf title as the read tools see it, as a `Capped_text`: a sorted title whole; otherwise the first prompt line from `full_first_prompt_line_of`, capped at `max_first_prompt_line_length` unless `uncapped` is set; "(untitled)" for a conversation without a prompt.
- `cap_text(text, cap_length)` and `capped_length_note` (`capped_text.ts`) — a trimmed text as `whole`, or as `capped` with a head of exactly `cap_length` characters and the stored length; a `null` cap leaves every text whole. The note reads "first <head length> of <stored length> characters".
- `format_history_date` — the local calendar date in ISO order, unambiguous across languages.

Every foreign text in a rendering — prompts, replies, titles, summaries, category names — has its `<shown_in_chat>` markers escaped, so a tool result can never claim something was shown.

## Otis reads the history

`conversation_history_read_tools.ts`: a read-only tool bundle composed into every conversation turn, beside the notebook, person-information, manual, ruse_generator, and realm bundles. Not composed into the meeting: a new person has no history. Built like the notebook tools: strict definitions, a pure evaluate function over a snapshot of the user's conversations and categories (`conversation_history_snapshot.ts`, read once per call), the active conversation left out of everything.

Every tool takes `uncapped`, a required boolean with no default, so how much of the history Otis sees is its explicit choice on every call. A missing or non-boolean value is an error: "`uncapped` must be true or false."

- `conversation_history_overview(uncapped)` — the frame line, then the conversation history overview. A capped title carries its lengths ahead of the text: `(first 300 of 412 characters) <head>…`. The empty shelf returns "No previous conversations." without a frame line.
- `conversation_history_read(conversation_id, uncapped)` — the frame line, then one previous conversation: date, title, category (or "unsorted"), summary if any, then the transcript as numbered turns. Each turn is `Turn <n>`, `Person: <prompt>`, and `Otis: <reply>`. `<n>` is the turn's 1-based position in `conversation.turns`, and a turn with a blank prompt is left out. Every prompt is whole. A capped reply reads `Otis (first 800 of 2431 characters): <head>…`, a capped title `Title (first 300 of 412 characters): <head>…`, and a turn without a reply `Otis: (no reply)`. Errors: a missing id, the active conversation itself, an unknown id.
- `conversation_history_search(query, mode, case_sensitive, uncapped)` — a search over titles, summaries, prompts, and reply texts of every previous conversation. The first prompt needs no entry of its own: every turn's prompt is searched whole, the first one included. `mode` is required, with no default, and reads `query` one of four ways: `phrase` finds `query` as one run of characters, so it is a substring match, not a word match — `"black hole"` also finds `"black holes"`; `any_word` splits `query` on whitespace into words and matches a conversation that contains at least one of them anywhere in it; `all_words` splits the same way and matches a conversation that contains every word somewhere in it, one word in a prompt and another in a reply included; `regex` reads `query` as a JavaScript regular expression, the only engine available in a static client, and an invalid pattern is returned as an error carrying the engine's own message. `case_sensitive` is required, with no default, and applies to every mode: for the three substring modes it decides whether both sides are lower-cased before comparison, and for `regex` it decides the `i` flag. `mode` and `case_sensitive` are both required so the reading is Otis's explicit choice on every call, and the intro line (`<n> conversations contain <reading>:`) and the miss both name the reading and the case handling.

The search result is the frame line, the intro line, and the hits, newest first. A hit head carries the date, the shelf title (labelled like the overview's when capped), the category, the `conversation_id`, and the match count: `1 match` or `<n> matches`, followed by `, <shown> of <count> excerpts shown` when the excerpt cap cut the list. A match is a distinct span, and one excerpt can hold several. Each excerpt names its source — `Title`, `Summary`, `Turn <n>, Person`, or `Turn <n>, Otis`, with the read tool's turn numbers — and the continuation lines of a multi-line excerpt are indented four spaces.

- With `uncapped: false`, the excerpts are the first `excerpts_per_conversation` distinct windows in round-robin order across the query's tokens, `excerpt_radius` characters on each side of the match, with `…` where a window stops short of its text. Identical windows merge within one source only.
- With `uncapped: true`, every matching conversation is listed, and each excerpt is the whole text that contains a match, line breaks kept, in scan order: title, summary, then each turn's prompt and reply.

Rules:

- Silent in chat. The tools return text to Otis only; Otis mentions a lookup only when it has a reason to. Every call lands in the diagnostics log through the tool-composition logging.
- No standing prose layer. Otis reaches for the tools when the tool descriptions make it fitting, the way it reaches for a realm.
- Nothing rides in the recall message.
- Every cut is stated. A cut that a result does not state reads to Otis as data that was never stored, so each description states its default caps and each result that shows conversation content states what they cut.

### The caps

Each default cap is a constant, and the tool descriptions state each value by interpolating it:

- `read_tool_reply_head_length`, 800 characters — each reply in `conversation_history_read`.
- `search_result_cap`, 20 — the conversations one search lists, newest first.
- `excerpts_per_conversation`, 3 — the excerpts per search hit.
- `excerpt_radius`, 60 characters — the context on each side of a match in a search excerpt.
- `max_first_prompt_line_length`, 300 characters (`shelf.ts`) — the first prompt line that stands in for a missing title, in all three tools. The shelf row takes the same constant through `first_prompt_line_of`.

The reply cap and the title cap cut through `cap_text` at exactly the cap length, so the first count of a note always equals the cap. `uncapped: true` lifts every cap, the title cap included. The overview and the read tool show prompts, summaries, sorted titles, and category names whole.

### The frame line

Every result that shows conversation content begins with the frame line and a blank line. A miss and an error carry none.

`conversation_history_overview` and `conversation_history_read` resolve one of three states:

- `uncapped` — "Uncapped: everything below is whole."
- `capped_nothing_cut` — "Capped, but nothing was cut: everything below is whole."
- `capped_with_cuts` — "Capped: <parts>." followed by "The stored conversations are complete." (overview) or "The stored conversation is complete." (read), then "Call again with uncapped: true to see everything whole." The overview's part counts the capped titles. The read tool's parts name the capped title and the turns whose replies are capped, joined as an English list.

`conversation_history_search` resolves one of two states, because with `uncapped: false` the excerpt radius cuts practically every excerpt:

- `uncapped` — "Uncapped: every matching conversation, every match, and each excerpt is the whole text that contains it."
- `capped` — "Capped: <parts>. The stored conversations are complete. Search again with uncapped: true to see every match in its whole text." The parts always name the excerpt caps, and add the cut listing and the count of capped titles among the listed hits when they apply.

## Otis restructures the history

The second earned intent, "What have we talked about?", `talked_about`: its button appears once the user has at least one conversation. The check is asynchronous — it counts the user's conversations in IndexedDB (`count_conversations_for_user`) — so every earned intent's `should_appear` returns a promise and the conversation start page awaits them all before it renders any button. Its intent file `otis/intents/talked_about.intent.md` is persona prose and carries the discipline: read the overview first, answer like a friend with a good memory, propose before filing, confirm, then act; never delete, never tidy uninvited.

`conversation_history_write_tools.ts`: a write bundle composed only on the `talked_about` turn, added by its own condition beside the realm ternary in the conversation turn runner (`src/otis/conversation_turn.ts`). Categories are addressed by name through the matching rule, since names are unique per user and are what the overview shows; conversations by id. A pure evaluate function resolves each call to a result and an effect; the dispatch stages the effect in the turn's `Turn_write_set`. A new category becomes a record when it is staged, so a later call in the same turn finds it by name, and the read tools see every staged write through the overlay `apply_staged_history_writes`. The staged writes commit together with the turn only when it ends in a reply (`platform/data_and_storage.md`, Unsent prompts and atomic turns).

- `conversation_history_sort(conversation_id, title, summary, category_name)` — the same effect as the dialog. An unmatched category name creates the category.
- `conversation_history_move(conversation_ids, category_name)` — a list, deduplicated, so a merge does not run into the tool-round cap. An emptied category vanishes; an unmatched name creates one.
- `conversation_history_rename_category(category_name, new_name)` — refuses an unknown category (listing the existing ones), an unchanged name, and a name another category holds; allows a change of case.

Every write shows in chat as a statement block ahead of Otis's reply, the way the ruse_generator's entries do: the dispatch returns an `entry`, the record lands in `tool_results` when the turn commits, and the renderer registered in `tool_entry_registry` turns it into one sentence for the person. The text to Otis wraps the same sentence in `<shown_in_chat>`, so Otis never restates it; an error's detail goes to Otis alone. The sentences are UI strings (`conversation_history` in the catalog):

- `Sorted “<title>” into <category>.` — "into the new category <category>" when one was created.
- `Moved <count> conversations into <category>.` — the same variant for a new category.
- `Renamed the category <old> to <new>.`

Deletion stays the person's own act on Home. Otis never deletes.

## Strings

English and German (`platform/internationalisation.md`, Locale notes, for the German vocabulary).

- `home` — the unsorted heading, which is also the category line of an unsorted conversation on the Conversation page; the delete tooltip; the delete confirmation with the shelf title.
- `conversation.sort_conversation` — the action label.
- `sort_dialog` — heading, field labels (the title and category labels also name the Conversation page's title and category lines in their tooltips), the "New category…" entry, the waiting line, the failure line, the three buttons, the two validation lines.
- `conversation_history` — the three statement sentences.
- `conversation_start.intent_questions.talked_about` — "What have we talked about?".

## Decisions judged in the browser

Defaults set in the design and kept after the user's sessions. Each is one small change to flip.

- The sort action on the Conversation page only; no per-row control on Home.
- Categories region above the unsorted region.
- Within a category, creation order oldest first.
- One label "Sort conversation" whether or not the conversation has a category.
- The count in a folded category's summary line only.
- The delete control's colour: soft ink at rest, `--color-danger` on hover.
- The "Unsorted" heading shown even when no category exists yet.
- The proposal's language: the interface language, firm. The person edits or types the fields when they want them different.
- The read tools stay silent in chat.
- The reply head lengths: 400 characters for the proposal, 800 for the read tool; the search cap of twenty. <!-- [DJINTB] The read-tool caps are not judged in the browser yet; all five in "The caps" await tuning. -->
- The search's reading is explicit: mode and case handling are required parameters with no default; no automatic fallback from one reading to another.
