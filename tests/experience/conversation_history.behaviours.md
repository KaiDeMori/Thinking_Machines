# documentation/experience/conversation_history.md

The behaviours below are the ones `documentation/experience/conversation_history.md` states, in its words.

## Shorthands

- The **first prompt line**, the first non-empty line of the first prompt with its whitespace collapsed and capped against a pasted document, is computed on demand.
- Names are unique under one matching rule, `find_category_by_name`, trimmed, inner whitespace collapsed, compared without regard to case, applied by every caller that takes a name; the store writes the name it is given, trimmed and collapsed.
- A row shows the conversation's date and its **shelf title**: the title if the conversation has one, else its first prompt line, else the intent's question, else "Untitled conversation".
- The **taxonomy proposal** is one structured-output call on the auxiliary model (`request_sort_proposal`, usage purpose `sort_proposal`): a title, a summary and a category name, all required, every field trimmed.
- The **conversation history overview** is one of the two labelled sections of the context of the taxonomy proposal: without the conversation being taxonomized, every category with its conversations and their summaries, then the unsorted conversations.
- The **abbreviated transcript** is the other of the two labelled sections of the context of the taxonomy proposal: that conversation's transcript, every prompt whole and every reply cut to its head.
- A **cap** is a limit on how much of a stored text a read tool shows; it shortens the result, never the stored conversation.
- Each result that shows conversation content begins with the **frame line**, which says in the tool's own words whether a cap cut anything and how to see everything whole; the read tool's, after a cut, is "Capped: <parts>. The stored conversation is complete. Call again with uncapped: true to see everything whole."
- Every foreign text in a result, prompts, replies, titles, summaries and category names, has its `<on_screen>` markers escaped, so a tool result can never claim something is on screen.

## The data

- A stored conversation carries, beside its turns, the four taxonomy fields `title`, `summary`, `category_id` and `sorted_at`.
- `sort_conversation` writes the four taxonomy fields `title`, `summary`, `category_id` and `sorted_at` together.
- The `summary` of a stored conversation may be empty.
- The `category_id` of a stored conversation is present exactly while the conversation has a category.
- The `sorted_at` of a stored conversation is the time it was last taxonomized.
- The person's words are stored once, as the `user_prompt` of the turn that carries them.
- Nothing derived from a prompt is stored beside the prompt.
- The first prompt line is the first non-empty line of the first prompt, with its whitespace collapsed and capped against a pasted document.
- The first prompt line is computed on demand.
- A conversation category is `category_id`, `name` and `created_at`: one level, no nesting, no description.
- Category names are unique under one matching rule, `find_category_by_name`.
- The matching rule `find_category_by_name` trims a name, collapses its inner whitespace and compares it without regard to case.
- Every caller that takes a name applies the matching rule `find_category_by_name`.
- The store writes the category name it is given, trimmed and collapsed.
- `sort_conversation` deletes the categories it emptied in the same transaction.
- `move_conversations` deletes the categories it emptied in the same transaction.
- `delete_conversation` deletes the categories it emptied in the same transaction.
- `delete_conversation` also removes the conversation's `tool_results` rows.
- The ids of the categories the person folded shut on Home are stored as a JSON entry, `otis_dio_folded_categories`.
- A category is open on a fresh install.
- Only the exceptions, the categories the person folded shut, are stored in `otis_dio_folded_categories`.
- The entry `otis_dio_folded_categories` goes with the last of the folded categories.

## The shelf

- The shelf has two regions: the categories region comes first, and below it the unsorted region.
- The categories region has one header per category.
- A category header carries the category's name.
- While the category is folded, its header carries its count.
- The conversations of a category follow its header, oldest first.
- The unsorted region has the heading "Unsorted" over the unsorted conversations.
- The unsorted conversations are listed newest first.
- The unsorted region is never folded.
- A region is absent when empty.
- A category without conversations is not shown.
- A row shows the conversation's date.
- A row shows the conversation's shelf title.
- When the conversation has a title, the shelf title is the title.
- When the conversation has no title, the shelf title is its first prompt line.
- When the conversation has neither a title nor a first prompt line, the shelf title is the intent's question.
- When the conversation has no title, no first prompt line and no intent question, the shelf title is "Untitled conversation".
- The row's tooltip carries the whole title and the summary.
- Positions follow creation order, and nothing reorders by activity.
- The grouping is the pure `build_shelf_regions`.
- `build_shelf_regions` treats a conversation whose category is unknown as unsorted, so nothing is hidden.
- Every row ends in a delete control.
- Using a row's delete control shows a native confirm that names the shelf title.
- The native confirm states that deletion cannot be undone.
- On confirmation, `delete_conversation` runs.
- On confirmation, Home re-renders in place.

## Taxonomizing a conversation

- The fixed action Sort conversation on the Conversation page opens the taxonomy dialog.
- The taxonomy dialog is a modal `<dialog>` on the document.
- The taxonomy dialog is in the app theme.
- The taxonomy dialog is titled "Sort this conversation".
- The taxonomy dialog has a title field.
- The taxonomy dialog has a summary field.
- The taxonomy dialog has a category select.
- The category select lists the existing categories in creation order.
- The category select has "New category…" as its last entry.
- Choosing "New category…" reveals a name field.
- The name field is shown only with "New category…".
- The taxonomy dialog labels its fields Title, Summary, Category and Name, in this order.
- The taxonomy dialog has the buttons Cancel, Propose again and Sort conversation, in this order.
- On a conversation without a category, the taxonomy dialog opens at once.
- On a conversation without a category, the taxonomy dialog opens with a quiet waiting line.
- On a conversation without a category, the taxonomy dialog opens with the fields disabled.
- On a conversation without a category, the taxonomy dialog opens with Cancel enabled.
- On a conversation without a category, the taxonomy dialog fills in when the proposal lands.
- On a conversation without a category, the category select starts on "New category…".
- When the proposal fails, no category is chosen.
- A conversation that already has a category opens the taxonomy dialog prefilled from its stored fields, and makes no proposal call.
- "Propose again" runs a proposal call, whether or not the conversation already has a category.
- Taxonomizing requires a title: when the title is missing, its validation line is shown.
- Taxonomizing requires a category: when the category is missing, its validation line is shown.
- In the taxonomy dialog, the summary may be empty.
- A new name that matches an existing category by the matching rule selects that category.
- A proposal that fails leaves the fields empty and editable, with one quiet line saying so.
- A proposal that is refused leaves the fields empty and editable, with one quiet line saying so.
- A proposal whose request removed the API key closes the taxonomy dialog.
- A proposal whose request removed the API key makes the page leave for the technical configuration.
- Escape cancels the taxonomy dialog.
- A backdrop click cancels the taxonomy dialog.
- Enter in a text field submits the taxonomy dialog.
- Ctrl+Enter in the summary submits the taxonomy dialog.
- On "Sort conversation", the flow creates the category if it is new.
- On "Sort conversation", the flow calls `sort_conversation`.
- On "Sort conversation", the flow closes the taxonomy dialog.
- After "Sort conversation", the Conversation page shows the new title and category.
- The taxonomy dialog reports its outcome.
- Persistence stays with the flow, not with the taxonomy dialog.
- `request_sort_proposal` makes the taxonomy proposal as one structured-output call on the auxiliary model.
- The usage purpose of the taxonomy proposal call is `sort_proposal`.
- The taxonomy proposal returns a title, a summary and a category name, all required.
- Every field of the taxonomy proposal is trimmed.
- The instruction of the taxonomy proposal has the interface language as a slot.
- The instruction asks for the title, the summary and a new category name in the interface language.
- In the instruction, an existing category keeps its listed spelling.
- The context of the taxonomy proposal has two labelled sections: the conversation history overview and the abbreviated transcript.
- The conversation history overview leaves out the conversation being taxonomized.
- The conversation history overview lists every category with its conversations and their summaries, then the unsorted conversations.
- In the abbreviated transcript, every prompt is whole.
- In the abbreviated transcript, every reply is cut to its head.
- The returned category name goes through the matching rule.
- When the returned category name matches no existing category by the matching rule, it means a new category.

## Otis reads the history

- A read-only tool bundle, whose tools are the read tools, rides every conversation turn, beside the notebook, person-information, manual, ruse_generator and realm bundles.
- The read-only tool bundle does not ride the meeting.
- The read tools evaluate over a snapshot of every stored conversation and category.
- The snapshot is read once per call.
- The read tools leave the active conversation out of everything.
- The results of the read tools reach Otis only.
- Every call of a read tool lands in the diagnostics log.
- Every read tool takes `uncapped`, a required boolean.
- `conversation_history_overview(uncapped)` answers every category with its conversations, each with date, title and summary.
- `conversation_history_overview(uncapped)` then answers the unsorted conversations by date and first prompt line.
- `conversation_history_read(conversation_id, uncapped)` answers one previous conversation: date, title, category or "unsorted", summary, then the transcript as numbered turns.
- In the transcript of `conversation_history_read`, every prompt is whole.
- `conversation_history_read` answers an error for a missing id.
- `conversation_history_read` answers an error for the active conversation itself.
- `conversation_history_read` answers an error for an unknown id.
- `conversation_history_search(query, mode, case_sensitive, uncapped)` searches the titles, summaries, prompts and replies of every previous conversation.
- `mode` reads `query` one of four ways: `phrase`, `any_word`, `all_words` or `regex`.
- With `mode` `phrase`, `query` is read as one run of characters, a substring match.
- With `mode` `any_word`, `query` is split on whitespace.
- With `mode` `all_words`, `query` is split on whitespace.
- With `mode` `regex`, `query` is read as a JavaScript regular expression.
- With `mode` `regex`, an invalid pattern is returned as an error carrying the engine's message.
- `case_sensitive` applies to every mode.
- `mode` and `case_sensitive` are both required.
- The intro line of the result of `conversation_history_search` names the reading, that is `mode` and `case_sensitive`.
- The hits of `conversation_history_search` come newest first.
- Each hit has its date, shelf title, category, id and match count.
- An excerpt taken from a title names its source `Title`.
- An excerpt taken from a summary names its source `Summary`.
- An excerpt taken from a prompt names its source `Turn <n>, Person`.
- An excerpt taken from a reply names its source `Turn <n>, Otis`.
- A cap shortens the result and never the stored conversation.
- The tool description states the value of each cap.
- `read_tool_reply_head_length` is the cap for each reply of `conversation_history_read`.
- `search_result_cap` is the cap for the conversations one search lists.
- `excerpts_per_conversation` is a cap for the excerpts of a hit.
- `excerpt_radius` is a cap for the excerpts of a hit.
- `max_first_prompt_line_length` is the cap for the first prompt line that stands in for a missing title.
- `max_first_prompt_line_length` caps the first prompt line on the shelf row as well.
- `uncapped: true` lifts every cap.
- Each result that shows conversation content begins with the frame line; a miss and an error carry none.
- Every cut is stated: the frame line says, in the tool's own words, whether a cap cut anything and how to see everything whole.
- After a cut, the frame line of `conversation_history_read` is "Capped: <parts>. The stored conversation is complete. Call again with uncapped: true to see everything whole."
- Every foreign text in a result, that is prompts, replies, titles, summaries and category names, has its `<on_screen>` markers escaped.

## Otis restructures the history

- A write bundle rides the turn of the "What have we talked about?" conversation, the intent `talked_about`, alone.
- Categories are addressed by name through the matching rule.
- Conversations are addressed by id.
- Each call resolves to a result and an effect.
- The effect of a call is staged in the turn's `Turn_write_set`.
- A new category becomes a record when it is staged.
- A later call in the same turn finds a staged new category by name.
- The read tools see every staged write through the overlay `apply_staged_history_writes`.
- The staged writes commit together with the turn when it ends in a reply.
- `conversation_history_sort(conversation_id, title, summary, category_name)` has the same effect as the taxonomy dialog.
- An unmatched category name in `conversation_history_sort` creates the category.
- `conversation_history_move(conversation_ids, category_name)` takes `conversation_ids` as a deduplicated list.
- When `conversation_history_move` moves the last conversation out of a category, the emptied category vanishes.
- An unmatched name in `conversation_history_move` creates a category.
- `conversation_history_rename_category(category_name, new_name)` refuses an unknown category, listing the existing ones.
- `conversation_history_rename_category` refuses an unchanged name.
- `conversation_history_rename_category` refuses a name another category holds.
- `conversation_history_rename_category` allows a change of case.
- Every write shows in chat as one statement ahead of Otis's reply.
- The dispatch of a write returns an entry.
- The record of a write lands in `tool_results` when the turn commits.
- The renderer registered in the tool entry registry turns the entry into one sentence for the person, a UI string.
- The text to Otis wraps the same sentence in `<on_screen>`.
- An error's detail goes to Otis alone.
