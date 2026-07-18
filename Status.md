# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M5 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, and the soundscape topic plus its listening-suggestion visual. The soundscape content is now fully authored and wired: the realm (stance) at `otis/realms/soundscape.realm.md`, the per-source repertoire in `otis/soundscapes/repertoire/`, assembled at build by `src/otis/soundscape_repertoire.ts` and attached to the Haiku side-call with its updated prompt. The built milestones and their design pointers are the roadmap's `## Done`.

**M6 — the ruse_generator** is under way. The opening architecture check is done (no drift). Part A (preparation) is done: Step 1 extracted turn orchestration into `src/otis/topic_turn.ts` (out of the page-layer `prompt_box.ts`), dropped the always-`null` `active_activity` slot, and dissolved `run_otis_turn`'s `extra_tool_bundles` into caller-composed `tool_bundles` via the new `otis_tool_bundles(user_id)` helper. Step 2 built the tool-entry persistence substrate: `Tool_result_payload`/`Otis_reply_outcome` carry entries out of `drive_tool_loop` in call order, `Stored_turn.tool_entries?` persists them, a standalone renderer registry (`src/otis/tool_entry_registry.ts`, empty until Part C registers `ruse_generator`) projects them to both to_otis (replay) and to_user (visible chat), and `build_conversation`/`conversation_page.ts` wire both in — proven end-to-end by a test-only tool in `tests/otis/topic_turn.test.ts`. Everything is provably inert in production (no shipped tool attaches an entry yet). `tsc` / suite / build green (248 tests).

Part B (the spike) is done too: `anthropic_experiments/citations_and_structured_outputs/` ran live against Haiku 4.5, Sonnet 5, and Opus 4.8. Neither `web_search` nor `web_fetch` (either citations state) 400s alongside `output_config.format` — each `ruse_generator` online audit step is a **single call**, not a call pair. A byproduct correction: the earlier Haiku-only finding that `minLength`/`minItems` are rejected does not hold — now accepted (200) on all three models; `additionalProperties: false` is still required. Both findings are folded into `planning/platform/model_providers.md` and `planning/otis/activities/ruse_generator_implementation_plan.md` § Part B.

Part C is under way. Step 3 (the `call_model` seam) is done: `src/anthropic/call_model.ts` is a one-request/response wrapper beside `side_call.ts`, returning the full `Anthropic.Message`; `anthropic_client_seam.ts`'s `create_anthropic_client`/`describe_request_failure` are now exported so it reuses them; the `effort`/`thinking`/`online` gate against `Auxiliary_model_id` (Haiku) is a compile-time `never`, not a runtime check. Step 4 (the flow) is done too: `src/otis/ruse_generator_flow.ts` runs `audit_input` (online, doubles as the source harvest) → `manipulate` (offline) → `audit_delta` (online), all on `otis_model`, `call_model` taken by injection for offline testing. Per-step bounded retries (`max_step_attempts = 3`) apply only to transient failures (malformed output, request errors) — a semantic verdict (statement untrue, delta rejected) fails the flow immediately, never retried. The as-built decisions the design doc left open (model reuse, retry semantics, the three schemas) are folded into `planning/otis/activities/ruse_generator_implementation_plan.md` § Part C.

Step 5 (the bundle and the wiring) is done: `src/otis/ruse_generator_tool.ts` carries the spec (input `correct_statement`), `create_ruse_generator_dispatch(api_key, run_flow?)`, `ruse_generator_tool_bundle(api_key)`, and the `ruse_generator_entry_renderer` — registered in `tool_entry_registry.ts` (which now imports it; the tool imports only the `Tool_entry_renderer` type, so no cycle). The dispatch always resolves to an `{entry}` payload — success, a flow `"failed"` outcome, and a blank-input guard alike — so live tool_result and replay match by construction; the two failure paths become `is_error` entries. The bundle joins `execute_pending_turn`'s composition (all intents), never `otis_tool_bundles` (shared with meet-Otis). The tool description and `ruse_instructions` are provisional placeholders pending Step 6. `tsc` / suite / build green (270 tests). Verified live end-to-end — the ruse plays out (present → hunt → confirm), with the correct statement and altered fact kept secret; the one wording fix the live run forced (Otis was restating the statement the `to_user` block already shows) is applied, confirming the "render the block, Otis speaks after it" split. See `planning/otis/activities/Ruse_Issues.md`.

## Next step

**M6 Part C, Step 6 — the authored texts and the styling**: the two Otis-facing texts are user-authored after the algorithmic part stands — the `ruse_generator` tool description and the `ruse_instructions` (both live as placeholders in `src/otis/ruse_generator_tool.ts` now); the authored stub `otis/activities/find_the_error.activity.md` awaits rename and content. Plus the statement-block styling for the to_user rendering in `conversation_page.ts` (which renders each `render_entries_to_user` block as markdown before Otis's reply). Then Step 7 (test reconciliation). The one document for all of it: `planning/otis/activities/ruse_generator_implementation_plan.md`; ordering: `roadmap_and_milestones.md`.

## Pointers

- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- Thinking visuals design (worlds, the shelf, custom styles, earned topics) — `planning/experience/thinking_visuals.md`
- Cloud worlds consolidation (the working doc for the visual-worlds build) — `planning/experience/cloud_worlds_consolidation.md`
- Custom styles (the build plan and progress for the custom-styles step) — `planning/experience/custom_styles_plan.md`
- Visuals nomenclature (the driver/author vocabulary) — `planning/experience/visuals_nomenclature.md`
- Prompt composition (the assembler, the prose layers, the tool bundles, the side-calls) — `planning/otis/prompt_composition.md`
- Realms (the `read_realm` seam and the roster) — `planning/otis/realms/realms.md`
- Model providers (the Anthropic seam, the models, server-side online tools) — `planning/platform/model_providers.md`
- Notebook (subject pages) + person information — `planning/otis/notebook.md`
- Soundscapes (M5) — `planning/soundscapes/Soundscapes.md`
- Deferred M3 polish — `planning/misc/M3_TBD.md`
- The map of the idea — `planning/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
