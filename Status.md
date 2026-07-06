# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

**Through M4 — the notebook mechanism and the realm seam**, verified against code (`tsc` / suite / build green): the whole journey runs end-to-end (onboarding → meet-Otis → Home → Topic → deferred-reveal) with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku still for auxiliary calls.

The realm seam landed with one refinement over the plan: the realm listing folded **into the `read_realm` tool** (stance + registry-derived listing + `strict` enum), so **the assembler and system prompt are untouched** — realms are a pure tools concern. The registry is built from **YAML frontmatter** in each `otis/realms/*.md`. A generic **tool-bundle** seam (`compose_tool_bundles`) lets the topic-conversation turn and onboarding each declare their own tool sets independently, so neither can break the other; `end_meeting` is now onboarding-only. Both turns carry realms.

**The first visual-worlds slice is well underway** (taken up ahead of the M4-closing checks): the lab experiments are consolidated into the shipped worlds — `clouds_in_the_sky` (four modes with locked flora pairings) and `fractal_clouds` (whole-sky counter-drift turbulence) — both live in the catalog and verified by eye, grounded by the shared meadow, stepped by one capped frame loop, and testable via the dev gallery (`src/dev/thinking_visuals_gallery.html`, with time-scale and motion-timing controls). **The shelf is built**: the waiting screen's style selection (image-plus-caption buttons, clustered by world, five shipped styles plus the two style-less worlds), with the PNG→AVIF pipeline generalized to asset trees; every button shows a shared placeholder image until the in-world controls allow clean per-style captures. Every decision and the build state live in `planning/experience/cloud_worlds_consolidation.md`. Still open from before: the **first/second-person sweep** and the **M4→M5 architecture-check** that close M4 — deferred when the visuals work started, not dropped. `fractal_clouds` look fine-tuning is deliberately deferred to the panel work.

## Next step

**The panels** — the in-visual tuning UI, per the pivoted design: the Meadow panel (top-left, `M`), the Clouds panel (bottom-right, `C`), the actions panel (top edge, centered: Play/Pause, New, Update), and one persisted expert flag (`E`) switching the settings panels between friendly and expert modes. This completes the first visual-worlds slice; with the controls in place, capture the real per-style button images and replace the shelf's placeholder. Design: `planning/experience/thinking_visuals.md` (In-visual tuning) with the pause/growth decisions in `planning/experience/cloud_worlds_consolidation.md`. After that: watch time / earned topic-buttons / world realms as the second slice. **M5 — Music & Soundscapes** stays reordered behind both.

## Pointers

- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- Thinking visuals design (worlds, the shelf, custom styles, earned topics) — `planning/experience/thinking_visuals.md`
- Cloud worlds consolidation (the working doc for the visual-worlds build) — `planning/experience/cloud_worlds_consolidation.md`
- Prompt composition (the assembler, the prose layers, the tool bundles, the side-calls) — `planning/otis/prompt_composition.md`
- Realms (the `read_realm` seam and the roster) — `planning/otis/realms/realms.md`
- Notebook (subject pages) + person information — `planning/otis/notebook.md`
- Music & Soundscapes (M5) — `planning/music/music_topic.md`, `planning/music/soundscapes.md`
- Deferred M3 polish — `planning/misc/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
