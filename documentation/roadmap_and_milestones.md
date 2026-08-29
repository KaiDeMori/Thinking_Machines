# Roadmap and milestones

Future work only: the ordering of what's next, and the one place `[OPEN]` markers appear. What's already built is documented in its own file, never restated here — start at `INDEX.md` to find it. The real source of truth for what exists is always the code itself. The forward milestones are an ordering of confidence and dependency, re-orderable as we learn — there are no dates.

## Build principle

Two foundations meet at the prompt assembler: the technical spine (static client, the Anthropic call seam, the assembler, storage, the experience layer — ordinary engineering) and the authored persona (character, realms, intents — craft, not engineering, and not measurable). The persona is judged only by a real human using the app, never by an eval or by reading transcripts. Persona authoring and translation are continuous craft, threaded through everything, never gated milestone steps. Development runs the main turn on `otis_model` = Sonnet and auxiliary calls on `auxiliary_model` = Haiku; the shipped target sets `otis_model` = Opus, auxiliary calls staying on Haiku. See `platform/model_providers.md`.

## Milestone discipline

Small, coherent milestones, each pinning its own dependencies. A milestone opens with just-in-time API learning (a throwaway spike recorded in `anthropic_experiments/`, so later milestones reuse the finding rather than re-spike), does its steps, and closes with a test-reconciliation step that restores green and re-asserts the intended behaviour. Architecture-checks live at milestone boundaries — each closes the milestone behind it and opens the one ahead. Tests are never a gate during restructuring; `tsc` and `build` are the safety net meanwhile.

## Forward

- **M8 — Backup / Restore** (deliberately last). Gather persistence → zip → parse back. It mirrors the whole persistence schema (per-user IndexedDB plus the per-install key), so it is built once the schema has stopped moving; pre-release storage is reset freely, so deferring costs nothing.

## Open

- `[OPEN]` **Interrupted-turn re-send.** Largely closed, two edges remain. Two guards now hold: the `beforeunload` guard (`src/ui/unload_guard.ts`) makes the browser warn before unload while a turn span is active — the topic turn via `execute_pending_turn`, the meeting turn via meet-Otis's in-flight state — so most reloads-during-thinking never happen; and a persisted per-turn send-attempt cap (`record_send_attempt` in the topic store, `max_send_attempts` in `topic_turn.ts`) resolves a repeatedly interrupted topic turn through the M7 failure machinery as `send_attempts_exhausted` — a transparent completed turn that never re-runs, empty transcript so replay skips it. Remaining edge: meet-Otis's on-load re-run carries no cap (one short onboarding conversation — tolerable).
- `[OPEN]` **M7 system-notice wording.** The per-state chat sentences in `otis/system_notices.md` are provisional drafts; final wording awaits the user. English by design — never translated (error strings are technical truth, not surface copy).
- `[OPEN]` **Computed-answer indicator.** The topic turn carries the native `code_execution` tool, but whether the person learns an answer was computed rather than guessed rests entirely on Otis's prose (a persona disposition in `otis/Otis.md`), so it is not guaranteed. A deterministic alternative would have the app detect a code-execution result block in the model response and render a small computed marker in chat, independent of the reply's wording. Not built: `code_execution` is native and dispatch-less, so its result blocks are not captured by the tool-entry substrate today (they pass through the tool loop inertly and are never persisted); surfacing one would mean capturing that block in the response path and giving it a rendering, likely through the existing tool-entry / `<shown_in_chat>` conventions (`otis/resolve_and_assemble.md`).
