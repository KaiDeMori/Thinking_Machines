# Testing strategy

Everything testable with a single correct answer lives in Vitest — fast, offline, no API key, repeatable. Natural fit with Vite + TypeScript. Roadmap context: [roadmap_and_milestones.md](roadmap_and_milestones.md). Stack: [technology.md](technology.md).

Test files live in `tests/`, mirroring the `src/` folder structure (e.g. `tests/soki/` mirrors `src/soki/`). They import source modules via the `@src` alias (e.g. `@src/soki/soki_prompt_assembler`).

- **Prompt assembler** — the most central testable unit. Given the active layers + dynamic user_context, assert the assembled system/messages + tools (snapshot-friendly). See [prompt_composition.md](prompt_composition.md).
- **Storage** — IndexedDB round-trips, the localStorage ↔ IndexedDB boundary, and **export → import identity** for backup/restore (export then re-import yields the same data). See [data_and_storage.md](data_and_storage.md).
- **Structured outputs** — validate sample model JSON against the character_sheet schema (and any other strict schemas). See [model_providers.md](model_providers.md).
- **Language strings** — every key present in every language, each with its context note. See [technology.md](technology.md).

Whether Soki *behaves* is the #1 product risk but it cannot be unit-tested — it is settled by **authoring the persona and reading real transcripts** (M2, see [roadmap_and_milestones.md](roadmap_and_milestones.md)).

## Why this fits the philosophy

We do **not** build guardrails against the user — trust is foundational (see [philosophy.md](philosophy.md)). Tests point the other way: they are how *we* earn confidence that the code does what we think it does.
