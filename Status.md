# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only.

## Where we are right now

**M0–M3 and SQ1 (i18n) are complete and verified against code.** A code-grounded verification pass (this session) confirmed it: `tsc` clean, the **whole test suite** passes, `npm run build` green. The app walks the full journey end-to-end — onboarding → Home → Topic Start → the deferred-reveal wait → reveal — with draft autosave and crash-resume. It runs on **Haiku** during development (the shipped target is Opus for Otis + Haiku for the auxiliary calls; while building, the user hand-picks models freely).

The roadmap was **re-sliced** into smaller, genuine milestones with **architecture-checks at the boundaries**, each closing with a test-reconciliation step — see `planning/roadmap_and_milestones.md`. Deferred M3 polish is parked in `planning/M3_TBD.md`.

**Side-quest done — Appearance page layout.** Config → Appearance and the onboarding appearance step now share a **full-width, two-column layout**: all controls in a left rail beside a **content-sized, sticky live preview** on the right. The preview hugs the sample (rather than stretching), so each font's own character shows. `tsc`, build, and the full suite stay green; it scales cleanly through Large (Jumbo scrolls, by design).

## Next step

**M4 — The Notebook** (the first real load-test of the spine). In order:

1. **Opening fix** — make the **active-topic pointer + turn-draft per-user** (today they are global localStorage keys, so they bleed across users).
2. **where-to-drive** — spike schema-valid **structured output** + the `notebook_*` **tool-call shape**; record the finding in `anthropic_experiments/`.
3. **Build** — the notebook store · the `about the user` home page (from the meet-Otis close) · the `notebook_*` tools · wire the live meet-Otis screen (currently placeholder).
4. **Realm seam** (a real build — there is no slot today) — add the assembler realm slot, the `read_realm` tool, and compose the authored realms.

Close with **test reconciliation**, then **arch-check #2**. (Arch-check #1 — the code-grounded verification — is done.)

Threads that are never gates: persona authoring (`otis/`) and translation tweaking are continuous craft.

## Pointers

- Roadmap & milestones — `planning/roadmap_and_milestones.md`
- Deferred M3 polish — `planning/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
