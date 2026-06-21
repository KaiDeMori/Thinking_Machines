# Status — the hand-over baton

This file is the **hand-over baton** between work sessions. It is deliberately *neither* a "what's done" log *nor* a "what's next" plan — it sits **exactly in between**: where we are *right now*, and the single next step from here. Keep it short; the detailed thinking lives in `planning/`.

## Hand-over protocol

A fresh session should:

1. **Read** this file (after `CLAUDE.md` and `planning/AGENTS.md`).
2. **Adjust** it — fold the old "Next step" into "Where we are", then write the new next step — so the baton always reflects the present moment.
3. **Continue** the work from there.

Update this file **at the end of a milestone** or **on user request** — not continuously (it is a baton, not a diary).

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
