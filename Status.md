# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

M1 (walking skeleton) + flow correction (FC1–FC5) complete and manually verified end-to-end; `tsc` / `npm test` (30 tests) / `npm run build` all green.

**M2 — author the persona — is underway: prose drafted, not yet wired in.** A long reality-check this session settled the design (see `Agent_design_research_findings.md`, plus the offlined `claude_character.md` and the Amanda Askell interview transcript at repo root), then produced real prose:

- **`soki/Soki.md`** — the always-on character core: a *transparent thinking companion*, written as first-person nudges (not rules), working *with* the Opus substrate rather than against it. Read it — the decisions are embodied there.
- **`soki/realms/`** — a new lazy-loaded prose layer ("modes of being, not bodies of knowing"); naming + loading convention in its `README.md`. Drafted so far: `tender.realm.md`, `scaffold_yield.realm.md`. The core stands alone; realms only enrich.

Load-bearing calls: **Opus is a design dependency** (`claude-opus-4-8`), not a preference — the prompt rides Claude's trained character; we **roll our own realm loader** (native Anthropic "skills" are code-bearing — wrong fit for prose); Soki's **appearance is left unstated** (it inherits the substrate's "no avatar" default). The old `soki/character/soki.character.md` stub still exists and is what the assembler imports — which is why the build is still green.

## Next step

**Integrate the M2 structure** — a coordinated planning + code pass, deliberately *deferred* (not started):

1. Repoint the assembler's character import `soki/character/soki.character.md` → `soki/Soki.md`; delete the old stub and `soki/character/`.
2. Update `planning/prompt_composition.md` (add the **realm layer** + the deterministic-vs-`read_realm` loading split) and `soki/README.md` (new tree: `Soki.md` + `realms/`).
3. Fold the settled design into `planning/soki_persona.md` (transparent companion, salience-not-traits, persuadable-with-its-reason, scaffold-not-naked-withhold) — needs user approval per `planning/AGENTS.md`.

Then keep authoring/tuning the persona (more realms as needed; the escape hatches) by reading real transcripts.
