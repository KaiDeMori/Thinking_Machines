# Planning — map of the idea

This folder is the **source of truth** for the thinking behind *Thinking Machines* (the "Otis" app). It is a set of small, cross-referencing documents — a cascade. Start here, follow the links.

This file **must not be edited** without explicit user approval.

`../archive/The idea.md` is the original free-form brain-dump and stays as the historical seed. Only for archival purposes, not updated.

**Resuming work?** Read `../Status.md` (repo root) for the current state and next step; the HandOver Protocol is in `../HandOver_protocol.md`.

## The map

### The why & the persona reasoning

- [philosophy.md](philosophy.md) — the why behind every other decision; read first.
- [what_is_Otis.md](what_is_Otis.md) — the reasoning behind the persona prose (the prose itself lives in `../otis/`).
- [foundations/](foundations/README.md) — the evidence base the persona design rests on.

### The experience

- [interaction_loop.md](interaction_loop.md) — how a session flows: the four questions, human-initiates, find-the-error.
- [thinking_time.md](thinking_time.md) — the deferred reveal and the thinking visuals.
- [new_user_onboarding.md](new_user_onboarding.md) — the per-user onboarding beats, incl. meet-Otis.
- [application_flow.md](application_flow.md) — the end-to-end journey; owns the flow diagrams.
- [application_pages_and_navigation.md](application_pages_and_navigation.md) — the top-level screens; the per-install/per-user split.
- [soundscapes.md](soundscapes.md) — soundscapes: suggested, never played; the thinking-time side-call.
- [music_topic.md](music_topic.md) — the fifth topic button; the write side of the soundscape loop.

### The machinery

- [prompt_composition.md](prompt_composition.md) — how Otis is assembled: layers, realms, tools, side-calls.
- [notebook.md](notebook.md) — the notebook (subject pages, the five tools) and the separate person information (its own store + `person_information_write`).
- [data_and_storage.md](data_and_storage.md) — what is stored, and where it lives.
- [model_providers.md](model_providers.md) — the Anthropic seam and the model choices.
- [technology.md](technology.md) — build stack and the static-client constraint.
- [internationalisation.md](internationalisation.md) — translating the interface, not the conversation.
- [documents.md](documents.md) — bring-your-own-docs intake (Files API, `web_fetch`).
- [testing_strategy.md](testing_strategy.md) — what Vitest covers, and what is deliberately untestable.

### The plan & the parking lots

- [roadmap_and_milestones.md](roadmap_and_milestones.md) — milestones, arch-checks, done-so-far.
- [M3_TBD.md](M3_TBD.md) — deferred M3 polish; a backlog, not a milestone.
- [future_ideas.md](future_ideas.md) — parked, not for V1.
- [soundscape_ideas.md](soundscape_ideas.md) — the collecting ground for the M5 curated seed list (see soundscapes.md).

## How to read this folder

- Each doc covers one aspect and links to its neighbours.
- Every claim carries a status so we know how firm it is:
  - **[decided]** — agreed, build on it.
  - **[leaning]** — current preference, not locked.
  - **[open]** — genuinely undecided, needs discussion or experimentation.
- The philosophy and spine are settled; the persona is the open frontier (see `../Status.md` for current stage).

## Conventions

- Naming follows the project standard: `loose_snake_case` for files/variables/most things, `Loose_snake_head_case` for classes; keep standard abbreviations (DB, SQL, JSON, UI, API) normally cased; prefer full English words. (`AGENTS.md` and `MEMORY.md` are convention filenames, exempt like `README`.)
- **Explicit over brief:** prefer the longer, semantically stronger name; single-word names are almost always too weak; a good name usually has 3+ words (strong preference, not a hard rule — especially for code). Full detail in [technology.md](technology.md).
- **No line numbers in any plan.** Refer to sections, functions, or concepts by name — line numbers rot.
