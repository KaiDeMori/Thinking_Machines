# evals/ — a deferred, optional behavioral eval aid

**Status: parked, not on the critical path.** The persona is the #1 product risk, and we attack it
by **authoring Soki and reading real transcripts ourselves** (M2 — see
`../planning/roadmap_and_milestones.md`), not with an automated judge. You cannot meaningfully
measure a persona that does not exist yet, and an LLM-as-judge is a weak instrument for
subjective first-draft voice.

If an automated aid ever earns its place, it would be a *later, human-in-the-loop* tool for
**catching regressions** when the prompt changes and **A/B-ing two real persona versions** on
pinned scenarios. Firm constraints if we build it: it is **invoked deliberately** (a function we
call, like the existing `list_anthropic_models` console helper), **never automatic**, and **never
part of the test suite** — no automated test may ever call the API. The shape it would take is
sketched in `../planning/testing_strategy.md` ("Layer B").

Layer A — the deterministic, offline Vitest tests — already lives alongside the code in `../src/`.
