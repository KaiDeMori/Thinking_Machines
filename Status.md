# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M5 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, and the soundscape topic plus its listening-suggestion visual. The soundscape content is now fully authored and wired: the realm (stance) at `otis/realms/soundscape.realm.md`, the per-source repertoire in `otis/soundscapes/repertoire/`, assembled at build by `src/otis/soundscape_repertoire.ts` and attached to the Haiku side-call with its updated prompt. `tsc` / suite / build green (243 tests). The built milestones and their design pointers are the roadmap's `## Done`.

## Next step

**M6 — the ruse_generator** is under way. The opening architecture check is done (no drift; its determinations and the one decided fork — extract turn orchestration first — are folded into the plan). Next, in order: the preparation steps (extract `topic_turn.ts`, then the tool-entry persistence substrate), the spike (citations × structured outputs), then the flow itself. The one document for all of it: `planning/otis/activities/ruse_generator_implementation_plan.md`; ordering: `roadmap_and_milestones.md`.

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
