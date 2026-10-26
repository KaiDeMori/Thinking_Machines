# documentation/experience/conversation_history.md

The behaviours below are the ones `documentation/experience/conversation_history.md` states, in its words.

## Shorthands

- The **first prompt line**, the first non-empty line of the first prompt with its whitespace collapsed and capped against a pasted document, is computed on demand.
- A row shows the conversation's date and its **shelf title**: the title if the conversation has one, else its first prompt line, else the intent's question, else "Untitled conversation".
- The **taxonomy proposal** is one structured-output call on the auxiliary model (`request_sort_proposal`, usage purpose `sort_proposal`): a title, a summary and a category name, all required, every field trimmed.

## The data

- The person's words are stored once, as the `user_prompt` of the turn that carries them.
- `delete_conversation` also removes the conversation's `tool_results` rows.
- The ids of the categories the person folded shut on Home are stored as a JSON entry, `otis_dio_folded_categories`.

## The shelf

- `build_shelf_regions` treats a conversation whose category is unknown as unsorted, so nothing is hidden.
- Using a row's delete control shows a native confirm that names the shelf title and states that deletion cannot be undone, and `delete_conversation` runs on confirmation only.

## Taxonomizing a conversation

- On "Shelve", the flow creates the category if it is new and calls `sort_conversation` with the title, the summary and the category.
- The usage purpose of the taxonomy proposal call is `sort_proposal`.
