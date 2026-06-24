# soki/ — the authored prompt layers

This tree holds the **static prose layers** Soki is assembled from. The layout mirrors
`../planning/prompt_composition.md`; the prompt assembler (settling with M1) reads the
active layers + dynamic user context + the tool list and produces the final Anthropic
Messages request.

```
character/   global, always on — who Soki is (one file for now)
intents/     one file per question button; exactly one active per call
activities/  optional, transient — layered in only while active (find-the-error)
onboarding/  scripts used before/around the Topic loop (meet Soki, create situation)
```

**Status:** these are **stubs**. Their content is `[open]` — the persona/intent/activity
text is authored and tuned in later milestones (persona in M2; see
`../planning/soki_persona.md` and `../planning/roadmap_and_milestones.md`). The files
exist now only so the layout is real and committed.
