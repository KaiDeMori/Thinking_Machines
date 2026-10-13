# documentation/experience/application_flow.md

The behaviours below are the ones `documentation/experience/application_flow.md` states, in its words.

## Shorthands

- A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow.

## The pages and the router

- While no personal data is stored (`Terminology.md`, Personal data), the technical configuration also offers Restore a backup, so a fresh install can be restored before any API key is entered.
- A completed restore on the technical configuration reloads the page.
- The check for stored personal data is `is_any_personal_data_stored`, which looks for emptiness only.
- When `is_any_personal_data_stored` fails, the technical configuration is shown without the Restore a backup offer.

## Fixed actions and inline controls

- When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation.

## Conversation start

- Clicking another intent button switches the intent.
- After the first non-whitespace input, a reload opens the conversation with its unsent prompt.
- After the first non-whitespace input, a switch of intent updates the stored conversation.

## Turn lifecycle

- In `typing`, after 1s idle, the lifecycle moves to `unsent_prompt_saved`.
- In `typing`, on `pagehide`, the lifecycle moves to `unsent_prompt_saved`.
- In `unsent_prompt_saved`, further typing moves the lifecycle back to `typing`.
- Send stores the prompt as the conversation's unsent prompt, and it stays stored while the turn is in flight.
- On a failure in `in_flight`, the lifecycle moves to `unsent_prompt_saved`.
- On the reply, the turn and the staged writes are committed.
- The unsent prompt belongs to its conversation.

## Conversation

- The prompt is the turn's own `user_prompt`, verbatim.

## Column width and prompt box size

- `otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only.
