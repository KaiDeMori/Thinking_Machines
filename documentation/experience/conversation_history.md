# Conversation history

The taxonomy of the conversations: how the library on Home shows it, how shelving grows it, how a conversation is deleted, and how Otis reads the history it organises. The feature lives in `src/conversation_history/`, its stores in `src/storage/`.

## The data

Source folder: `src/storage/`.

A stored conversation carries, beside its turns, its settings, `settings`, the model it runs on, written by the conversation session while the conversation has no turns (`Terminology.md`, Conversation settings), and the four taxonomy fields written together by `taxonomize_conversation`: `title`; `summary`, which may be empty; `category_id`, present exactly while the conversation has a category; and `taxonomized_at`, the time it was last taxonomized. The person's words are stored once, as the `user_prompt` of the turn that carries them, and nothing derived from a prompt is stored beside it. The **first prompt line**, the first non-empty line of the first prompt with its whitespace collapsed and capped against a pasted document, is computed on demand.

A conversation category is `category_id`, `name` and `created_at`: one level, no nesting, no description. Names are unique under one matching rule, `find_category_by_name`, trimmed, inner whitespace collapsed, compared without regard to case, applied by every caller that takes a name; the store writes the name it is given, trimmed and collapsed. `taxonomize_conversation`, `move_conversations` and `delete_conversation` each delete the categories they emptied in the same transaction, and `delete_conversation` also removes the conversation's `tool_results` rows.

The ids of the categories the person folded shut on Home are a JSON entry, `otis_dio_folded_categories`: open on a fresh install, so only the exceptions are stored, and the entry goes with the last of them. The folded state of the shelf with no shelf yet, which has no category, is an entry of its own, `otis_dio_unshelved_folded`.

## The library

Source folders: `src/pages/`, `src/conversation_history/`.

The library, under the heading "Library" on Home, is a column of shelves: one header per shelf, in the person's words, carrying its name and, while the shelf is folded, its count, followed by the shelf's conversations. The conversations with no shelf yet make one shelf among the others, headed "No shelf yet". A shelf without conversations is not shown. The sentence under the heading, "Sorted by", holds two dropdowns, the sort key, "last turn" or "start", and the sort direction, "newest first" or "oldest first" (`Terminology.md`, Library sort). One rule sorts the whole page: the conversations are sorted inside each shelf, and each shelf takes the place of its first conversation. The moment a conversation sorts by is its start, `created_at`, or its last turn's `created_at`, which is its start while it has no turn, and a row's date shows that moment. The sort is a preference of two entries, `otis_dio_library_sort_key` and `otis_dio_library_sort_direction`, read on every render, with last turn, newest first as the default. The sorting is the pure `sort_library`, which treats a conversation whose category is unknown as one with no shelf yet, so nothing is hidden. Beside the heading, "Fold all" folds every shelf and reads "Unfold all" once every shelf is folded; an Alt-click on a shelf's header does the same. Each dropdown and the fold control keep the width of their widest text, so the sentence holds still under a choice. The sentence and the fold control are hidden while the library is empty. A row shows the conversation's date and its **shelf title**: the title if the conversation has one, else its first prompt line, else the intent's question, else "Untitled conversation"; the row's tooltip carries the whole title and the summary. While expert is on, a row whose conversation is still warm shows the cache clock after its title (`Terminology.md`, Cache clock), the same clock and face as the conversation page, so the person sees which conversation is cheap to continue before opening one; the keep-warm sign, "⚠️", stands behind the clock while that conversation's keep-warm runs (`Terminology.md`, Cache keep-warm).

Every row ends in a delete control. A native confirm names the shelf title and states that deletion cannot be undone; on confirmation `delete_conversation` runs and Home re-renders in place. Deletion is the person's own act, and Otis has no tool for it.

## Shelving a conversation

Source folder: `src/conversation_history/`.

The fixed action Shelve on the Conversation page, the book glyph, opens the taxonomy dialog: a modal `<dialog>` on the document, in the app theme, with a title field, a summary field, and a shelf dropdown (`src/ui/dropdown.ts`) that lists the existing categories in creation order plus "New shelf…" as the last entry, which reveals a name field.

```
┌ Shelve this conversation ──────────────────────────────────┐
│ Title      [ Black holes and what falls in               ] │
│ Summary    [ What crosses the event horizon, why nothing ] │
│            [ comes back, and where the information goes. ] │
│ Shelf      [ Physics                                   ▾ ] │
│ Name       [                                             ] │   only with "New shelf…"
│                                                            │
│                       [Cancel]   [Propose again]   [Shelve] │
└────────────────────────────────────────────────────────────┘
```

- On a conversation without a category the dialog opens at once with a quiet waiting line, the fields disabled and Cancel enabled, then fills in when the proposal lands. The dropdown starts on "New shelf…", so a failed proposal leaves no category chosen.
- A conversation that already has a category opens prefilled from its stored fields and makes no call. "Propose again" runs one in either case.
- Taxonomizing requires a title and a category; a missing one shows its validation line. The summary may be empty. A new name that matches an existing category by the matching rule selects that category.
- A proposal that fails or is refused leaves the fields empty and editable, with one quiet line saying so, so taxonomizing works without the model. A proposal whose request removed the API key closes the dialog, and the page leaves for the technical configuration.
- Escape and a backdrop click cancel; Enter in a text field and Ctrl+Enter in the summary submit. On "Shelve" the flow creates the category if it is new, calls `taxonomize_conversation` and closes the dialog, and the Conversation page shows the new title and category, and the book glyph upright. The dialog reports its outcome; persistence stays with the flow.

The **taxonomy proposal** is one structured-output call on the auxiliary model (`request_taxonomy_proposal`, usage purpose `taxonomy_proposal`): a title, a summary and a category name, all required, every field trimmed. The instruction is authored markdown in the technical register with the interface language as a slot: it asks for the title, the summary and a new category name in that language, while an existing category keeps its listed spelling. The context has two labelled sections: the **conversation history overview** without the conversation being taxonomized, every category with its conversations and their summaries, then the unshelved conversations; and that conversation's **abbreviated transcript**, every prompt whole and every reply cut to its head. The returned category name goes through the matching rule, and an unmatched name means a new category.

## Otis reads the history

Source folder: `src/conversation_history/`.

A read-only tool bundle rides every conversation turn, beside the notebook, person-information, manual, ruse_generator and realm bundles, and not the meeting, since a new person has no history. The tools evaluate over a snapshot of every stored conversation and category, read once per call, with the active conversation left out of everything. Their results reach Otis only: Otis mentions a lookup when it has a reason to, no standing prose layer asks for the tools, and every call lands in the diagnostics log.

Every tool takes `uncapped`, a required boolean: how much of the history Otis sees is its explicit choice on every call.

- `conversation_history_overview(uncapped)` — the overview: every category with its conversations, date, title and summary, then the unshelved conversations by date and first prompt line.
- `conversation_history_read(conversation_id, uncapped)` — one previous conversation: date, title, category or "unshelved", summary, then the transcript as numbered turns, every prompt whole. Errors: a missing id, the active conversation itself, an unknown id.
- `conversation_history_search(query, mode, case_sensitive, uncapped)` — a search over the titles, summaries, prompts and replies of every previous conversation. `mode` reads `query` one of four ways: `phrase`, one run of characters, a substring match; `any_word` and `all_words`, split on whitespace; `regex`, a JavaScript regular expression, with an invalid pattern returned as an error carrying the engine's message. `case_sensitive` applies to every mode. Both are required, so the reading is Otis's explicit choice, and the result's intro line names it. Hits come newest first, each with its date, shelf title, category, id and match count, and excerpts that name their source: `Title`, `Summary`, `Turn <n>, Person` or `Turn <n>, Otis`.

A **cap** is a limit on how much of a stored text a read tool shows; it shortens the result, never the stored conversation. Each cap is a named constant whose value the tool description states: `read_tool_reply_head_length` for each reply of the read tool, `search_result_cap` for the conversations one search lists, `excerpts_per_conversation` and `excerpt_radius` for the excerpts of a hit, and `max_first_prompt_line_length` for the first prompt line that stands in for a missing title, on the shelf row as well. `uncapped: true` lifts every cap.

Every cut is stated, because a cut a result does not state reads to Otis as data that was never stored. Each result that shows conversation content begins with the **frame line**, which says in the tool's own words whether a cap cut anything and how to see everything whole; the read tool's, after a cut, is "Capped: <parts>. The stored conversation is complete. Call again with uncapped: true to see everything whole." A miss and an error carry none. Every foreign text in a result, prompts, replies, titles, summaries and category names, has its `<on_screen>` markers escaped, so a tool result can never claim something is on screen.

## Otis restructures the history

Source folders: `src/conversation_history/`, `src/otis/`.

The "What have we talked about?" conversation, the intent `talked_about`, is where the library is kept. Its intent file is persona prose and carries the discipline: read the overview first, answer like a friend with a good memory, propose before filing, confirm, then act. A write bundle rides that turn alone, added by its own condition in the conversation turn runner. Categories are addressed by name through the matching rule, conversations by id. Each call resolves to a result and an effect, and the effect is staged in the turn's `Turn_write_set`: a new category becomes a record when it is staged, so a later call in the same turn finds it by name, and the read tools see every staged write through the overlay `apply_staged_history_writes`. The staged writes commit together with the turn when it ends in a reply.

- `conversation_history_taxonomize(conversation_id, title, summary, category_name)` — the same effect as the dialog; an unmatched category name creates the category.
- `conversation_history_move(conversation_ids, category_name)` — a deduplicated list, so a merge stays within the tool-round cap; an emptied category vanishes, and an unmatched name creates one.
- `conversation_history_rename_category(category_name, new_name)` — refuses an unknown category, listing the existing ones, an unchanged name, and a name another category holds; allows a change of case.

Every write shows in chat as one statement ahead of Otis's reply, the way the ruse_generator's entries do: the dispatch returns an entry, the record lands in `tool_results` when the turn commits, and the renderer registered in the tool entry registry turns it into one sentence for the person, a UI string. The text to Otis wraps the same sentence in `<on_screen>`, and an error's detail goes to Otis alone. Deletion stays the person's act on Home.
