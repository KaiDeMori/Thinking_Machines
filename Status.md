# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

**Through M4's notebook mechanism**, verified against code (`tsc` / suite / build green): the whole journey runs end-to-end (onboarding → meet-Otis → Home → Topic → deferred-reveal) with the live notebook and full conversation persistence. Dev runs on Haiku; shipped target is Opus for Otis, Haiku for auxiliary calls.

This session was **design, not code** — every decision is now written into the docs. Nothing here restates them; the pointers below lead to each.

## Next step

**Build the realm seam** — M4's last piece: a small always-on **realm map** + the **`read_realm`** tool + composing the authored `otis/realms/*.md` (never imported today). Realms are `read_realm`-only; there is no assembler realm slot. Then the **first/second-person sweep**, **test reconciliation**, and **arch-check #2** (closes the Notebook load-test).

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
