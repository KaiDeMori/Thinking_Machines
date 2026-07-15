# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

**Through M4 — the notebook mechanism and the realm seam**, verified against code (`tsc` / suite / build green): the whole journey runs end-to-end (onboarding → meet-Otis → Home → Topic → deferred-reveal) with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku still for auxiliary calls.

The realm seam landed with one refinement over the plan: the realm listing folded **into the `read_realm` tool** (stance + registry-derived listing + `strict` enum), so **the assembler and system prompt are untouched** — realms are a pure tools concern. The registry is built from **YAML frontmatter** in each `otis/realms/*.md`. A generic **tool-bundle** seam (`compose_tool_bundles`) lets the topic-conversation turn and onboarding each declare their own tool sets independently, so neither can break the other; `end_meeting` is now onboarding-only. Both turns carry realms.

**The first visual-worlds slice landed** (taken up ahead of the M4-closing checks): the lab experiments are consolidated into the shipped worlds — `clouds_in_the_sky` (four modes with locked flora pairings), `fractal_clouds` (whole-sky counter-drift turbulence on an SVG stage, lab-exact operating point), and `fractal_clouds_WebGL` (the GPU sibling drawing the same clouds and shared population engine on a baked noise texture, the SVG world's hardcoded values exposed as tunable fields) — all live in the catalog, grounded by the shared meadow, stepped by one capped frame loop, and **verified at 60 fps on real hardware** (earlier low readings were a GPU-less-VM artifact; the investigation still fixed real defects, all recorded). **Meadow painting lives in a Web Worker** owning the flora canvas via `transferControlToOffscreen` — 0.15 s growth cadence; painting cannot block the world by construction. **The shelf is built** (image-plus-caption buttons, clustered by world, placeholder images until per-style captures). **The panels are built**: Meadow/Clouds rosters, expert flag, Play/Pause (pause is a zero step — nothing resets on resume), and the `Respawn clouds` action in both worlds. Each world carries the in-scene 🥵 **performance hint** (top-right badge, mouseover text, fps/step detection with hysteresis). The dev gallery models **worlds → settings → scene**: worlds are categories, their settings buttons (the shipped styles) start scenes, tuning persists per settings button (`world/style`) across resets and reloads, Reset keeps open panels, and Copy JSON exports the full predefined-settings registry; fps/step readouts and the bare probe page (`src/dev/fractal_clouds_probe.html`) remain for measurements. Every decision and the build state live in `planning/experience/cloud_worlds_consolidation.md`. Still open from before: the **first/second-person sweep** and the **M4→M5 architecture-check** that close M4 — deferred, not dropped.

**The CSS domains are untangled** (the panels rendered broken in-app because app-level CSS leaked into the worlds — gallery and app now share one rendering by construction): each cloud world encapsulates its whole scene in an open **shadow root** carrying the five domain sheets (`?inline` exports injected as `<style>`, inherited-property pins on `:host` — themes are app-only and never reach a world); `app.css` holds only the shell and the element design system, its page blocks moved to feature sheets imported by their owners; `thinking_visuals.css` split into overlay/typography/away sheets. Contract: `planning/platform/technology.md` (CSS domains); decisions: the consolidation doc (CSS — the shadow boundary). Built; suite and build are green.

**The custom-styles loop is built end to end and verified in the gallery and in-app** (build plan and detail: `planning/experience/custom_styles_plan.md`). The foundation: the per-user store and in-memory cache (IndexedDB v2, image Blob embedded), the flora primitives extracted into `meadow_flora.ts`, and the per-world emblem capture (128×128 thumbnails driven by an intermediate params layer, run through the worlds' own SVG filters). Then the loop: the world-hosted dialog (create/rename/delete, styled by the world's shadow root, emblem painted on a document-level scratch canvas), the controller with the live `Style_context` binding and the New/Update actions on both cloud worlds (New adopts the saved id, Delete releases it), and the two-band shelf (shipped styles fixed per-world on top, the user's saved styles intermixed below, cache loaded at boot / onboarding / user-switch). The last thread — real per-style shelf emblems for every shipped style, replacing the shared `Mode_placeholder` — is also done and confirmed in-app; `Mode_placeholder` remains only for the styleless worlds (`animated_typography`, `away`). `tsc` / suite / build green throughout. **This closes visual-worlds slice 1.**

**Visual-worlds slice 2 is planned** — watch time → earned topic-button → world realms, folded into one build plan with its decisions settled: the recording seam (a `world_id` on `Thinking_visual`, an `on_visual_watched` overlay callback wired only by the conversation page), per-world watch-time totals on the user record (no log, no store), the `dynamic_topics` registry that surfaces the earned cloud button, and the world realms (their own glob, a union bundle branched by intent). Plan: `planning/experience/Slice_2_plan.md`.

## Next step

**Build Slice 2 — the preparation pass** (the simple, no-visible-change adjustments in `planning/experience/Slice_2_plan.md`): the `world_id` field on `Thinking_visual`, the overlay's `on_visual_watched` callback, and the per-world watch-time totals on the user record. **M5 — Music & Soundscapes** stays reordered behind the whole slice. Still open from M4: the first/second-person sweep and the M4→M5 architecture-check.

## Pointers

- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- Thinking visuals design (worlds, the shelf, custom styles, earned topics) — `planning/experience/thinking_visuals.md`
- Cloud worlds consolidation (the working doc for the visual-worlds build) — `planning/experience/cloud_worlds_consolidation.md`
- Custom styles (the build plan and progress for the custom-styles step) — `planning/experience/custom_styles_plan.md`
- Visual worlds, slice 2 (the build plan) — `planning/experience/Slice_2_plan.md`
- Visuals nomenclature (the driver/author vocabulary) — `planning/experience/visuals_nomenclature.md`
- Prompt composition (the assembler, the prose layers, the tool bundles, the side-calls) — `planning/otis/prompt_composition.md`
- Realms (the `read_realm` seam and the roster) — `planning/otis/realms/realms.md`
- Notebook (subject pages) + person information — `planning/otis/notebook.md`
- Music & Soundscapes (M5) — `planning/music/music_topic.md`, `planning/music/soundscapes.md`
- Deferred M3 polish — `planning/misc/M3_TBD.md`
- The map of the idea — `planning/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
