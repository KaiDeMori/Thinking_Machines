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
- Using a row's delete control shows a native confirm that names the shelf title and states that deletion cannot be undone, and `delete_conversation` runs on confirmation only.

## Taxonomizing a conversation

- On "Sort conversation", the flow creates the category if it is new and calls `sort_conversation` with the title, the summary and the category.
- The usage purpose of the taxonomy proposal call is `sort_proposal`.

## Otis reads the history

- `conversation_history_overview(uncapped)` answers every category with its conversations, each with date, title, summary and id, then answers the unsorted conversations by date, first prompt line and id.
- `conversation_history_read(conversation_id, uncapped)` answers one previous conversation: date, title, category or "unsorted", summary, then the transcript as numbered turns, every prompt whole.
- With `mode` `phrase`, `query` is read as one run of characters, a substring match, and `case_sensitive` applies.
- With `mode` `any_word`, `query` is split on whitespace, and `case_sensitive` applies.
- With `mode` `all_words`, `query` is split on whitespace, and `case_sensitive` applies.
- With `mode` `regex`, `query` is read as a JavaScript regular expression, and `case_sensitive` applies.
- An excerpt taken from a title names its source `Title`, and `conversation_history_search` searches the titles.
- An excerpt taken from a summary names its source `Summary`, and `conversation_history_search` searches the summaries.
- An excerpt taken from a prompt names its source `Turn <n>, Person`, and `conversation_history_search` searches the prompts.
- An excerpt taken from a reply names its source `Turn <n>, Otis`, and `conversation_history_search` searches the replies.
- A cap shortens the result, never the stored conversation.
- The hits of `conversation_history_search` come newest first. `read_tool_reply_head_length` is the cap for each reply of `conversation_history_read`, `search_result_cap` for the conversations one search lists, and `max_first_prompt_line_length` for the first prompt line that stands in for a missing title. `uncapped: true` lifts every cap.
- Every cut is stated: the frame line says, in the tool's own words, whether a cap cut anything and how to see everything whole.

## Otis restructures the history

- A write bundle rides the turn of the "What have we talked about?" conversation, the intent `talked_about`, alone.
- The read tools see every staged write through the overlay `apply_staged_history_writes`.
- The staged writes commit together with the turn when it ends in a reply.
- `conversation_history_sort(conversation_id, title, summary, category_name)` has the same effect as the taxonomy dialog. An unmatched category name in `conversation_history_sort` or `conversation_history_move` creates the category. `conversation_history_rename_category` allows a change of case.
- Every write shows in chat as one statement ahead of Otis's reply: the renderer registered in the tool entry registry turns the entry into one sentence for the person, a UI string.
