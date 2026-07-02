# Testing strategy

Everything testable with a single correct answer lives in Vitest — fast, offline, no API key, repeatable. Natural fit with Vite + TypeScript. Roadmap context: [roadmap_and_milestones.md](roadmap_and_milestones.md). Stack: [technology.md](technology.md).

Test files live in `tests/`, mirroring the `src/` folder structure (e.g. `tests/otis/` mirrors `src/otis/`). They import source modules via the `@src` alias (e.g. `@src/otis/otis_prompt_assembler`).

**No test counts in these docs.** Don't record how many tests pass — the number rots the moment a test is added or removed, and it carries nothing the milestone discipline doesn't already guarantee: a milestone only advances when the **whole suite is green**. Write "suite green," never "N tests."

- **Prompt assembler** — the most central testable unit. Given the active layers + dynamic user_context, assert the assembled system/messages + tools (snapshot-friendly). See [prompt_composition.md](prompt_composition.md).
- **Storage** — IndexedDB round-trips, the localStorage ↔ IndexedDB boundary, and **export → import identity** for backup/restore (export then re-import yields the same data). See [data_and_storage.md](data_and_storage.md).
- **Tools** — the tool loop and the notebook/realm tool handlers: the pure evaluate functions return the right result + effect for each call, and the error strings match the authored plain-language messages (see [otis_notebook.md](otis_notebook.md), [prompt_composition.md](prompt_composition.md)).
- **Language strings** — completeness is the compiler's job (each catalog is declared `satisfies UI_strings`, so a missing key fails the build); tests cover the resolvers and locale behaviour instead. See [internationalisation.md](internationalisation.md).

Whether Otis *behaves* well is **not testable by us at all** — not by unit tests, not by an eval harness, not by reading transcripts. We author the persona as well as we can and learn whether it lands only from real humans using the app (see [../CLAUDE.md](../CLAUDE.md) and [../Human_tests_driver.md](../Human_tests_driver.md)). Vitest covers the things that genuinely have a single correct answer; persona quality is not one of them.

## Why this fits the philosophy

We do **not** build guardrails against the user — trust is foundational (see [philosophy.md](philosophy.md)). Tests point the other way: they are how *we* earn confidence that the code does what we think it does.
