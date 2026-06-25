# otis/ — the authored prompt layers

This tree holds the **static prose layers** Otis is assembled from. The layout mirrors `../planning/prompt_composition.md`; the prompt assembler reads the active layers + dynamic user context + the tool list and produces the final Anthropic Messages request.

```
Otis.md      the always-on character core — who Otis is (read it first)
realms/      lazy-loaded "modes of being" — tender, scaffold_yield (see realms/README.md)
intents/     one file per question button; exactly one active per call
activities/  optional, transient — layered in only while active (find-the-error)
onboarding/  scripts used before/around the Topic loop (meet Otis, create situation)
```

**Status:** `Otis.md`, the first realms (`tender`, `scaffold_yield`), and the four `intents/` are **authored** and refined by hand; their quality is proven only by real human use, never by reading transcripts (see `../CLAUDE.md` and `../planning/what_is_Otis.md`). The core stands alone; realms only enrich. The `activities/` and `onboarding/` scripts are still **stubs**: their content is `[open]`, authored in the milestones in `../planning/roadmap_and_milestones.md`.
