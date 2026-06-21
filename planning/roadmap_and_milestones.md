# Roadmap & milestones

How we build *Thinking Machines* without painting ourselves into a corner. Philosophy is in [philosophy.md](philosophy.md); the build stack is in [technology.md](technology.md); testing has its own doc, [testing_strategy.md](testing_strategy.md).

## Two foundations  [decided]

The app rests on two different foundations, and they need different treatment:

1. **The technical spine** — the static client, the Anthropic call seam, the prompt assembler, storage, structured outputs. Ordinary engineering, mostly low-risk. See [technology.md](technology.md), [model_providers.md](model_providers.md), [prompt_composition.md](prompt_composition.md), [data_and_storage.md](data_and_storage.md).
2. **The behavioral foundation** — whether Soki actually behaves like Soki (spoiler-free, non-leading, genuinely persuadable, escape hatches, find-the-error ruses that hold up). The persona docs flag this as `[open]` and "needs experimentation, not paper design." See [soki_persona.md](soki_persona.md), [interaction_loop.md](interaction_loop.md).

Bottom-up (the spine) and top-down (the experience/behavior) **meet at the prompt assembler + the eval harness** — the thing that assembles layered prompts and judges whether the behavior is right.

## Build principle: de-risk first  [decided]

A foundation is solid when the *scary unknowns* are settled, not when the most code is written. We attack uncertainty in roughly descending order:

- ✅ **Browser → Anthropic direct call** — already verified (`../anthropic_experiments/browser_direct_call/`). See [model_providers.md](model_providers.md).
- 🔴 **Persona behavior** — the #1 product risk; the app is worthless if Soki herds, spoils, or won't update. Highest uncertainty.
- 🟠 **find-the-error holding up** — the two-independent-verifier loop + structured outputs. Novel, untested. See [interaction_loop.md](interaction_loop.md).
- 🟡 **Structured-output reliability** for character-sheet seeding — supported by the API; needs a spike. See [model_providers.md](model_providers.md).
- 🟢 **Prompt assembler, storage, backup/restore** — known patterns (the "Imaginer" app already does the zip). Low risk.
- 🟢 **Deferred reveal / thinking visuals** — the *soul* of the app, but design+engineering, not a model unknown. Low *risk*, high *value*.

Consequence: the signature experience is the **least risky** part, so it comes **last** — on top of a spine we already trust. High value, low risk ⇒ no reason to gamble it early.

## Sequencing: walking skeleton + evals first  [decided]

Chosen 2026-06-21. Build the thinnest end-to-end thread through every layer, then the eval harness, then tune the persona — all before any polished UI. This kills the biggest unknown (model behavior) earliest. The accepted trade-off: nothing pretty to look at for a while.

## Milestones  [leaning]

Each milestone names what it **de-risks** and a concrete **done-when**. Order reflects the sequencing above.

- **M0 — Skeleton stands up.** Vite + TypeScript + Vitest; repo layout (`soki/` prompt layers, `src/`, `evals/`); the technical-config page that validates an API key via the verified direct-call. *De-risks:* build/tooling. *Done when:* `npm run dev` validates a key and `npm test` is green.
- **M1 — Walking skeleton (vertical thread).** The thinnest path through *every* layer: pick an intent → type a prompt → `assemble_soki_prompt(...)` → call seam → persist the turn in IndexedDB → reveal. Ugly UI, no visuals. *De-risks:* the spine fits together. *Done when:* one real turn works end-to-end and survives a reload.
- **M2 — The eval harness.** Scenario scripts + LLM-judge rubrics scoring persona behaviors; runs a persona version on Haiku, emits a scorecard, supports A/B of two persona files on the *same* scenarios. *De-risks:* we can measure behavior at all. *Done when:* `npm run eval` scores the current `soki.character.md` and can compare a second one. See [testing_strategy.md](testing_strategy.md). Makes "persona as a swappable artifact" real (see [soki_persona.md](soki_persona.md)).
- **M3 — Tune the persona.** Use M2 to iterate the character prompt until the core behaviors clear a set bar. Research, not construction — timeboxed; output is a persona we *trust*, with evidence. *De-risks:* the #1 product unknown.
- **M4 — find-the-error spike.** Generate an almost-true statement, verify with two independent checkers (separate calls: citations vs. structured output), human spot-check. *De-risks:* the find-the-error mechanic. *Done when:* a ruse provably holds up. See [interaction_loop.md](interaction_loop.md).
- **M5 — Data & onboarding thickening.** Character-sheet seeding (structured output from meet-Soki), the user_situation mood-flow, backup/restore zip. *De-risks:* the data foundation. See [data_and_storage.md](data_and_storage.md), [new_user_onboarding.md](new_user_onboarding.md).
- **M6 — The experience layer.** Deferred reveal, thinking visuals (window/screen/away), the ambient readiness cue, multi-language strings, pages and navigation. *De-risks:* nothing new — it builds on a trusted spine. See [thinking_time.md](thinking_time.md), [application_pages_and_navigation.md](application_pages_and_navigation.md), [technology.md](technology.md).

## What this is not

Not a schedule and not a contract — there are no dates and no time pressure (that would contradict [philosophy.md](philosophy.md) even in our own process). Milestones are an **ordering of confidence**, re-orderable as we learn. Status tags travel with each claim as usual.
