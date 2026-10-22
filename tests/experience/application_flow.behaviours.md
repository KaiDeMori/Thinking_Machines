# documentation/experience/application_flow.md

The behaviours below are the ones `documentation/experience/application_flow.md` states, in its words.

## Shorthands

- A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow.

## The whole journey

- In onboarding, Appearance leads to Visual representation, Visual representation to Welcome, and Welcome to Meet Otis.

## The pages and the router

- Among the routes is `language`, and for it `create_navigate` renders Language into the mount point.
- The Configuration hub leads to Appearance, Language, Technical configuration, Backup and restore, What Otis keeps, Usage (an expert entry), the re-read of the welcome text, the Manual and the Diagnostics log. The Manual opens the rendered `Otis_Manual.html` in a new tab and is the one entry that leaves the app.
- The hub's last button is the Expert switch. While expert is off, the button opens a dialog with one sentence and two buttons, and confirming turns expert on. While expert is on, the button turns it off. (Asserted with the line above, for the off state.)
- Appearance holds the theme, the visual representation, the fonts and the text size, and, as an expert group, the cache clock's face.
- Language, a configuration sub-page, holds the heading "Language" and the language control, and nothing else; its fixed actions are Home and Configuration.
- On Language, the language control is the one `build_language_control` builds, with the button of the current interface language marked.
- A choice on Language writes the language preference, `otis_dio_language`, and opens the page again. The router then applies the document language, so the heading and the fixed actions show in the chosen language at once.
- While personal data is stored, the technical configuration is shown without the Restore a backup offer.
- A completed restore on the technical configuration reloads the page.
- The check for stored personal data is `is_any_personal_data_stored`, which looks for emptiness only.
- The technical configuration appears once `is_any_personal_data_stored` has answered.
- When `is_any_personal_data_stored` fails, the technical configuration is shown without the Restore a backup offer.
- Nothing on What Otis keeps writes: the notebook and the person information are exactly as stored after folding, Show me and leaving through Home.
- A lower version shows the update notice: heading, storage line, release words, backup line, in the interface language.
- The notice has one button, the forward step "Now" ("Jetzt", "Ahora"), and no other fixed action.
- Until "Now" is pressed, the check does not resolve and the stored version is unchanged.
- `determine_initial_route` decides the entry: no API key and no per-install language stored, the language page; no API key stored, the API key page; no personal data stored, the question page; the onboarding completion flag not set, onboarding at the saved resume step or at the appearance step if none is saved; an active conversation stored, that conversation; otherwise Home.
- A reload on the language page or the API key page lands on the same page again.
- A reload on the question page or the restore page lands on the question page again.
- In `determine_initial_route`, the check for stored personal data is `is_any_personal_data_stored`. A failed check counts as personal data stored.
- The language page, the first page of a fresh browser, has the language control, with one button per interface language, each labelled in its own language, and nothing else: no heading, no fixed actions.
- On the language page, the language control is the one `build_language_control` builds.
- A choice on the language page writes the per-install language, `otis_dio_first_startup_language`, and opens the API key page.
- A stored per-install language that matches no locale counts as not stored.
- The API key page, which on a fresh browser is the page after the language page, has the heading "Your API key" and the API key field with its connection test, and nothing else: no Model section, no Restore a backup, no fixed actions.
- On the API key page, the field and the test are shared with the technical configuration: both pages compose one control (`create_API_key_field`).
- A start after a confirmed-invalid API key was removed also enters the API key page. If no per-install language is stored, the language page comes first. The page shows the removal notice under the empty field.
- After a successful test, the API key page runs the preload and enters at the initial route, which `determine_initial_route` decides before the preload starts.
- With the API key stored, the initial route the API key page enters is the question page only while no personal data is stored, so a browser that lost only its API key never sees the question page or the restore page.
- The preload is shown after the connection test, before the initial route is entered.
- The question page holds two inline buttons, "I'm new here" and "I have a backup", and nothing else: no heading, no forward step, no fixed actions.
- "I'm new here" writes the language preference, `otis_dio_language`, from the per-install language (English while none is stored) and enters onboarding at the appearance step. "I have a backup" opens the restore page.
- The restore page has the heading "Restore a backup", the restore control, and beneath it one inline button, "Back", to the question page. The restore control is the one that the technical configuration and Backup and restore also compose (`build_restore_backup_control`). The page has no fixed actions.
- A completed restore on the restore page reloads the page, and with the API key stored the reload enters at the initial route.

## Fixed actions and inline controls

- When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation.
- Once pressed, "Now" is disabled.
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
