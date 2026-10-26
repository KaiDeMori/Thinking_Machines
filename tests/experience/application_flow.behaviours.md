# documentation/experience/application_flow.md

The behaviours below are the ones `documentation/experience/application_flow.md` states, in its words.

## Shorthands

- A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow.

## The whole journey

- In onboarding, Appearance leads to Visual representation, then Welcome, then Meet Otis.

## The pages and the router

- Nothing on What Otis keeps writes: the notebook and the person information are exactly as stored after folding, Show me and leaving through Home.
- Until "Now" is pressed, the check does not resolve and the stored version is unchanged.
- `determine_initial_route` decides the entry: no API key and no per-install language stored, the language page; no API key stored, the API key page; no personal data stored, the question page; the onboarding completion flag not set, onboarding at the saved resume step or at the appearance step if none is saved; an active conversation stored, that conversation; otherwise Home.
- In `determine_initial_route`, the check for stored personal data is `is_any_personal_data_stored`. A failed check counts as personal data stored.
- A choice on the language page writes the per-install language, `otis_dio_first_startup_language`, and opens the API key page.
- With the API key stored, the initial route is the question page only while no personal data is stored, so a browser that lost only its API key never sees the question page or the restore page.
- "I'm new here" writes the language preference, `otis_dio_language`, from the per-install language (English while none is stored) and enters onboarding at the appearance step. "I have a backup" opens the restore page.

## Fixed actions and inline controls

- When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation.
- "Now" is removed after success and after failure.

## Conversation start

- After the first non-whitespace input, a reload opens the conversation with its unsent prompt.

## Turn lifecycle

- The prompt box saves its text as the conversation's unsent prompt after 1s idle and on `pagehide`, also for further typing after a save.
- Send stores the prompt as the conversation's unsent prompt, and it stays stored while the turn is in flight.
- On a failure in `in_flight`, the lifecycle moves to `unsent_prompt_saved`.
- On the reply, the turn and the staged writes are committed.
- The unsent prompt belongs to its conversation.

## Column width and prompt box size

- `otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only.
