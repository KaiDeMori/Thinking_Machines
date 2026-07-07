# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

**Through M4 — the notebook mechanism and the realm seam**, verified against code (`tsc` / suite / build green): the whole journey runs end-to-end (onboarding → meet-Otis → Home → Topic → deferred-reveal) with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku still for auxiliary calls.

The realm seam landed with one refinement over the plan: the realm listing folded **into the `read_realm` tool** (stance + registry-derived listing + `strict` enum), so **the assembler and system prompt are untouched** — realms are a pure tools concern. The registry is built from **YAML frontmatter** in each `otis/realms/*.md`. A generic **tool-bundle** seam (`compose_tool_bundles`) lets the topic-conversation turn and onboarding each declare their own tool sets independently, so neither can break the other; `end_meeting` is now onboarding-only. Both turns carry realms.

**The first visual-worlds slice is well underway** (taken up ahead of the M4-closing checks): the lab experiments are consolidated into the shipped worlds — `clouds_in_the_sky` (four modes with locked flora pairings) and `fractal_clouds` (whole-sky counter-drift turbulence on the lab's SVG stage, lab-exact operating point) — both live in the catalog, grounded by the shared meadow, stepped by one capped frame loop, and **verified at 60 fps on real hardware** (earlier low readings were a GPU-less-VM artifact; the investigation still fixed real defects, all recorded). **Meadow painting lives in a Web Worker** owning the flora canvas via `transferControlToOffscreen` — 0.15 s growth cadence; painting cannot block the world by construction. **The shelf is built** (image-plus-caption buttons, clustered by world, placeholder images until per-style captures). **The panels are built**: Meadow/Clouds rosters, expert flag, Play/Pause (pause is a zero step — nothing resets on resume), and the `Respawn clouds` action in both worlds. Each world carries the in-scene 🥵 **performance hint** (top-right badge, mouseover text, fps/step detection with hysteresis). The dev gallery models **worlds → settings → scene**: worlds are categories, their settings buttons (the shipped styles) start scenes, tuning persists per settings button (`world/style`) across resets and reloads, Reset keeps open panels, and Copy JSON exports the full predefined-settings registry; fps/step readouts and the bare probe page (`src/dev/fractal_clouds_probe.html`) remain for measurements. Every decision and the build state live in `planning/experience/cloud_worlds_consolidation.md`. Still open from before: the **first/second-person sweep** and the **M4→M5 architecture-check** that close M4 — deferred, not dropped.

**The CSS domains are untangled** (the panels rendered broken in-app because app-level CSS leaked into the worlds — gallery and app now share one rendering by construction): each cloud world encapsulates its whole scene in an open **shadow root** carrying the five domain sheets (`?inline` exports injected as `<style>`, inherited-property pins on `:host` — themes are app-only and never reach a world); `app.css` holds only the shell and the element design system, its page blocks moved to feature sheets imported by their owners; `thinking_visuals.css` split into overlay/typography/away sheets. Contract: `planning/platform/technology.md` (CSS domains); decisions: the consolidation doc (CSS — the shadow boundary). Built; suite and build are green.

**The custom-styles foundation is built and gallery-verified** (build plan and detail: `planning/experience/custom_styles_plan.md`): the per-user style store and its in-memory cache (IndexedDB v2, one `custom_styles` record per style with the image Blob embedded), the flora primitives extracted into `meadow_flora.ts` (the meadow paints identically), and **thumbnail capture** — per-world emblem painters that draw a style's cloud over a shared sky-and-meadow strip and run it through the worlds' own SVG filters on the canvas (`context.filter = url(#id)`). An intermediate params layer (`thumbnail_params.ts`) maps the panel Settings into thumbnail scale — counts compressed, sizes and opacity honoured, churn shown as a frozen deformation, the cloud filters scaled by cloud size — so the 128×128 emblem tracks the style; the scaling constants live in one tunable block. `tsc` / suite / build green.

## Next step

**Custom styles — the remaining steps** (the foundation is done, above): the naming/edit/delete dialog, the controller and world wiring (`Style_context`, New/Update on the actions panel), and the shelf picking up user styles end to end, then the real per-style shelf images — completing the visual-worlds slice. Sequencing and detail: `planning/experience/custom_styles_plan.md`. Then watch time / earned topic-buttons / world realms. **M5 — Music & Soundscapes** stays reordered behind both. The after-growth fps regression is tracked as `[OPEN]` in the roadmap. Side-quest SQ08 is built and gallery-verified: the driver/author split for the visual worlds — vocabulary in `planning/experience/visuals_nomenclature.md`, decisions and build state in the consolidation doc (The driver/author split).

## Pointers

- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- Thinking visuals design (worlds, the shelf, custom styles, earned topics) — `planning/experience/thinking_visuals.md`
- Cloud worlds consolidation (the working doc for the visual-worlds build) — `planning/experience/cloud_worlds_consolidation.md`
- Custom styles (the build plan and progress for the custom-styles step) — `planning/experience/custom_styles_plan.md`
- Visuals nomenclature (the driver/author vocabulary) — `planning/experience/visuals_nomenclature.md`
- Prompt composition (the assembler, the prose layers, the tool bundles, the side-calls) — `planning/otis/prompt_composition.md`
- Realms (the `read_realm` seam and the roster) — `planning/otis/realms/realms.md`
- Notebook (subject pages) + person information — `planning/otis/notebook.md`
- Music & Soundscapes (M5) — `planning/music/music_topic.md`, `planning/music/soundscapes.md`
- Deferred M3 polish — `planning/misc/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
