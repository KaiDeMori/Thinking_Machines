# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app is testable end to end and verified by the user in real sessions in Firefox and Chrome: the tester log export, the chat rendering fixes, the fixed actions in the viewport corners, the viewport reset, the mugshot picker, the blank screen and the cloud worlds, backup and restore, the two pure themes, Anacron, the column-width and prompt-box sizing controls, the reserved scrollbar gutter, and the conversation history. Design pointers for each: `documentation/INDEX.md`.

M-History is closed: the shelf with its categories and unsorted region, the delete control, the sort dialog with its proposal call, Otis's read tools on every turn, and the "What have we talked about?" intent with its write tools — all verified by the user in real sessions, judged as working better than imagined. The design is `documentation/experience/conversation_history.md`; the German placeholders are listed in `documentation/platform/internationalisation.md`. Gates at the close: `tsc` clean and the production build green; full suite green.

Otis's presence on the Conversation page is wired: two new scenes, `looking_into_the_distance` (thinking and ready) and `turning_to_you` (reply shown), in one fixed-height slot above the reply (`documentation/experience/application_flow.md`, Conversation). The six PNGs under `assets/visual_representations/<id>/` are placeholders — copies of `thinking_on_a_rock.png` — until the real art lands: seated transparent cutouts, looking away versus turned to the reader.

## Next step

Replace the six placeholder scene PNGs with the real art, then M-Tester, Step 1 — Layout tuning by eye in the browser (the presence slot's height and placement included), per `documentation/roadmap_and_milestones.md`.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
