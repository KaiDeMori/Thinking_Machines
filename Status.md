# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M4 — onboarding → meet-Otis → Home → Topic → deferred-reveal — with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Realms are a pure tools concern (the `read_realm` tool carries stance, listing, and `strict` enum; the assembler and system prompt never touch them), built from YAML frontmatter across a base registry and a `dynamic/` registry for gated realms, composed per-intent through `compose_tool_bundles`. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku for auxiliary calls.

The visual-worlds system is built: three cloud worlds (`clouds_in_the_sky`, `fractal_clouds` on SVG, `fractal_clouds_WebGL` on the GPU) share a meadow, a capped frame loop, and a Web-Worker-owned flora canvas; each encapsulates its scene in a shadow root carrying the CSS domain sheets, so app and dev gallery share one rendering. The shelf mixes shipped styles with per-user custom styles (IndexedDB-backed, with captured emblems). Per-world watch time accumulates on the user record and, once a threshold is crossed, surfaces an earned topic (`clouds_in_the_sky`) that composes the gated clouds realm into the conversation turn.

`tsc` / suite / build green throughout.

The **first/second-person sweep** is done: a per-file check across every assembled-prompt layer (character, intents, notebook_stance, the realm bodies, the meet-Otis script, and the rendered user-context headings) confirmed each holds the single I=Otis / you=person frame — no piece reintroduces a second-person-Otis frame.

## Next step

The **online-tools feature** — server-side `web_search` / `web_fetch` for the main Otis turn — is the next build, pulled ahead of and decoupled from M5 (music dropped online tools). The M4→M5 architecture-check is done; its decisions live in `Architecture_Check_important_decisions.md` and `Architecture_Check_results.md` (repo root) and are folded into the cascade (`platform/model_providers.md` — Server-side online tools; `otis/realms/realms.md` — the online realm; `otis/prompt_composition.md` — side-calls).

Immediate next concrete step: a throwaway feasibility spike in `anthropic_experiments/` — server tools through the hand-rolled tool loop, the `pause_turn` resume, citation rendering — before touching app code. Then the two seams the check called for (the shared `run_otis_turn` and the one thin, options-steered side-call method), the coupled online realm, and the typed model catalog (`Online_model_id` / `Auxiliary_model_id`). Consent is soft-prose; the whole capability sits behind the `enable_online_mode` config flag (default on).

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
