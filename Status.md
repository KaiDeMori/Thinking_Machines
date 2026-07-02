# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

**Through M4's realm seam**, verified against code (`tsc` / suite / build green): the whole journey runs end-to-end (onboarding → meet-Otis → Home → Topic → deferred-reveal) with the live notebook, full conversation persistence, and Otis able to pull a realm mid-conversation. Dev runs on Haiku; shipped target is Opus for Otis, Haiku for auxiliary calls.

The realm seam landed with one refinement over the plan: the realm listing folded **into the `read_realm` tool** (stance + registry-derived listing + `strict` enum), so **the assembler and system prompt are untouched** — realms are a pure tools concern. The registry is built from **YAML frontmatter** in each `otis/realms/*.md`. A new generic **tool-bundle** seam (`compose_tool_bundles`) lets the topic-conversation turn and onboarding each declare their own tool sets independently, so neither can break the other; `end_meeting` is now onboarding-only. Both turns carry realms.

## Next step

**The first/second-person sweep (brief)** — verify the *whole assembled prompt* holds the single frame (I = Otis, you = the person): the user-context heading, `notebook_stance.md`, the realm bodies, and the meet-Otis script (`otis/onboarding/meet_otis.script.md` carries the same third-person pattern). Watch live for I/you attribution slips. Test reconciliation is already green (new tests for the realm registry + bundle composition). Then **arch-check #2** (closes the Notebook load-test).

After that, **M5 — Music & Soundscapes** (the next milestone). Persona authoring (`otis/`) and translation are continuous craft, never gates.

## Pointers

- Roadmap & milestones — `planning/roadmap_and_milestones.md`
- Prompt composition (the three patterns: realm · activity · thinking-time side-call) — `planning/prompt_composition.md`
- Notebook (page-model: person-map vs subject pages) — `planning/otis_notebook.md`
- Soundscapes & the music topic — `planning/soundscapes.md`, `planning/music_topic.md`
- Deferred M3 polish — `planning/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- Project history (archival) — `project_history.md`
- HandOver protocol — `HandOver_protocol.md`
