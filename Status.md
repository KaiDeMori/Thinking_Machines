# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

**Through M4 — the notebook mechanism and the realm seam**, verified against code (`tsc` / suite / build green): the whole journey runs end-to-end (onboarding → meet-Otis → Home → Topic → deferred-reveal) with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku still for auxiliary calls.

The realm seam landed with one refinement over the plan: the realm listing folded **into the `read_realm` tool** (stance + registry-derived listing + `strict` enum), so **the assembler and system prompt are untouched** — realms are a pure tools concern. The registry is built from **YAML frontmatter** in each `otis/realms/*.md`. A generic **tool-bundle** seam (`compose_tool_bundles`) lets the topic-conversation turn and onboarding each declare their own tool sets independently, so neither can break the other; `end_meeting` is now onboarding-only. Both turns carry realms.

**The first visual-worlds slice is well underway** (taken up ahead of the M4-closing checks): the lab experiments are consolidated into the shipped worlds — `clouds_in_the_sky` (four modes with locked flora pairings) and `fractal_clouds` (whole-sky counter-drift turbulence on the lab's SVG stage, lab-exact operating point) — both live in the catalog, grounded by the shared meadow, stepped by one capped frame loop, and **verified at 60 fps on real hardware** (earlier low readings were a GPU-less-VM artifact; the investigation still fixed real defects, all recorded). **The shelf is built** (image-plus-caption buttons, clustered by world, placeholder images until per-style captures). **The panels are built and eye-verified in heavy use**: Meadow/Clouds rosters, expert flag, Play/Pause, and a world-actions seam (`Respawn clouds` gives paused tuning instant feedback). The dev gallery persists tuning per world across resets and reloads and carries fps/step readouts; a bare probe page (`src/dev/fractal_clouds_probe.html`) exists for 1:1 measurements. Every decision and the build state live in `planning/experience/cloud_worlds_consolidation.md`. Still open from before: the **first/second-person sweep** and the **M4→M5 architecture-check** that close M4 — deferred, not dropped.

## Next step

**Dial in the minimal modes.** The meadow paint worker passed the eye check on real hardware (native laptop, integrated GPU) — decent fps and step deltas even at 10×. Direction decided from that data: the shipped styles get retuned to extremely minimal defaults (each flower a rarity), and turning the knobs up becomes the discovery, guarded by the in-world 🥵 performance hint (top-right badge, mouseover text, fps/step detection with hysteresis). Built and code-verified, eye check pending: the hint; pause as a zero step (nothing resets on resume); the ramp_down size-pop fix; `Respawn clouds` in both worlds' action panels; removal of clouds stranded outside the viewport; fractal ramp-up/respawn placing clouds across the sky (the lab's initial placement — no more minutes-long empty start); and the gallery restructure — worlds are categories, their settings buttons start scenes, tuning persists per settings button (`world/style`), Reset keeps open panels, Copy JSON exports the full predefined-settings registry (tuned-or-shipped — the shape a future settings file would carry, the baking path for the minimal modes). Decisions: `planning/experience/cloud_worlds_consolidation.md`. One open regression, laptop-verified: a small fps impact remains after growth has fully completed; the 🥵 sampler (the only new per-frame work in a finished scene) is now constant-time and allocation-free — if the impact persists, the next A/B gates the hint off entirely, and after that the remaining difference to the stable-60 state is the OffscreenCanvas compositing path itself. After the modes: custom styles (store, naming dialog, scene image capture) and the real per-style shelf images, completing the slice; then watch time / earned topic-buttons / world realms. **M5 — Music & Soundscapes** stays reordered behind both.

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
