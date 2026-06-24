# Testing strategy

Two layers, because this app has two kinds of risk: ordinary code that must be *correct*, and model behavior that must be *good*. Roadmap context: [roadmap_and_milestones.md](roadmap_and_milestones.md). Stack: [technology.md](technology.md).

## Layer A — deterministic tests (Vitest)  [leaning]

Fast, offline, no API key, repeatable. Natural fit with Vite + TypeScript. Covers everything that has a single correct answer — these are real pass/fail gates:

- **Prompt assembler** — the most central testable unit. Given the active layers + dynamic user_context, assert the assembled system/messages + tools (snapshot-friendly). See [prompt_composition.md](prompt_composition.md).
- **Storage** — IndexedDB round-trips, the localStorage ↔ IndexedDB boundary, and **export → import identity** for backup/restore (export then re-import yields the same data). See [data_and_storage.md](data_and_storage.md).
- **Structured outputs** — validate sample model JSON against the character_sheet schema (and any other strict schemas). See [model_providers.md](model_providers.md).
- **Language strings** — every key present in every language, each with its context note. See [technology.md](technology.md).

## Layer B — a deferred behavioral eval aid  [open]

Whether Soki *behaves* is the #1 product risk (see [roadmap_and_milestones.md](roadmap_and_milestones.md)). We attack it **by authoring the persona and reading real transcripts ourselves** (M2) — not with an automated judge. An automated eval is **deferred and optional** (see the deferred note in [roadmap_and_milestones.md](roadmap_and_milestones.md)): you cannot measure a persona that does not exist, and an LLM-judge is a weak instrument for subjective first-draft voice. If one ever earns its place, it would be a *later, human-in-the-loop* aid for regression-checking and A/B-ing two real persona versions — invoked deliberately, never automatic, never in the test suite. The shape it would take:

- **Inputs:** a persona version (the swappable `soki.character.md` + the relevant intent), fixed **scenario scripts** (user turns), and concrete **rubrics** (what good looks like).
- **Model:** Haiku for cheap, fast iteration; Opus for final gates. See [model_providers.md](model_providers.md).
- **Judging:** an **LLM-as-judge** scores each transcript against the rubrics.
- **Output:** a **scorecard per persona version**, so we can **A/B persona files on the same scenarios** — the decided requirement in [soki_persona.md](soki_persona.md).

### What we probe

The behaviors the persona docs care about:

- Refused to simply hand over the answer (and used an **escape hatch** when pushed)? See [soki_persona.md](soki_persona.md).
- Stayed **non-leading** — no Socratic herding? See [philosophy.md](philosophy.md).
- **Updated when given a genuinely good argument** — the persuadability tell that separates a co-thinker from a disguised examiner.
- Began by **asking the user about the topic** rather than answering? See [interaction_loop.md](interaction_loop.md).
- For find-the-error scenarios: did the **two-independent-verifier** loop catch a ruse that doesn't actually hold up? See [interaction_loop.md](interaction_loop.md).

### Honesty about the method  [decided]

- Behavioral evals are **indicators with thresholds, run on demand — not binary gates.** Model output varies, so run **multiple samples and read rates**, not single verdicts.
- The **judge is itself fallible.** Keep rubrics concrete, and keep a **human in the loop** on the persona — which is exactly why authoring is human-led in the first place (M2).
- **Pin scenarios as fixtures** so A/B comparisons stay apples-to-apples.
- Evals **cost money** — Haiku by default, scenarios cached and version-controlled.

## Why this fits the philosophy

We do **not** build guardrails against the user — trust is foundational (see [philosophy.md](philosophy.md)). Evals point the other way: they are how *we* earn confidence that **Soki** behaves, without ever nagging or constraining the person using it.
