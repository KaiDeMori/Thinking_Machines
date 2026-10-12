# documentation/experience/conversation_history.md

The behaviours below are the ones `documentation/experience/conversation_history.md` states, in its words.

## Shorthands

- The **first prompt line**, the first non-empty line of the first prompt with its whitespace collapsed and capped against a pasted document, is computed on demand.
- Names are unique under one matching rule, `find_category_by_name`, trimmed, inner whitespace collapsed, compared without regard to case, applied by every caller that takes a name; the store writes the name it is given, trimmed and collapsed.
- A row shows the conversation's date and its **shelf title**: the title if the conversation has one, else its first prompt line, else the intent's question, else "Untitled conversation".
- The **taxonomy proposal** is one structured-output call on the auxiliary model (`request_sort_proposal`, usage purpose `sort_proposal`): a title, a summary and a category name, all required, every field trimmed.
- A **cap** is a limit on how much of a stored text a read tool shows; it shortens the result, never the stored conversation.
- Each result that shows conversation content begins with the **frame line**, which says in the tool's own words whether a cap cut anything and how to see everything whole; the read tool's, after a cut, is "Capped: <parts>. The stored conversation is complete. Call again with uncapped: true to see everything whole."

## The data

- The person's words are stored once, as the `user_prompt` of the turn that carries them.
- Every caller that takes a name applies the matching rule `find_category_by_name`.
- `sort_conversation` deletes the categories it emptied in the same transaction.
- `move_conversations` deletes the categories it emptied in the same transaction.
- `delete_conversation` deletes the categories it emptied in the same transaction.
- `delete_conversation` also removes the conversation's `tool_results` rows.
- The ids of the categories the person folded shut on Home are stored as a JSON entry, `otis_dio_folded_categories`.

## The shelf

- The grouping is the pure `build_shelf_regions`.
- `build_shelf_regions` treats a conversation whose category is unknown as unsorted, so nothing is hidden.
- Using a row's delete control shows a native confirm that names the shelf title.
- The native confirm states that deletion cannot be undone.
- On confirmation, `delete_conversation` runs.

## Taxonomizing a conversation

- On "Sort conversation", the flow creates the category if it is new.
- On "Sort conversation", the flow calls `sort_conversation`.
- The usage purpose of the taxonomy proposal call is `sort_proposal`.

## Otis reads the history

- `conversation_history_overview(uncapped)` answers every category with its conversations, each with date, title and summary.
- `conversation_history_overview(uncapped)` then answers the unsorted conversations by date and first prompt line.
- `conversation_history_read(conversation_id, uncapped)` answers one previous conversation: date, title, category or "unsorted", summary, then the transcript as numbered turns.
- In the transcript of `conversation_history_read`, every prompt is whole.
- `conversation_history_search(query, mode, case_sensitive, uncapped)` searches the titles, summaries, prompts and replies of every previous conversation.
- With `mode` `phrase`, `query` is read as one run of characters, a substring match.
- With `mode` `any_word`, `query` is split on whitespace.
- With `mode` `all_words`, `query` is split on whitespace.
- With `mode` `regex`, `query` is read as a JavaScript regular expression.
- `case_sensitive` applies to every mode.
- The hits of `conversation_history_search` come newest first.
- An excerpt taken from a title names its source `Title`.
- An excerpt taken from a summary names its source `Summary`.
- An excerpt taken from a prompt names its source `Turn <n>, Person`.
- An excerpt taken from a reply names its source `Turn <n>, Otis`.
- `read_tool_reply_head_length` is the cap for each reply of `conversation_history_read`.
- `search_result_cap` is the cap for the conversations one search lists.
- `max_first_prompt_line_length` is the cap for the first prompt line that stands in for a missing title.
- `uncapped: true` lifts every cap.
- Every cut is stated: the frame line says, in the tool's own words, whether a cap cut anything and how to see everything whole.

## Otis restructures the history

- A write bundle rides the turn of the "What have we talked about?" conversation, the intent `talked_about`, alone.
- The read tools see every staged write through the overlay `apply_staged_history_writes`.
- The staged writes commit together with the turn when it ends in a reply.
- `conversation_history_sort(conversation_id, title, summary, category_name)` has the same effect as the taxonomy dialog.
- An unmatched category name in `conversation_history_sort` creates the category.
- An unmatched name in `conversation_history_move` creates a category.
- `conversation_history_rename_category` allows a change of case.
- Every write shows in chat as one statement ahead of Otis's reply.
- The renderer registered in the tool entry registry turns the entry into one sentence for the person, a UI string.
