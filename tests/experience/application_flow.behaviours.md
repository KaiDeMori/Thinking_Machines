# documentation/experience/application_flow.md

The behaviours below are the ones `documentation/experience/application_flow.md` states, in its words.

## Shorthands

- A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow.

## The pages and the router

- While personal data is stored, the technical configuration is shown without the Restore a backup offer.
- A completed restore on the technical configuration reloads the page.
- The check for stored personal data is `is_any_personal_data_stored`, which looks for emptiness only.
- The technical configuration appears once `is_any_personal_data_stored` has answered.
- When `is_any_personal_data_stored` fails, the technical configuration is shown without the Restore a backup offer.
- Nothing on What Otis keeps writes: the notebook and the person information are exactly as stored after folding, Show me and leaving through Home.
- A lower version shows the update notice: heading, storage line, release words, backup line, in the interface language.
- The notice holds one button, the forward step "Now" ("Jetzt", "Ahora"), and no other fixed action.
- Until "Now" is pressed, the check does not resolve and the stored version is unchanged.
- `determine_initial_route` decides the entry: no API key stored, the API key page; the onboarding completion flag not set, onboarding at the saved resume step or at the language step; an active conversation stored, that conversation; otherwise Home.
- The API key page, the first page of a fresh browser, holds the heading "Your API key", the API key field and its connection test, and nothing else: no Model section, no Restore a backup, no fixed actions.
- On the API key page, the API key field and connection test are the technical configuration's, one control both pages compose (`create_API_key_field`).
- A start after a confirmed-invalid API key was removed enters the API key page as well, and the page shows the removal notice under the empty field.
- After a successful test, the API key page runs the preload and enters at the initial route.

## Fixed actions and inline controls

- When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation.
- "Now" is disabled once pressed.
- "Now" is removed after success and after failure.

## Conversation start

- Clicking another intent button switches the intent.
- After the first non-whitespace input, a reload opens the conversation with its unsent prompt.
- After the first non-whitespace input, a switch of intent updates the stored conversation.

## Turn lifecycle

- The prompt box saves its text as the conversation's unsent prompt after 1s idle and on `pagehide`, also for further typing after a save.
- Send stores the prompt as the conversation's unsent prompt, and it stays stored while the turn is in flight.
- On a failure in `in_flight`, the lifecycle moves to `unsent_prompt_saved`.
- On the reply, the turn and the staged writes are committed.
- The unsent prompt belongs to its conversation.

## Conversation

- The prompt is the turn's own `user_prompt`, verbatim.

## Column width and prompt box size

- `otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only.
