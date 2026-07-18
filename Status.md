# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M5 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, and the soundscape topic plus its listening-suggestion visual. The soundscape content is now fully authored and wired: the realm (stance) at `otis/realms/soundscape.realm.md`, the per-source repertoire in `otis/soundscapes/repertoire/`, assembled at build by `src/otis/soundscape_repertoire.ts` and attached to the Haiku side-call with its updated prompt. The built milestones and their design pointers are the roadmap's `## Done`.

**M6 — the ruse_generator** is under way. The opening architecture check is done (no drift). Part A (preparation) is now done too: Step 1 extracted turn orchestration into `src/otis/topic_turn.ts` (out of the page-layer `prompt_box.ts`), dropped the always-`null` `active_activity` slot, and dissolved `run_otis_turn`'s `extra_tool_bundles` into caller-composed `tool_bundles` via the new `otis_tool_bundles(user_id)` helper. Step 2 built the tool-entry persistence substrate: `Tool_result_payload`/`Otis_reply_outcome` carry entries out of `drive_tool_loop` in call order, `Stored_turn.tool_entries?` persists them, a standalone renderer registry (`src/otis/tool_entry_registry.ts`, empty until Part C registers `ruse_generator`) projects them to both to_otis (replay) and to_user (visible chat), and `build_conversation`/`conversation_page.ts` wire both in — proven end-to-end by a test-only tool in `tests/otis/topic_turn.test.ts`. Everything is provably inert in production (no shipped tool attaches an entry yet). `tsc` / suite / build green (248 tests).

## Next step

**M6 Part B — the spike** (citations × structured outputs against the live API), recorded in `anthropic_experiments/` per milestone discipline: does combining `web_search`/`web_fetch` with `output_config.format` 400, and does the structured-output schema constraint set still hold on the flow's models. It decides the flow's call count before Part C (the `call_model` seam and the `ruse_generator` flow itself) can be designed. The one document for all of it: `planning/otis/activities/ruse_generator_implementation_plan.md`; ordering: `roadmap_and_milestones.md`.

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
