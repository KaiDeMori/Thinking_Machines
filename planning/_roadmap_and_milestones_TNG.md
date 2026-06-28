# Roadmap & milestones — TNG 🖖  *(draft)*

> **Draft — step 1 of the cleanup.** This will supersede `roadmap_and_milestones.md`. The **forward plan (M4+)** is the design we agreed; the **"Done so far"** section is **provisional — UNVERIFIED against code** until the verification pass. Claims tagged *(per docs — unverified)* may change. Once verified and fully detailed, this becomes canonical, the old roadmap is deleted, and this file is renamed to `roadmap_and_milestones.md`.

How we build *Thinking Machines* without painting ourselves into a corner. Philosophy: [philosophy.md](philosophy.md). Build stack: [technology.md](technology.md). Testing: [testing_strategy.md](testing_strategy.md).

## Two foundations  [decided]

1. **The technical spine** — static client, the Anthropic call seam, the prompt assembler, storage, structured outputs, the experience layer. Ordinary engineering; unknowns settled by building and verifying.
2. **The authored persona** — Otis's character, realms, intents. **Craft, not engineering**, and **not measurable**. Written as well as we can, refined by hand.

They meet at the **prompt assembler + the authored persona** — the layered prompt is what the model actually receives.

## Build principle  [decided]

- The persona is **unmeasurable**; we build for the real human actually using the app.
- **The "human check" is retired as a schedulable step.** The builder uses the app continuously — so judging Otis's *feel* **and** tweaking the **translations** are **continuous human craft**, never gated milestone steps.
- Human-use runs on **Haiku** (`claude-haiku-4-5`) — cheap/fast, so interface bugs get chased without being pulled into analysing replies. **Opus** (`claude-opus-4-8`) stays the design substrate Otis is *written* for. See [model_providers.md](model_providers.md).

## Milestone shape  [decided]

**More, smaller, genuine milestones** — each a coherent chunk that pins its own dependencies (the old M4/M5 "bundles" were uneven; "The Notebook" carries a milestone's weight on its own). Internal template:

```
M<n> – <Name>
  • where-to-drive: the API knowledge THIS milestone needs
  • [the actual steps]
```

- **where-to-drive** = *just-in-time* API learning, scoped to the milestone — a throwaway spike recorded in `anthropic_experiments/` (the `browser_direct_call` pattern: question stated, findings recorded), so later milestones **reuse the finding rather than re-spike**.
- **Architecture-checks live at milestone boundaries**, each doing **double duty**: it closes the milestone behind it ("did the spine hold?") *and* opens the one ahead ("clean enough to extend?"). One check per seam, not two. Findings are written up in `project_history.md`. Order at every seam: `arch-check → (next milestone) where-to-drive → steps`.

## Done so far  ✅  *(per docs — UNVERIFIED until the verification pass)*

- **M0** — Skeleton (Vite + TypeScript + Vitest; repo layout; API-key config page).
- **M1** — Walking skeleton (thinnest path through every layer; survives reload) **+ FC1–FC5** (router, Home hub, conversation view, persist-early lifecycle, Config/Users/per-user namespacing, onboarding sequence).
- **M2** — No placeholders (real intent layers, welcome/explain/intro copy, real Topic titles).
- **M3** — Experience layer (deferred reveal, real theming, all three thinking visuals). **Built; remaining polish moved → `M3_TBD.md`.**
- **SQ1** — i18n (English / German), interface only; conversation + Otis's instructions untouched. German authored prose = continuous craft, not a gate.

## Forward milestones  [leaning]

> Order reflects confidence + dependency, re-orderable as we learn. No dates — that would contradict [philosophy.md](philosophy.md).

```
══ arch-check #1 — NOW (doubles as the code-verification that feeds the new Status.md) ══
```

### M4 — The Notebook
*The first real load-test of the whole spine (storage + assembler + tools + accreting real data).*
- **where-to-drive:** schema-valid **structured output** + the `notebook_*` **tool-call shape**.
- **steps:** the notebook store · the *"about the user"* home page (from the meet-Otis close) · the `notebook_*` tools · wire the **live meet-Otis** screen (currently placeholder).
- **Realm code seam** is decided *in-context here* — the assembler realm slot + the `read_realm` tool (both are assembler/tool work). See [otis_notebook.md](otis_notebook.md), [prompt_composition.md](prompt_composition.md).

```
══ arch-check #2 — the heavy one (first real load-test of the spine) ══
```

### M5 — The Mood-flow
- **where-to-drive:** the seed call's shape (likely **reuses M4's** structured-output finding).
- **steps:** the six mood images + authored descriptions · the `user_situation` flow · wire the **live first-situation** screen (currently placeholder). See [new_user_onboarding.md](new_user_onboarding.md).

```
══ arch-check #3 ══
```

### M6 — Find-the-error
- **where-to-drive:** citations / web tools — and **verify against the LIVE API** the claim that "citations and structured outputs are mutually exclusive in one call" (may be obsolete).
- **steps:** the ruse generator · **two independent verifier calls** (a citations checker + a structured-output checker, separate calls) · the transient `activity` layer wired into the loop. See [interaction_loop.md](interaction_loop.md).

```
══ arch-check #4 ══
```

### M7 — Backup / Restore  *(deliberately last)*
- **steps:** gather IndexedDB + localStorage → zip → parse back. **No real where-to-drive** (purely local).
- **Why last:** backup/restore **mirrors the entire persistence schema**, becoming a *second source of truth* that resists every schema change and tempts premature schema-freezing. Pre-release we **reset storage freely** (no migration shims), so deferring costs **nothing in safety** and avoids real architectural drag. Built once the schema has stopped moving. See [data_and_storage.md](data_and_storage.md).

```
══ arch-check #5 (light) ══
```

## Floating — never milestones  [decided]

- **Persona authoring** (`Otis.md`, the realms, the intents) **and translation tweaking** — both continuous human craft, threaded through everything.
- **Realm code seam** — deferred; decided *in-context* when we first touch assembler/tool work (likely M4 above).

## Beyond V1 — parked (not scheduled)

- **Image input** (drag-and-drop / file-picker) to leverage Opus's vision — Otis examines what you made *only when you ask*, co-thinker not critic.

## What this is not

Not a schedule and not a contract — no dates, no time pressure (that would contradict [philosophy.md](philosophy.md) even in our own process). Milestones are an **ordering of confidence and value**, re-orderable as we learn. Status tags travel with each claim.
