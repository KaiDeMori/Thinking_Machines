# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

**Through M4 — the notebook mechanism and the realm seam**, verified against code (`tsc` / suite / build green): the whole journey runs end-to-end (onboarding → meet-Otis → Home → Topic → deferred-reveal) with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Dev runs Otis on Sonnet and auxiliary calls on Haiku; the shipped target is Opus for Otis, Haiku still for auxiliary calls.

The realm seam landed with one refinement over the plan: the realm listing folded **into the `read_realm` tool** (stance + registry-derived listing + `strict` enum), so **the assembler and system prompt are untouched** — realms are a pure tools concern. The registry is built from **YAML frontmatter** in each `otis/realms/*.md`. A generic **tool-bundle** seam (`compose_tool_bundles`) lets the topic-conversation turn and onboarding each declare their own tool sets independently, so neither can break the other; `end_meeting` is now onboarding-only. Both turns carry realms.

## Next step

**The first/second-person sweep (brief)** — verify the *whole assembled prompt* holds the single frame (I = Otis, you = the person): the user-context heading, `notebook_stance.md`, the realm bodies, and the meet-Otis script (`otis/onboarding/meet_otis.script.md`), watching live for I/you attribution slips. Test reconciliation is already green (new tests for the realm registry + bundle composition). Then the **architecture-check** at the M4→M5 boundary closes M4 and opens the milestone ahead.

After that, the two **Visual worlds** slices (worlds/shelf/custom styles/meadow, then watch time/earned topic-buttons/world realms) — design locked in `planning/experience/thinking_visuals.md`; **M5 — Music & Soundscapes** is deliberately reordered behind them. Persona authoring (`otis/`) and translation are continuous craft, never gates.

## Pointers

- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- Thinking visuals design (worlds, the shelf, custom styles, earned topics) — `planning/experience/thinking_visuals.md`
- Prompt composition (the assembler, the prose layers, the tool bundles, the side-calls) — `planning/otis/prompt_composition.md`
- Realms (the `read_realm` seam and the roster) — `planning/otis/realms/realms.md`
- Notebook (subject pages) + person information — `planning/otis/notebook.md`
- Music & Soundscapes (M5) — `planning/music/music_topic.md`, `planning/music/soundscapes.md`
- Deferred M3 polish — `planning/misc/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
