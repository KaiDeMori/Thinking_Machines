# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app is testable end to end and verified by the user in real sessions in Firefox and Chrome: the tester log export, the chat rendering fixes, the fixed actions in the viewport corners, the viewport reset, the mugshot picker, the blank screen and the cloud worlds, backup and restore, the two pure themes, Anacron, the column-width and prompt-box sizing controls, the reserved scrollbar gutter, and the conversation history. Design pointers for each: `documentation/INDEX.md`.

M-History is closed: the shelf with its categories and unsorted region, the delete control, the sort dialog with its proposal call, Otis's read tools on every turn, and the "What have we talked about?" intent with its write tools — all verified by the user in real sessions, judged as working better than imagined. The design is `documentation/experience/conversation_history.md`; the German catalog is complete, its vocabulary noted in `documentation/platform/internationalisation.md`. Gates at the close: `tsc` clean and the production build green; full suite green.

Otis's presence on the Conversation page is built and verified by the user in the browser: two scenes, `looking_into_the_distance` (thinking and ready) and `turning_to_you` (reply shown), in one fixed-pixel slot floated beside the heading, the size tuned by eye; in the wide column the heading, the flip controls, and the presence keep the reading column while the conversation widens (`documentation/experience/application_flow.md`, Conversation and Column width). Gates: `tsc` clean; the tests around the conversation page, the scene images, and the UI strings green.

Spanish is the third locale, for a Spanish-speaking tester: the id `espanol`, the hint "Spanish (Spain)", the document language tag on the root element (a gap closed for every locale), and the catalog `src/localisation/UI_strings_espanol.ts`, translated in a first pass — peninsular Spanish, "tú" — with its vocabulary noted in `documentation/platform/internationalisation.md`, Known gaps. Gates: `tsc` clean; the localisation tests green.

The end-user manual exists: `documentation/Otis_Manual.md`, English only and never translated, written for a skilled end user in a strictly technical register. Its rules, settled with the user over several editing rounds: describe what the user cannot see (rules, invisible behaviour, the why) and leave out what the page already shows; positive statements, no negations that merely name what was left out; no speculation; nothing about Otis's conduct, the internals, dev tooling, or models; interface labels and paths as inline code (`Configuration → Users`), keys as inline code, on-screen sentences in double quotation marks; lists only where every item is an item, headings for structure, a glossary table at the end. By the user's decision the manual is listed nowhere else yet, `documentation/INDEX.md` included.

Every asset the running app fetches is now content-hashed, so a redeployed file can never be served stale from a browser cache — which is why the app carries no version number, cache manifest, or update control. The font binaries moved to `assets/fonts/` and the generated AVIF to `generated/`, both out of `public/`, since Vite copies that folder verbatim; `src/fonts/bundled_fonts.ts` imports each declared face by name with `?url`, and the shelf and scene images resolve through `import.meta.glob` maps. `public/fonts/` keeps only the licence and notice files, so the unreferenced woff2 and the ttf sources stop shipping. `index.html` and `Otis_Manual.html` are the two fixed URLs left, covered by a hosting header rather than by code. The arrangement is described in `documentation/platform/technology.md` (Build stack, Fonts and preloading). Gates: `tsc` clean and the production build green; the visual-representation and shelf tests green; verified by the user in the browser.

The manual is rendered to HTML in the build: a Vite plugin under `src/manual/` turns `documentation/Otis_Manual.md` into `dist/Otis_Manual.html`, one self-contained document beside `index.html`, with a navigation tree on the left (`markdown-it-anchor` for the heading ids, `tocbot` for the tree and the current-section highlight, click-collapsible branches, a collapsible block above the text on a narrow viewport), the system colour scheme via the app's theme tokens, and the bundled fonts inlined. The dev server serves it fresh at `/Otis_Manual.html`. Described in `documentation/platform/technology.md` (The manual document). Gates: `tsc` clean and the production build green; verified by the user in the browser.

## Next step

M-Tester, Step 1 — Layout tuning by eye in the browser, per `documentation/roadmap_and_milestones.md`.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
