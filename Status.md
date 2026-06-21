# Status — the hand-over baton

> How to use and update this file: see `Hand-Off_protocol.md`.

## Where we are right now

- Stage: **vision / planning.** No application code yet.
- The planning cascade in `planning/` is the source of truth; start at `planning/AGENTS.md`.
- Foundation settled: build order is **walking skeleton + evals first** (see `planning/roadmap_and_milestones.md`), with two-layer testing (see `planning/testing_strategy.md`).
- Verified: a static browser page can call the Anthropic API directly (`anthropic_experiments/browser_direct_call/`).

## Next step

- **M0 — skeleton stands up:** Vite + TypeScript + Vitest, the repo layout (`soki/`, `src/`, `evals/`), and the technical-config page that validates an API key via the verified direct-call.
- To settle just before/with **M1**: nail down the **prompt-assembler interface** (`assemble_soki_prompt`) on paper — it is the seam both the spine and the eval harness build against.

## Open threads (not blocking)

- _(none yet)_
