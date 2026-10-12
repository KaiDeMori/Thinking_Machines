# documentation/experience/application_flow.md

The behaviours below are the ones `documentation/experience/application_flow.md` states, in its words.

## Shorthands

- A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow.
- An inline control means something only inside its page and sits in the flow: the option buttons, the shelf, the visual shelf, the flip controls, Send, Test.
- The forward step is the one action that moves the current page on, labelled per page (Continue, Take a seat).

## The pages and the router

- While no personal data is stored (`Terminology.md`, Personal data), the technical configuration also offers Restore a backup, so a fresh install can be restored before any API key is entered.
- A completed restore on the technical configuration reloads the page.
- The check for stored personal data is `is_any_personal_data_stored`, which looks for emptiness only.
- When `is_any_personal_data_stored` fails, the technical configuration is shown without the Restore a backup offer.

## Fixed actions and inline controls

- The positions of the fixed actions are viewport corners, not anchored to the reading column, so the same action is always in the same place.
- The scrollbar gutter is always reserved.
- When a page starts to scroll, neither the corners nor the centred reading column shift.
- A running thinking visual takes the whole viewport, gutter included.
- When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation.
- Home's shelf is wider than the reading column.
- The two-column Appearance layout is wider than the reading column.
- The conversation pages are wider than the reading column under the Wide preference.

## Conversation start

- Clicking another intent button switches the intent.
- After the first non-whitespace input, a reload opens the conversation with its unsent prompt.
- After the first non-whitespace input, a switch of intent updates the stored conversation.

## Turn lifecycle

- In `typing`, after 1s idle, the lifecycle moves to `unsent_prompt_saved`.
- In `typing`, on `pagehide`, the lifecycle moves to `unsent_prompt_saved`.
- In `unsent_prompt_saved`, further typing moves the lifecycle back to `typing`.
- On a failure in `in_flight`, the lifecycle moves to `unsent_prompt_saved`.
- On the reply, the turn and the staged writes are committed.
- The unsent prompt belongs to its conversation.

## Conversation

- The slot's top edge is the heading's top edge.
- The conversation view clears below the slot.
- Each of the two lines is kept to one line and cut with an ellipsis.
- The prompt is the turn's own `user_prompt`, verbatim.
- Collapsed, the whole prompt runs as one line, cut with an ellipsis where text is hidden.
- Expanded, the person's line breaks return.
- Expanded, the box grows with the prompt up to a fixed height.
- Expanded, the box scrolls beyond the fixed height.

### Focus

- With Show me focused, Enter reveals the reply.

## Column width and prompt box size

- `otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only.
- Under the root attribute, the column grows to the wide width.
- Under the root attribute, the caps on paragraphs and the textarea lift with the column, so the reply and the prompt box widen together.
- Under the Wide preference, the page heading, the title and category, the flip controls and Otis's presence keep the reading column's width.
- Under the Wide preference, the page heading, the title and category, the flip controls and Otis's presence are centred on the same axis as the column.
- Maximized, the box stays in the page flow and only grows tall.
- Maximized, the box's width is always the column's, so it never meets the corner actions.
