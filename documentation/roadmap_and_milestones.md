# Roadmap and milestones

Future work only: the ordering of what's next, and the one place `[OPEN]` markers appear. What's already built is documented in its own file, never restated here — start at `INDEX.md` to find it. The real source of truth for what exists is always the code itself. The forward milestones are an ordering of confidence and dependency, re-orderable as we learn — there are no dates.

## Build principle

Two foundations meet at the prompt assembler: the technical spine (static client, the Anthropic call seam, the assembler, storage, the experience layer — ordinary engineering) and the authored persona (character, realms, intents — craft, not engineering, and not measurable). The persona is judged only by a real human using the app, never by an eval or by reading transcripts. Persona authoring and translation are continuous craft, threaded through everything, never gated milestone steps.

The defaults — which model and which reasoning effort Otis runs on — are decided only by real-world testing, change quickly, and are recorded only in the constants of `src/anthropic/anthropic_models.ts`. An install can override them through the hidden selection on the Technical Configuration page (`platform/model_providers.md`, Models). The one standing rule: development runs on low-cost, low-reasoning defaults.

## Milestone discipline

Small, coherent milestones. A milestone does its steps and closes with a test-reconciliation step that restores green and re-asserts the intended behaviour. Architecture checks live at milestone boundaries — each closes the milestone behind it and opens the one ahead. Tests are never a gate during restructuring; `tsc` and `build` are the safety net meanwhile.

## Forward

The storage shape freezes at the first tester install, which has not happened yet: the database version never changes and a restore refuses an archive whose object stores differ from the live database, so every store and persisted field name is fixed from that install onward. Until then the shape is still free to change. The conversation history, the last feature that needed the shape to move, is built (`experience/conversation_history.md`).

### M-Tester — the first tester release

External testers run the hosted static build and judge Otis by how it genuinely behaves — never by a bug or a half-finished interface. Nothing else enters this milestone. The steps run in this order; layout comes last because it can only settle once the functionality has. The tester log export (copy and save to file) and the chat rendering fixes (emoji font, HTML passthrough, wrapped code blocks, structured error detail, math rendering) are built — `platform/technology.md`, Diagnostics log, Markdown rendering, and Fonts. Backup and restore is built — `platform/data_and_storage.md`. The conversation history is built — `experience/conversation_history.md`. The shelf is cut to the blank screen and the cloud worlds; the other visuals are parked (`experience/thinking_time.md`).

#### Step 1 — Layout tuning

The structural part is built and verified in real sessions — the fixed actions in the viewport corners, the viewport reset on every transition, the space-keeping flip controls, the mugshot picker, and the blank screen (`experience/application_flow.md`, `experience/thinking_time.md`). What remains is tuning in the browser, by the user, against the goal that the same elements appear at the same positions with the same size on every page:

- The corner offsets and sizes of the fixed actions.
- The spacing of the conversation page's regions — reply, waiting area, prompt box — so a state change moves nothing around it.
- The overlay's Show me appears at once when a reply lands while a visual is still finishing; a short opacity transition on that button would soften it, for every visual alike.
- Whatever else looks off in a real session.

#### Closing step — release

Full suite and production build green, then the release itself: build, upload to the hosting server with `index.html` served under `Cache-Control: no-cache` so later releases reach the testers at all (`platform/technology.md`, Static-client constraint), a `tabula_rasa` on every tester install, and the URL, the browser to use (Firefox, the browser the app is developed and tested in), and the log-export instructions (Configuration → Diagnostics log, or `Ctrl+Shift+F`) handed to the testers.

#### Out of scope for M-Tester

API-key handling, new themes, syntax highlighting, the native-speaker review of the German and Spanish catalogs, and any new realm, intent, or feature — with one decided exception, taken before Step 1: Otis reads the manual. That work adds the `read_otis_manual` tool, the `help_with_this_place` intent, and the Configuration hub's Manual link (`otis/prompt_composition.md`, The manual).

## Open

- `[OPEN]` **Interrupted-turn re-send edge.** The conversation turn caps its send attempts and resolves past the cap as `send_attempts_exhausted`; meet-Otis's on-load re-run carries no such cap. One short onboarding conversation — tolerable, noted so it is not forgotten.
- `[OPEN]` **Fallback model on a refusal.** Whether a turn refused by the provider runs once on a fallback model, with the person told in the chat, is a decision for the user, now that the one known refusal source is fixed and verified. The plan, starting with that decision, is `Tasks/fallback_model.md`; the background is `platform/model_refusals.md`.
- `[OPEN]` **Leeway of the `person_information_write` description.** The wording in the code passes Fable's classifier, and two of its parts sit close to the threshold. Plainer variants and the re-check procedure are in `anthropic_experiments/fable_refusal_source/README.md`, Open points.
