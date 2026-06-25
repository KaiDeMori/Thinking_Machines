# Planning — map of the idea

This folder is the **source of truth** for the thinking behind *Thinking Machines* (the "Otis" app). It is a set of small, cross-referencing documents — a cascade. Start here, follow the links.

This file **must not be edited** without explicit user approval.

`../archive/The idea.md` is the original free-form brain-dump and stays as the historical seed. Only for archival purposes, not updated.

**Resuming work?** Read `../Status.md` (repo root) for the current state and next step; the HandOver Protocol is in `../HandOver_protocol.md`.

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
