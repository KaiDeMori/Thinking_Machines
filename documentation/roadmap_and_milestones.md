# Roadmap and milestones

Future work only: the ordering of what's next, and the one place `[OPEN]` markers appear. What's already built is documented in its own file, never restated here — start at `INDEX.md` to find it. The real source of truth for what exists is always the code itself. The forward milestones are an ordering of confidence and dependency, re-orderable as we learn — there are no dates.

## Build principle

Two foundations meet at the prompt assembler: the technical spine (static client, the Anthropic call seam, the assembler, storage, the experience layer — ordinary engineering) and the authored persona (character, realms, intents — craft, not engineering, and not measurable). The persona is judged only by a real human using the app, never by an eval or by reading transcripts. Persona authoring and translation are continuous craft, threaded through everything, never gated milestone steps.

Model selection is out of scope. Which model and which reasoning effort Otis runs on is decided only by real-world testing, changes quickly, and is recorded nowhere but in the constants of `src/anthropic/anthropic_models.ts`. The one standing rule: development runs on low-cost, low-reasoning models.

## Milestone discipline

Small, coherent milestones. A milestone does its steps and closes with a test-reconciliation step that restores green and re-asserts the intended behaviour. Architecture checks live at milestone boundaries — each closes the milestone behind it and opens the one ahead. Tests are never a gate during restructuring; `tsc` and `build` are the safety net meanwhile.

## Forward

### M-Tester — the first tester release

External testers run the hosted static build and judge Otis by how it genuinely behaves — never by a bug or a half-finished interface. Nothing else enters this milestone. The steps run in this order; layout comes last because it can only settle once the functionality has.

#### Step 1 — Tester log export

The hosted build has no log today. `src/diagnostics/file_log.ts` produces every entry as a finished markdown string but ships it only to the dev server's receiver route, and `logging_active()` is false outside `import.meta.env.DEV`. A tester's bug report without a log cannot be traced.

- A second transport beside the file transport, gated by its own flag `browser_logging_enabled`: the same entries are appended to an IndexedDB object store, capped at a fixed entry count with the oldest trimmed, so the log survives a reload and a crash mid-turn.
- An export surface: a hotkey opens a fullscreen text area holding the stored entries, with one copy-to-clipboard button. The tester pastes the text into a message to us. Proposed hotkey: `Ctrl+Shift+L`; verify it is unbound in the browser before settling on it.
- The abbreviated format stays: the system prompt as its line count, tool descriptions and encrypted payloads as markers. The export never carries the persona prose.
- The console diagnostics in `src/diagnostics/otis_log.ts` are untouched.

#### Step 2 — Chat rendering defects

Small, visible in every session, addressed without widening them.

- Emoji: some emoji (the rock emoji among them) render as a box with a question mark. The bundled reading fonts precede the system stack and lack the glyph. Bundle an emoji font that covers the full set under `public/fonts/`, register it in `src/fonts/bundled_fonts.ts`, and append it to the font stacks.
- Stray HTML: a reply once contained a literal `<br>` shown as text. markdown-it runs with HTML passthrough off, so any tag Otis emits is displayed verbatim. Keep passthrough off; decide at implementation whether known inline tags are stripped or converted.
- Fenced code blocks often get a horizontal scrollbar. Try forced wrapping versus a wider box; keep whichever reads better.
- Error detail: the failure detail shown in chat arrives unformatted. Structured detail is pretty-printed JSON inside a fenced code block.

#### Step 3 — Layout stability

The same elements appear at the same positions with the same size, on every page. The app is currently close to the contrary of that.

- One permanent position for the Back to Home button and one for the Configuration button, identical across all pages.
- After any transition the viewport sits at the top of the page, so the first lines of the conversation are visible.
- State changes on the conversation page (waiting area, prompt box, flip controls) do not move the surrounding elements.

#### Out of scope for M-Tester

Model and effort selection, API-key handling, backup/restore, new themes, the input-box toggles, syntax highlighting, and any new realm, topic, or feature.

### M8 — Backup / Restore

Deliberately last. Gather persistence → zip → parse back. It mirrors the whole persistence schema (per-user IndexedDB plus the per-install keys), so it is built once the schema has stopped moving; pre-release storage is reset freely, so deferring costs nothing.

## Open

- `[OPEN]` **Interrupted-turn re-send edge.** The topic turn caps its send attempts and resolves past the cap as `send_attempts_exhausted`; meet-Otis's on-load re-run carries no such cap. One short onboarding conversation — tolerable, noted so it is not forgotten.
- `[OPEN]` **System-notice wording.** The per-state chat sentences in `otis/system_notices.md` are provisional drafts; final wording awaits the user. English by design — never translated (error strings are technical truth, not surface copy).
