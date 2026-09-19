# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app is testable end to end and verified by the user in real sessions in Firefox and Chrome: the tester log export, the chat rendering fixes, the fixed actions in the viewport corners, the viewport reset, the mugshot picker, the blank screen and the cloud worlds, backup and restore, the two pure themes, Anacron, the column-width and prompt-box sizing controls, the reserved scrollbar gutter, and the conversation history. Design pointers for each: `documentation/INDEX.md`.

M-History is closed: the shelf with its categories and unsorted region, the delete control, the sort dialog with its proposal call, Otis's read tools on every turn, and the "What have we talked about?" intent with its write tools — all verified by the user in real sessions, judged as working better than imagined. The design is `documentation/experience/conversation_history.md`; the German catalog is complete, its vocabulary noted in `documentation/platform/internationalisation.md`. Gates at the close: `tsc` clean and the production build green; full suite green.

Otis's presence on the Conversation page is built and verified by the user in the browser: two scenes, `looking_into_the_distance` (thinking and ready) and `turning_to_you` (reply shown), in one fixed-pixel slot floated beside the heading, the size tuned by eye; in the wide column the heading, the flip controls, and the presence keep the reading column while the conversation widens (`documentation/experience/application_flow.md`, Conversation and Column width). Gates: `tsc` clean; the tests around the conversation page, the scene images, and the UI strings green.

Spanish is the third locale, for a Spanish-speaking tester: the id `espanol`, the hint "Spanish (Spain)", the document language tag on the root element (a gap closed for every locale), and the catalog `src/localisation/UI_strings_espanol.ts`, which carries the English text as placeholders (`documentation/platform/internationalisation.md`, Known gaps). Gates: `tsc` clean; the localisation tests green, the document language covered by its own test file.

## Next step

The Spanish translation pass over `src/localisation/UI_strings_espanol.ts`, in a dedicated session: peninsular Spanish, "tú". Then M-Tester, Step 1 — Layout tuning by eye in the browser, per `documentation/roadmap_and_milestones.md`.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
