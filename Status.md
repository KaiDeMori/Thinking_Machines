# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M4 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Realms are a pure tools concern (the `read_realm` tool carries stance, listing, and `strict` enum; the assembler and system prompt never touch them), built from YAML frontmatter across a base registry and a `dynamic/` registry for gated realms, composed per-intent through `compose_tool_bundles`. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku for auxiliary calls.

The visual-worlds system is built: three cloud worlds (`clouds_in_the_sky`, `fractal_clouds` on SVG, `fractal_clouds_WebGL` on the GPU) share a meadow, a capped frame loop, and a Web-Worker-owned flora canvas; each encapsulates its scene in a shadow root carrying the CSS domain sheets, so app and dev gallery share one rendering. The shelf mixes shipped styles with per-user custom styles (IndexedDB-backed, with captured emblems). Per-world watch time accumulates on the user record and, once a threshold is crossed, surfaces an earned topic (`clouds_in_the_sky`) that composes the gated clouds realm into the conversation turn.

`tsc` / suite / build green throughout.

The **first/second-person sweep** is done: a per-file check across every assembled-prompt layer (character, intents, notebook_stance, the realm bodies, the meet-Otis script, and the rendered user-context headings) confirmed each holds the single I=Otis / you=person frame — no piece reintroduces a second-person-Otis frame.

## Next step

The **online-tools feature** — server-side `web_search` / `web_fetch` for the main Otis turn — is the next build, ahead of and decoupled from M5 (music takes no online tools). Steps 1–5 of `Online_tools_implementation_plan.md` (repo root) are **done**:

1. Feasibility spike (`anthropic_experiments/online_tools/`) — server tools round-trip through a `drive_tool_loop`-shaped loop within one API round-trip; findings folded into `planning/platform/model_providers.md` (§ Server-side online tools).
2. Typed model catalog — `src/anthropic/anthropic_models.ts` exports `Online_model_id` (Sonnet/Opus), `Auxiliary_model_id` (Haiku), `Model_id` (either); `otis_model`/`auxiliary_model` typed accordingly.
3. The `run_otis_turn` seam (`src/otis/run_otis_turn.ts`) — the shared turn engine both `prompt_box.execute_pending_turn` and `meet_otis_step.run_pending_turn` call now, folding in the common notebook/person-information bundles and driving the tool loop via an injected `run_tool_turn` (defaults to the real `run_otis_tool_turn`) for unit-testability.
4. The thin side-call method — `request_side_call` (`src/anthropic/side_call.ts`, replacing `quick_haiku_call.ts`), options-steered with a discriminated union on `online` (`online: true` requires `Online_model_id` and attaches the native `web_search_20260209`/`web_fetch_20260209` specs). The salient-words call is migrated onto it.
5. Native-tool channel and `pause_turn` — `Tool_bundle.dispatch` is now optional (`src/otis/tool_composition.ts`), so a dispatch-less bundle of native tools merges into `compose_tool_bundles`' output alongside the custom bundles without needing a handler; `drive_tool_loop` (`anthropic_client_seam.ts`) resumes on `stop_reason: "pause_turn"` by re-appending the assistant content and re-calling with no new user message, bounded by the same round cap as ordinary tool use.

`tsc` / suite green throughout (39 files, 227 tests).

Start the next session with **Step 6 — the online realm**: author the online realm markdown (soft-prose ground rules — go online only when asked or a citation is wanted, ask first), compose it as a coupled unit with the native `web_search`/`web_fetch` specs (a dispatch-less `Tool_bundle`, per Step 5) into the main turn via `run_otis_turn`'s `extra_tool_bundles`, gated by the `enable_online_mode` config flag (default `true`, hand-edited, not user-exposed). Online turns run on an `Online_model_id`. Then reconcile the test suite to green.

Design of record is folded into the cascade: `platform/model_providers.md` (Server-side online tools), `otis/realms/realms.md` (the online realm), `otis/prompt_composition.md` (side-calls, tools per turn).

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
