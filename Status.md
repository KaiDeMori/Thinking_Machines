# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M4 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Realms are a pure tools concern (the `read_realm` tool carries stance, listing, and `strict` enum; the assembler and system prompt never touch them), built from YAML frontmatter across a base registry and a `dynamic/` registry for gated realms, composed per-intent through `compose_tool_bundles`. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku for auxiliary calls.

The visual-worlds system is built: three cloud worlds (`clouds_in_the_sky`, `fractal_clouds` on SVG, `fractal_clouds_WebGL` on the GPU) share a meadow, a capped frame loop, and a Web-Worker-owned flora canvas; each encapsulates its scene in a shadow root carrying the CSS domain sheets, so app and dev gallery share one rendering. The shelf mixes shipped styles with per-user custom styles (IndexedDB-backed, with captured emblems). Per-world watch time accumulates on the user record and, once a threshold is crossed, surfaces an earned topic (`clouds_in_the_sky`) that composes the gated clouds realm into the conversation turn.

Online tools are built: Otis reaches the web on the main turn through the online realm, the one realm that carries tools rather than pure prose. `build_online_coupled_bundle` (`src/otis/realm_tools.ts`) composes the realm entry and the native `web_search`/`web_fetch` specs as one unit — never one without the other — gated by `enable_online_mode` (`src/anthropic/anthropic_models.ts`, default on, not user-exposed). Online turns run on `Online_model_id` (Sonnet/Opus), enforced at compile time. Design: `platform/model_providers.md`, `otis/realms/realms.md`.

`tsc` / suite / build green throughout.

The **first/second-person sweep** is done: a per-file check across every assembled-prompt layer (character, intents, notebook_stance, the realm bodies, the meet-Otis script, and the rendered user-context headings) confirmed each holds the single I=Otis / you=person frame — no piece reintroduces a second-person-Otis frame.

**M5 — Soundscapes** is under way. The build cluster M5.6–M5.9 is now built and green too (40 files / 239 tests): the fifth static intent (`soundscape`, button "How about music?", `src/otis/otis_prose_layers.ts`), the curated `soundscape` realm (registered in the base registry, stub body — `otis/realms/soundscape.realm.md`), the read-side side-call (`request_soundscape` on `Thinking_visual_context` in `thinking_visual_content.ts`, composing labelled realm-body/listener-taste/conversation-excerpt sections over Haiku via `request_side_call`, falling back statically when the context is empty or the call fails), and the soundscape thinking-time visual (`create_soundscape`, its CSS, and the catalog entry — shelf and dev-gallery wiring needed no changes, both already generic over the catalog) are all in place on stub content. Detail: the build plan's *Build* chapter.

## Next step

M5.10 closes the milestone: a final tests-and-close pass per its checklist in `soundscapes/build_plan.md` (most assertions already updated alongside the M5.6–M5.9 build itself). Then the authoring phase fills the three stubs — `otis/intents/soundscape.intent.md`, `otis/realms/soundscape.realm.md`, `src/thinking_visuals/prompts/soundscape.md` — with real prose, touching no code. Detail and ordering: `soundscapes/build_plan.md` (design: `soundscapes/write_side.md`, `soundscapes/read_side.md`).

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
- Soundscapes (M5) — `planning/soundscapes/build_plan.md`
- Deferred M3 polish — `planning/misc/M3_TBD.md`
- The map of the idea — `planning/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
