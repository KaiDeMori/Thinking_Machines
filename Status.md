# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M4 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Realms are a pure tools concern (the `read_realm` tool carries stance, listing, and `strict` enum; the assembler and system prompt never touch them), built from YAML frontmatter across a base registry and a `dynamic/` registry for gated realms, composed per-intent through `compose_tool_bundles`. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku for auxiliary calls.

The visual-worlds system is built: three cloud worlds (`clouds_in_the_sky`, `fractal_clouds` on SVG, `fractal_clouds_WebGL` on the GPU) share a meadow, a capped frame loop, and a Web-Worker-owned flora canvas; each encapsulates its scene in a shadow root carrying the CSS domain sheets, so app and dev gallery share one rendering. The shelf mixes shipped styles with per-user custom styles (IndexedDB-backed, with captured emblems). Per-world watch time accumulates on the user record and, once a threshold is crossed, surfaces an earned topic (`clouds_in_the_sky`) that composes the gated clouds realm into the conversation turn.

`tsc` / suite / build green throughout.

The **first/second-person sweep** is done: a per-file check across every assembled-prompt layer (character, intents, notebook_stance, the realm bodies, the meet-Otis script, and the rendered user-context headings) confirmed each holds the single I=Otis / you=person frame — no piece reintroduces a second-person-Otis frame.

## Next step

The **online-tools feature** — server-side `web_search` / `web_fetch` for the main Otis turn — is the next build, ahead of and decoupled from M5 (music takes no online tools).

Step 1 (feasibility spike, `anthropic_experiments/online_tools/`) is **done**: server tools round-trip through a `drive_tool_loop`-shaped loop within a single API round-trip, the search-result replay is accepted cleanly, and the citation shape is known. `pause_turn` was not observed in the (light, single-search) run tested — not a blocker, but `drive_tool_loop` should still grow a defensive resume branch. Findings are folded into `planning/platform/model_providers.md` (§ Server-side online tools); full write-up in `anthropic_experiments/online_tools/README.md`.

Step 2 (typed model catalog) is **done**: `src/anthropic/anthropic_models.ts` now exports `Online_model_id` (Sonnet/Opus), `Auxiliary_model_id` (Haiku), and `Model_id` (either); `otis_model` is typed `Online_model_id`, `auxiliary_model` is typed `Auxiliary_model_id`.

Step 3 (the `run_otis_turn` seam) is **done**: `src/otis/run_otis_turn.ts` is the shared turn engine — it takes the prose layers, conversation, `user_id`, `extra_tool_bundles`, and the model options, folds in the notebook and person-information tool bundles (common to every turn), builds the user context, assembles the request, and drives the tool loop via `run_otis_tool_turn`, which is itself an injected second parameter (`run_tool_turn`, defaulting to the real one) so tests substitute a stub in place of the network call — see `tests/otis/run_otis_turn.test.ts`. `prompt_box.execute_pending_turn` and `meet_otis_step.run_pending_turn` both call it now, each keeping only its own store wiring and extras (the topic turn's realm selection and artificial delay; meet-Otis's `end_meeting` bundle).

Step 4 (the thin side-call method) is **done**: `request_quick_haiku_text` (`src/anthropic/quick_haiku_call.ts`) is replaced by `request_side_call` in the new `src/anthropic/side_call.ts`, options-steered (`instruction`, `context?`, `system?`, `max_tokens`, `tools?`) with a discriminated union on `online` — `online: true` requires an `Online_model_id` and attaches the native `web_search_20260209` / `web_fetch_20260209` tool specs (compile-checked, so Haiku-plus-online doesn't type-check); `online?: false` takes any `Model_id` and carries no tools unless the caller supplies custom ones. The pure request-composition half is split out as `build_side_call_request` (mirroring `assemble_otis_prompt`'s pure/network split) and unit-tested directly — see `tests/anthropic/side_call.test.ts`. The salient-words call (`thinking_visual_content.ts`) is migrated onto it, Haiku, offline, unchanged behaviour. `tsc` / suite green (39 files, 223 tests).

Start the next session with **Step 5 — the native-tool channel and `pause_turn`**: give the main-turn request a channel for dispatch-less native tools alongside the composed custom bundles (a `native_tools` field on the assembler input, or a dispatch-less `Tool_bundle` variant — settle during the build), and add a `pause_turn` branch to `drive_tool_loop` (resume by re-appending the assistant content and re-calling with no new user message).

The step-by-step is in `Online_tools_implementation_plan.md` (repo root). Design of record is folded into the cascade: `platform/model_providers.md` (Server-side online tools), `otis/realms/realms.md` (the online realm), `otis/prompt_composition.md` (side-calls).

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
- Music & Soundscapes (M5) — `planning/music/music_topic.md`, `planning/music/soundscapes.md`
- Deferred M3 polish — `planning/misc/M3_TBD.md`
- The map of the idea — `planning/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
