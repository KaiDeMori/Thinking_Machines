# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

M1 (walking skeleton) + flow correction (FC1–FC5) complete and manually verified end-to-end. **M2 — author the persona — is underway: the structure is now integrated and the build is green** (`tsc` / `npm test` (30 tests) / `npm run build` all pass).

**Integrated this session (structure, not prose):**

- The assembler's character layer now loads **`soki/Soki.md`** — the always-on core (a *transparent thinking companion*, written as first-person nudges, working *with* the Opus substrate). `src/soki/soki_prose_layers.ts` imports `Soki.md?raw`; the old `soki/character/soki.character.md` stub and the `soki/character/` folder are **deleted**.
- **`soki/realms/`** — the lazy-loaded prose layer ("modes of being, not bodies of knowing") — is now documented across the cascade. `planning/prompt_composition.md` gained the **realm layer**, the **deterministic-vs-`read_realm` loading split**, the updated folder tree, and an honesty note that realms are **not yet in the M1 assembler signature** (wiring them is M2's remaining seam). `soki/README.md` reflects the new tree (`Soki.md` + `realms/`). Drafted realms so far: `tender.realm.md`, `scaffold_yield.realm.md`.

Design rationale for the persona lives in `Agent_design_research_findings.md`, plus the offlined `claude_character.md` and the Amanda Askell interview transcript at repo root. Load-bearing calls (unchanged): **Opus is a design dependency** (`claude-opus-4-8`); we **roll our own realm loader** (native Anthropic "skills" are code-bearing — wrong fit for prose); Soki's **appearance is left unstated** (inherits the substrate's "no avatar" default).

## Next step

**Pick the next program item to implement.** The post-FC5 work is decomposed into atomic, independently addressable items in **`where_to_go_from_here.md`** (the backlog this baton points into). Order is not yet decided — the load-bearing forks are the **structured-output reliability spike** (unblocks sheet-seeding and the find-the-error checker), the **find-the-error mechanic** (the highest remaining code unknown), and the low-risk "make it real" items (mood-flow, backup/restore, deferred reveal). Choose the most important one and start there.

**Persona prose is a parallel, user-led track** — `soki/Soki.md`, the realms, and the design-record in `planning/soki_persona.md` are hand-written by the user, judged by reading real transcripts; they do not block or schedule against the program (that md content is not negotiated in passing, per `planning/AGENTS.md`).
