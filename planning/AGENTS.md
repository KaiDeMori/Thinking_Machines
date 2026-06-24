# Planning — map of the idea

This folder is the **source of truth** for the thinking behind *Thinking Machines* (the "Soki" app). It is a set of small, cross-referencing documents — a cascade. Start here, follow the links.

`../archive/The idea.md` is the original free-form brain-dump and stays as the historical seed. Only for archival purposes, not updated.

**Resuming work?** Read `../Status.md` (repo root) for the current state and next step; the HandOver Protocol is in `../HandOver_protocol.md`.

## How to read this folder

- Each doc covers one aspect and links to its neighbours.
- Every claim carries a status so we know how firm it is:
  - **[decided]** — agreed, build on it.
  - **[leaning]** — current preference, not locked.
  - **[open]** — genuinely undecided, needs discussion or experimentation.
- The philosophy and spine are settled; the persona is the open frontier (see `../Status.md` for current stage).

## The map

- [philosophy.md](philosophy.md) — the *why*. The anti-engagement thesis, what we deliberately refuse to build, and the values inherited from the "People of the Prompt" shorts. Read this first.
- [soki_persona.md](soki_persona.md) — who Soki is. Voice, the "spoiler-free honest co-thinker" stance, persuadability, audience-flexing register.
- [prompt_composition.md](prompt_composition.md) — how Soki is assembled per call: character + intent + user-context + optional activity, with tools alongside; file/folder layout.
- [interaction_loop.md](interaction_loop.md) — the session flow. Session start, human-initiates-the-topic, question-asking, find-the-error rounds, escape hatches.
- [new_user_onboarding.md](new_user_onboarding.md) — the per-user intro: explain the idea and create `user_situation` presets (the game mechanic).
- [application_pages_and_navigation.md](application_pages_and_navigation.md) — top-level screens (home, config, users, technical config) and the first-startup vs returning flow.
- [application_flow.md](application_flow.md) — the **end-to-end journey diagram**: app-open → setup → onboarding → home → topic start → conversation, joined at Home, with the turn-lifecycle/persistence detail.
- [thinking_time.md](thinking_time.md) — the heart of the experience. The deferred reveal ("Show me"), fuzzy timing, the ambient state-change cue, and the thinking visuals (window / screen / away).
- [soundscapes.md](soundscapes.md) — the no-sound policy and how Soki suggests external listening instead.
- [data_and_storage.md](data_and_storage.md) — the data model (character sheet, Topics, user_situation), where things live (localStorage vs IndexedDB), backup/restore, context-window strategy, users/nicknames.
- [documents.md](documents.md) — bring-your-own-docs (upload + URL) and the old PDF problem.
- [model_providers.md](model_providers.md) — **Anthropic** (Messages API): models (Opus 4.8 / Haiku 4.5), native `web_search`/`web_fetch`/citations, Files API, structured outputs, API keys & config.
- [technology.md](technology.md) — build (Vite + TypeScript), the static-client constraint, multi-language, naming conventions.
- [roadmap_and_milestones.md](roadmap_and_milestones.md) — how we build it: two foundations, de-risk-first, **walking-skeleton → flow-correction → author-the-persona** milestones (M0–M5, with the flow-correction block FC1–FC5 between M1 and M2).
- [testing_strategy.md](testing_strategy.md) — what gets Vitest tests (deterministic, offline, no API) and what gets settled by reading real transcripts (persona behavior).
- [future_ideas.md](future_ideas.md) — voice input/output, image generation, the SFX toolkit, PDF tooling.

## Conventions

- Naming follows the project standard: `loose_snake_case` for files/variables/most things, `Loose_snake_head_case` for classes; keep standard abbreviations (DB, SQL, JSON, UI, API) normally cased; prefer full English words. (`AGENTS.md` and `MEMORY.md` are convention filenames, exempt like `README`.)
- **Explicit over brief:** prefer the longer, semantically stronger name; single-word names are almost always too weak; a good name usually has 3+ words (strong preference, not a hard rule — especially for code). Full detail in [technology.md](technology.md).
- **No line numbers in any plan.** Refer to sections, functions, or concepts by name — line numbers rot.
