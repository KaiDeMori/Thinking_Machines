# Roadmap and milestones

Future work only: the ordering of what's next, and the one place `[OPEN]` markers appear. What's already built is documented in its own file, never restated here — start at `INDEX.md` to find it. The real source of truth for what exists is always the code itself. The forward milestones are an ordering of confidence and dependency, re-orderable as we learn — there are no dates.

## Build principle

Two foundations meet at the prompt assembler: the technical spine (static client, the Anthropic call seam, the assembler, storage, the experience layer — ordinary engineering) and the authored persona (character, realms, intents — craft, not engineering, and not measurable). The persona is judged only by a real human using the app, never by an eval or by reading transcripts. Persona authoring and translation are continuous craft, threaded through everything, never gated milestone steps.

Model selection is out of scope. Which model and which reasoning effort Otis runs on is decided only by real-world testing, changes quickly, and is recorded nowhere but in the constants of `src/anthropic/anthropic_models.ts`. The one standing rule: development runs on low-cost, low-reasoning models.

## Milestone discipline

Small, coherent milestones. A milestone does its steps and closes with a test-reconciliation step that restores green and re-asserts the intended behaviour. Architecture checks live at milestone boundaries — each closes the milestone behind it and opens the one ahead. Tests are never a gate during restructuring; `tsc` and `build` are the safety net meanwhile.

## Forward

Two milestones now precede the M-Tester release. The reason is the storage shape: the database version never changes and a restore refuses an archive whose object stores differ from the live database, so a store or a persisted field name can only change before the first tester install. The conversation history needs a new store and new fields, and the record it lives on carries a name that must change first. Both milestones follow one plan, `experience/conversation_history_plan.md`, which holds the vocabulary, the design, the step detail, and the progress.

### M-Rename — Topic becomes conversation

The term of art "Topic" retires. The record, the store, the page, and the strings say "conversation"; the five buttons say "intent", as the code already does; "topic" returns to plain English for the subject of a conversation. Persisted names change too: the object store, the key field, the session-state pointer, the usage record field. The meet-Otis store moves aside as `meetings` so the name is free. One session, mechanical apart from a handful of prose decisions listed in the plan. Closes with `tsc`, the production build, and the full suite.

### M-History — the conversation history

The shelf on Home grouped into conversation categories above the unsorted conversations, positions stable in creation order; a delete control per row; a sort action on the Conversation page that proposes a title, a summary, and a category through one auxiliary-model call and confirms them in a dialog; a read-only tool bundle that lets Otis see, open, and search previous conversations on every turn; and a sixth, earned intent, "What have we talked about?", on whose turn alone Otis may sort, move, and rename through tools that show their effect in chat. Five steps and a closing step, each sized for one session, in the plan. Closes with the full suite, the production build, and the plan's design sections becoming `experience/conversation_history.md`.

### M-Tester — the first tester release

External testers run the hosted static build and judge Otis by how it genuinely behaves — never by a bug or a half-finished interface. Beyond M-Rename and M-History above, nothing else enters this milestone. The steps run in this order; layout comes last because it can only settle once the functionality has. The tester log export (copy and save to file) and the chat rendering fixes (emoji font, HTML passthrough, wrapped code blocks, structured error detail, math rendering) are built — `platform/technology.md`, Diagnostics log, Markdown rendering, and Fonts. Backup and restore is built — `platform/data_and_storage.md`. The shelf is cut to the blank screen and the cloud worlds; the other visuals are parked (`experience/thinking_time.md`).

#### Step 1 — Layout tuning

The structural part is built and verified in real sessions — the fixed actions in the viewport corners, the viewport reset on every transition, the space-keeping flip controls, the mugshot picker, and the blank screen (`experience/application_flow.md`, `experience/thinking_time.md`). What remains is tuning in the browser, by the user, against the goal that the same elements appear at the same positions with the same size on every page:

- The corner offsets and sizes of the fixed actions.
- The spacing of the conversation page's regions — reply, waiting area, prompt box — so a state change moves nothing around it.
- The overlay's Show me appears at once when a reply lands while a visual is still finishing; a short opacity transition on that button would soften it, for every visual alike.
- Whatever else looks off in a real session.

#### Closing step — release

Full suite and production build green, then the release itself: build, upload to the hosting server, a `tabula_rasa` on every tester install, and the URL plus the log-export instructions (Configuration → Diagnostics log, or `Ctrl+Shift+F`) handed to the testers.

#### Out of scope for M-Tester

Model and effort selection, API-key handling, new themes, syntax highlighting, and any new realm, intent, or feature beyond M-History.

## Open

- `[OPEN]` **Interrupted-turn re-send edge.** The conversation turn caps its send attempts and resolves past the cap as `send_attempts_exhausted`; meet-Otis's on-load re-run carries no such cap. One short onboarding conversation — tolerable, noted so it is not forgotten.
- `[OPEN]` **System-notice wording.** The per-state chat sentences in `otis/system_notices.md` are provisional drafts; final wording awaits the user. English by design — never translated (error strings are technical truth, not surface copy).
