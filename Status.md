# Status — the hand-over baton

> How to use and update this file: see `Hand-Off_protocol.md`.

## Where we are right now

- Stage: **first code is in.** The planning cascade in `planning/` is still the source of
  truth; start at `planning/AGENTS.md`.
- Foundation settled: build order is **walking skeleton + evals first** (see
  `planning/roadmap_and_milestones.md`), two-layer testing (see `planning/testing_strategy.md`).
- Verified: a static browser page can call the Anthropic API directly, via vanilla `fetch`
  and via the official SDK (`anthropic_experiments/`).
- **M0 — skeleton stands up: DONE.** Vite + TypeScript + Vitest are wired; repo layout
  exists (`src/`, `soki/` prompt-layer stubs, `evals/` placeholder); the technical-config
  page (`src/pages/technical_config_page.ts`) collects an API key and tests the connection
  through the SDK seam (`src/anthropic/`), persisting it to localStorage. `npm test` is
  green (9 tests); `npm run build` typechecks and bundles. The one remaining check is
  manual: `npm run dev`, paste a real key, confirm the test-connection succeeds in the
  browser (the SDK browser-direct path is already proven by the spike).
  - Note: `vite build` warns that the SDK's credential-chain code imports `node:fs`/`node:path`
    (externalized for the browser). Benign — that path isn't used; we pass `apiKey` directly.

## Next step

- **M1 — Walking skeleton (vertical thread):** pick an intent → type a prompt →
  `assemble_soki_prompt(...)` → call seam → persist the turn in IndexedDB → reveal. Ugly UI,
  no visuals. *Done when* one real turn works end-to-end and survives a reload.
- Settle first / alongside M1: nail down the **prompt-assembler interface**
  (`assemble_soki_prompt`) on paper — the seam both the spine and the eval harness build
  against. See `planning/prompt_composition.md`.

## Open threads (not blocking)

- _(none yet)_
