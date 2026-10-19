# The first startup

A fresh browser meets three pages, one job each, in this order: the key, the question, the restore. The person enters the API key before anything else, says whether they are new or bring a Backup, and then either walks into onboarding or restores. Nothing goes on before a key has passed the connection test.

Why: two people arrive at the same door with different first questions. The new person's first question is the key; the returning person's is "where is my stuff". Today the technical configuration page asks the key first and keeps the Restore a backup offer at the bottom, so the returning person reads past the thing they came for. And without the key first, a restore could carry a person into Otis with no key in sight, which is a confusion nobody should meet.

## Decided

- The key comes first. No page after it exists without a stored key that passed the connection test.
- Three pages, one job each, and no page changes shape under the person's eyes.
- The key page: the key field and the connection test, nothing else. A successful test moves on by itself, as the technical configuration does today. The hidden Model section stays on the technical configuration page and is not on the key page.
- The preload keeps its place: after the successful test, before the next page.
- The question page: two inline buttons, "I'm new here" and "I have a backup", and nothing else. No forward step, no Home.
- The restore page: the restore control the technical configuration page has today, `build_restore_backup_control`, and one inline button, "Back", to the question page. A completed restore reloads the page, as today; the key is already stored, so the reload enters at the initial route.
- "I'm new here" enters onboarding at the language step.
- The question page is reached only while no personal data is stored (`Terminology.md`, Personal data). With personal data stored, the key page moves on to the initial route as the technical configuration does today, so a browser that lost only its key never sees the question or the restore. The check is `is_any_personal_data_stored`, moved from the Restore offer to the step after the key.
- A reload on the question page or the restore page lands on the question page again: `determine_initial_route` answers the question page for a stored key with no personal data stored, before its onboarding entry.
- A fresh browser's first page is the key page: `determine_initial_route` sends "no API key stored" there instead of to the technical configuration.
- The technical configuration page is not changed by this milestone.
- No stored shape changes. The database version stays.
- The on-screen words of the three pages, in the three interface languages, are Wally's.

## Steps

1. [x] **The key page.** One `render_*` function in its own file, composed from the technical configuration's key field and connection test. On success, the preload, then the next step of the first startup.
2. [x] **The question page.** Two inline buttons. "I'm new here" enters onboarding at the language step; "I have a backup" opens the restore page.
3. [x] **The restore page.** `build_restore_backup_control` and "Back". A completed restore reloads the page.
4. [ ] **The router.** `determine_initial_route` gains the entry for a stored key with no personal data stored: the question page. The three routes and the absence of fixed actions on the three pages came with steps 1 to 3.
5. [ ] **Documentation.** `documentation/experience/application_flow.md`: the journey diagram, the pages and the router, fixed actions. `documentation/Otis_Manual.md`: the first startup in Wally's words, with the on-screen sentences quoted verbatim. `documentation/Terminology.md` only if a new term is needed.
6. [ ] **Tests.** `tests/experience/application_flow.behaviours.md` and `application_flow.test.ts`: the behaviours the document states for the three pages and the initial route; the tests of the Restore offer on the technical configuration follow the document.

## Open

- The on-screen words of the three pages in the three interface languages. Wally.
- The manual's lines for the first startup. Wally.

## Out of scope

- The technical configuration page and its hidden Model section.
- The steps of onboarding.
- The S-side migration.
- The feedback sheet for Otis 1.
