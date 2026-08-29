# otis/ — the authored prompt layers

This tree holds the **static prose layers** Otis is assembled from. The layout mirrors `../documentation/prompt_composition.md`; the prompt assembler reads the active layers + dynamic user context + the tool list and produces the final Anthropic Messages request.

```
Otis.md             the always-on character core — who Otis is (read it first)
notebook_stance.md  the always-on notebook discipline — how Otis keeps its pages
realms/             lazy-loaded "modes of being" — tender, scaffold_yield, enough (see realms/README.md)
intents/            one file per question button; exactly one active per call
activities/         optional, transient — layered in only while active (ruse_generator)
onboarding/         scripts used before/around the Topic loop (meet Otis)
```

**Status:** `Otis.md`, `notebook_stance.md`, the three realms (`tender`, `scaffold_yield`, `enough`), the four `intents/`, and the meet-Otis script are **authored** and refined by hand; their quality is proven only by real human use, never by reading transcripts (see `../CLAUDE.md` and `../documentation/what_is_Otis.md`). The core stands alone; realms only enrich. The `activities/` content (`ruse_generator`) is still being authored: the `ruse_generator.activity.md` file and its load seam exist, but the wording is provisional (see `../documentation/roadmap_and_milestones.md`).
