# evals/ — the behavioral persona eval harness

This is **Layer B** of the testing strategy: the on-demand harness that scores whether
Soki *behaves* (spoiler-free, non-leading, genuinely persuadable, asks first, find-the-error
holds up). See `../planning/testing_strategy.md`.

**Status:** placeholder. The harness is built in **M2** — scenario scripts + LLM-judge
rubrics, `npm run eval` emitting a scorecard, A/B of two persona files on the same
scenarios. Nothing here yet beyond this note. (Layer A — the deterministic Vitest tests —
already lives alongside the code in `../src/`.)
