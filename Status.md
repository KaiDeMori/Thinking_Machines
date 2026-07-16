# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M4 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Realms are a pure tools concern (the `read_realm` tool carries stance, listing, and `strict` enum; the assembler and system prompt never touch them), built from YAML frontmatter across a base registry and a `dynamic/` registry for gated realms, composed per-intent through `compose_tool_bundles`. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku for auxiliary calls.

The visual-worlds system is built: three cloud worlds (`clouds_in_the_sky`, `fractal_clouds` on SVG, `fractal_clouds_WebGL` on the GPU) share a meadow, a capped frame loop, and a Web-Worker-owned flora canvas; each encapsulates its scene in a shadow root carrying the CSS domain sheets, so app and dev gallery share one rendering. The shelf mixes shipped styles with per-user custom styles (IndexedDB-backed, with captured emblems). Per-world watch time accumulates on the user record and, once a threshold is crossed, surfaces an earned topic (`clouds_in_the_sky`) that composes the gated clouds realm into the conversation turn.

Online tools are built: Otis reaches the web on the main turn through the online realm, the one realm that carries tools rather than pure prose. `build_online_coupled_bundle` (`src/otis/realm_tools.ts`) composes the realm entry and the native `web_search`/`web_fetch` specs as one unit — never one without the other — gated by `enable_online_mode` (`src/anthropic/anthropic_models.ts`, default on, not user-exposed). Online turns run on `Online_model_id` (Sonnet/Opus), enforced at compile time. Design: `platform/model_providers.md`, `otis/realms/realms.md`.

`tsc` / suite / build green throughout.

The **first/second-person sweep** is done: a per-file check across every assembled-prompt layer (character, intents, notebook_stance, the realm bodies, the meet-Otis script, and the rendered user-context headings) confirmed each holds the single I=Otis / you=person frame — no piece reintroduces a second-person-Otis frame.

## Next step

The online-tools feature (`Online_tools_implementation_plan.md`, repo root) is done end to end, Steps 1–6 — the feasibility spike, the typed model catalog, the `run_otis_turn` seam, the thin `request_side_call` method, the native-tool channel plus `pause_turn` resume, and the online realm's tool coupling gated by `enable_online_mode`. `tsc` / suite green (39 files, 232 tests).

**M5 — Soundscapes** is next, in three pieces: the "How about music?" topic (the write side — a new static intent, id `soundscape`, that learns the listener and writes a Listening notebook page through the existing notebook tools); an always-available **soundscape realm** (`otis/realms/soundscape.realm.md`, pure prose) holding the curated repertoire and how-tos, pulled by main-Otis through `read_realm`; and the soundscape thinking-time side-call (the read side — a parallel, read-only, conversation-aware Haiku call, best-effort, no online tools) that attaches the same realm body plus the notebook as context. The realm is the single curated source, reached two ways (`read_realm` on the main turn; body attached to the side-call). `request_side_call` is already in place to build the read side on. Design: `soundscapes/write_side.md`, `soundscapes/read_side.md`, `otis/realms/realms.md`; ordering rationale: `roadmap_and_milestones.md`.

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
