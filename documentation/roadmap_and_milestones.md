# Roadmap and milestones

Future work only: the ordering of what's next, and the one place `[OPEN]` markers appear. What's already built is documented in its own file, never restated here — start at `INDEX.md` to find it. The real source of truth for what exists is always the code itself. The forward milestones are an ordering of confidence and dependency, re-orderable as we learn — there are no dates.

## Build principle

Two foundations meet at the prompt assembler: the technical spine (static client, the Anthropic call seam, the assembler, storage, the experience layer — ordinary engineering) and the authored persona (character, realms, intents — craft, not engineering, and not measurable). The persona is judged only by a real human using the app, never by an eval or by reading transcripts. Persona authoring and translation are continuous craft, threaded through everything, never gated milestone steps.

Model selection is out of scope. Which model and which reasoning effort Otis runs on is decided only by real-world testing, changes quickly, and is recorded nowhere but in the constants of `src/anthropic/anthropic_models.ts`. The one standing rule: development runs on low-cost, low-reasoning models.

## Milestone discipline

Small, coherent milestones. A milestone does its steps and closes with a test-reconciliation step that restores green and re-asserts the intended behaviour. Architecture checks live at milestone boundaries — each closes the milestone behind it and opens the one ahead. Tests are never a gate during restructuring; `tsc` and `build` are the safety net meanwhile.

## Forward

### M-Tester — the first tester release

External testers run the hosted static build and judge Otis by how it genuinely behaves — never by a bug or a half-finished interface. Nothing else enters this milestone. The steps run in this order; layout comes last because it can only settle once the functionality has. The tester log export and the chat rendering fixes (emoji font, HTML passthrough, wrapped code blocks, structured error detail) are built — `platform/technology.md`, Diagnostics log, Markdown rendering, and Fonts. The shelf is cut to the blank screen and the cloud worlds; the other visuals are parked (`experience/thinking_time.md`).

#### Step 1 — Layout tuning

The structural part is built — the fixed app header with its two slots, the viewport reset on every transition, and the space-keeping flip controls (`experience/application_flow.md`). What remains is tuning in the browser, by the user, against the goal that the same elements appear at the same positions with the same size on every page:

- The header height and the placement of its two actions.
- The spacing of the conversation page's regions — reply, waiting area, prompt box — so a state change moves nothing around it.
- Whatever else looks off in a real session.

#### Closing step — test reconciliation

Full suite green, then browser verification of the milestone's changes in one real session: log export, emoji, code blocks, a provoked failure notice, and the header on every page.

#### Out of scope for M-Tester

Model and effort selection, API-key handling, backup/restore, new themes, the input-box toggles, syntax highlighting, and any new realm, topic, or feature.

### M8 — Backup / Restore

Deliberately last. Gather persistence → zip → parse back. It mirrors the whole persistence schema (per-user IndexedDB plus the per-install keys), so it is built once the schema has stopped moving; pre-release storage is reset freely, so deferring costs nothing.

## Open

- `[OPEN]` **Interrupted-turn re-send edge.** The topic turn caps its send attempts and resolves past the cap as `send_attempts_exhausted`; meet-Otis's on-load re-run carries no such cap. One short onboarding conversation — tolerable, noted so it is not forgotten.
- `[OPEN]` **System-notice wording.** The per-state chat sentences in `otis/system_notices.md` are provisional drafts; final wording awaits the user. English by design — never translated (error strings are technical truth, not surface copy).
