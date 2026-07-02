# Roadmap & milestones 🖖

How we build *Thinking Machines* without painting ourselves into a corner. Philosophy: [philosophy.md](philosophy.md). Build stack: [technology.md](technology.md). Testing: [testing_strategy.md](testing_strategy.md).

> The forward milestones are an **ordering of confidence and dependency**, re-orderable as we learn — there are no dates (that would contradict [philosophy.md](philosophy.md) even in our own process). Status tags travel with each claim.

## Two foundations  [decided]

1. **The technical spine** — static client, the Anthropic call seam, the prompt assembler, storage, structured outputs, the experience layer. Ordinary engineering; unknowns settled by building and verifying.
2. **The authored persona** — Otis's character, realms, intents. **Craft, not engineering**, and **not measurable**. Written as well as we can, refined by hand.

They meet at the **prompt assembler + the authored persona** — the layered prompt is what the model actually receives.

## Build principle  [decided]

- The persona is **unmeasurable**; we build for the real human actually using the app.
- **The "human check" is retired as a schedulable step.** The builder uses the app continuously — so judging Otis's *feel* **and** tweaking the **translations** are **continuous human craft**, never gated milestone steps.
- Human-use runs on **Haiku** (cheap/fast, so interface bugs get chased without analysing replies). The **shipped target** is Otis on the primary frontier model (Opus) with Haiku for the auxiliary "not Otis's voice" calls. **During development the user hand-picks models freely.** See [model_providers.md](model_providers.md).

## Milestone shape  [decided]

**More, smaller, genuine milestones** — each a coherent chunk that pins its own dependencies. Internal template:

```
M<n> – <Name>
  • where-to-drive: the API knowledge THIS milestone needs
  • [the actual steps]
  • test reconciliation: restore green against the new shape
```

- **where-to-drive** = *just-in-time* API learning, scoped to the milestone — a throwaway spike recorded in `anthropic_experiments/` (the `browser_direct_call` pattern: question stated, findings recorded), so later milestones **reuse the finding rather than re-spike**.
- **Architecture-checks live at milestone boundaries**, each doing **double duty**: it closes the milestone behind it ("did the spine hold?") *and* opens the one ahead ("clean enough to extend?"). One check per seam, not two. Findings are recorded for the arch-check. Order at every seam: `arch-check → (next milestone) where-to-drive → steps → test reconciliation`.
- **Tests are never a gate during source or arch-check work.** A suite written against the old shape would anchor the design, so let it go red and don't work from the tests project while restructuring — `tsc` and `build` stay the structural safety net meanwhile. Each milestone (and any arch-check-driven adjustment) **closes with the test-reconciliation step**: remove stale tests, adjust existing, add new — restoring green and *re-asserting* the intended behaviour. (Tests remain available as a record of intent — just never as a constraint.)

## Done so far  ✅  *(verified against code)*

A code-grounded verification pass confirmed the state below: **`tsc` clean, the whole test suite passes, production build green.** Where the planning docs had drifted, they were corrected — the full reconciliation and the architecture sniff were recorded as part of that pass.

- **M0** — Skeleton (Vite + TypeScript + Vitest; repo layout; API-key config page).
- **M1** — Walking skeleton (thinnest path through every layer; survives reload) **+ FC1–FC5** (router, Home hub, conversation view, persist-early lifecycle, Config/Users/per-user namespacing, onboarding sequence).
- **M2** — No placeholders (real intent layers, welcome/explain/intro copy, real Topic titles).
- **M3** — Experience layer (deferred reveal, real theming, all three thinking visuals: clouds in the sky, animated typography, away). **Built; remaining polish moved → `M3_TBD.md`** — of which the **shared appearance step** (reading + code fonts, size, live preview) has since been completed and pulled from the backlog.
- **SQ1** — i18n (English / Deutsch), interface only; conversation + Otis's instructions untouched. (Locale ids are the spelled-out `english`/`deutsch`.) German authored prose = continuous craft, not a gate.
- **SQ2** — Preload screen / asset warming. On first startup, a brief preload screen warms the full bundled-font set into cache (`document.fonts.load`) **after** the connection test, before onboarding — so the appearance step renders flash-free; the chosen visual representation's scene images warm on pick (`new Image()`). No service worker — plain HTTP disk cache. `tsc`/tests/build green. See [technology.md](technology.md), [application_flow.md](application_flow.md).

## Forward milestones  [leaning]

```
══ arch-check #1 — DONE  (the verification pass above; findings recorded) ══
```

### M4 — The Notebook
*The first real load-test of the whole spine (storage + assembler + tools + accreting real data).*
- **Opening fix — DONE.** The **active-topic pointer + turn-draft are per-user** now (a `session_state` blob keyed by `user_id`; see [data_and_storage.md](data_and_storage.md)).
- **where-to-drive — DONE.** Schema-valid **structured output** + the `notebook_*` **tool-call shape**, both verified browser-direct on Haiku (`../anthropic_experiments/notebook_and_structured_output/`).
- **Design decided.** Five calls settled: the reserved page is **born at meet-Otis by Otis's own `notebook_write_page`** (the separate structured-output seed call is **retired** — one mechanism end-to-end); the reserved page **moves into its own per-user `notebooks` IndexedDB store** (`character_sheet` leaves the profile, `user_situation` stays); the tool loop is **hand-rolled and tool-agnostic** (no SDK toolRunner/Zod), with `strict: true`; **no streaming** on the deferred-reveal turn (it would leak the hidden reply — the loop runs inside the thinking-time wait); and the tool-turn `max_tokens` is raised from the dev default. See [otis_notebook.md](otis_notebook.md), [model_providers.md](model_providers.md).
- **steps (ordered by dependency):**
  1. **Store** — the `notebooks` store + migrate `character_sheet` → `pages["Who I'm thinking with"]` + repoint `user_context` (reserved page + dynamic page titles).
  2. **Tool loop** — a tool-agnostic seam entry that stops discarding `tool_use` and round-trips `tool_result` until `end_turn`.
  3. **Notebook tools** — the five `notebook_*` handlers (string + `is_error`, teaching errors from the spike) wired into `execute_pending_turn`. *The notebook is now real.*
  4. **Meet-Otis, live** — the minimal live conversation: the reserved page created empty at open, `notebook_*` tools handed over, the wrap (either party can call it — the user's decline button or Otis's `end_meeting` tool) leads Otis's first whole-page integrate; the conversation **persists in full**, like every conversation (see [data_and_storage.md](data_and_storage.md)). The rich persona conversation grows as craft afterward.
- **Realm seam — after the notebook is verified.** Reuses the proven loop: the assembler has **no realm slot** today and the authored realm `.md` files are never imported, so add the realm slot, plumb it, add the `read_realm` tool, and compose the authored realms. See [otis_notebook.md](otis_notebook.md), [prompt_composition.md](prompt_composition.md).
- **Post-M4 — first/second-person sweep (brief).** `Otis.md` is authored first-person (**I = Otis, you = the person**). Verify the *whole assembled prompt* holds that single frame — the user-context heading, `notebook_stance.md`, any realm/activity layers — so no piece reintroduces a second-person-Otis frame (the "who *you* are thinking with" trap that first named the reserved page `Who I'm thinking with`). Watch live for I/you attribution slips in both directions; a plan B is held if one-frame proves insufficient.

```
══ arch-check #2 — the heavy one (closes the Notebook load-test) ══
```

### M5 — The Mood-flow
- **where-to-drive:** the seed call's shape (reuses the **spike's** structured-output finding — `../anthropic_experiments/notebook_and_structured_output/`).
- **steps:** the six mood images + authored descriptions · the `user_situation` flow · wire the **live first-situation** screen (currently placeholder). See [new_user_onboarding.md](new_user_onboarding.md).

```
══ arch-check #3 ══
```

### M6 — Find-the-error
- **where-to-drive:** citations / web tools — and **verify against the LIVE API** the claim that "citations and structured outputs are mutually exclusive in one call" (may be obsolete).
- **steps:** the ruse generator · **two independent verifier calls** (a citations checker + a structured-output checker, separate calls) · the transient `activity` layer wired into the loop (the assembler slot exists but is always `null` today). See [interaction_loop.md](interaction_loop.md).

```
══ arch-check #4 ══
```

### M7 — Backup / Restore  *(deliberately last)*
- **steps:** gather persistence → zip → parse back. **No real where-to-drive** (purely local).
- **Scope note (from the verification):** persistence is mixed — **per-user** (IndexedDB profiles + topics), **per-install** (the API key, correctly install-wide), and the active-topic pointer + draft that become per-user in M4. Backup/restore must mirror all of them.
- **Why last:** it **mirrors the entire persistence schema** → a *second source of truth* that resists every schema change and tempts premature freezing. Pre-release we **reset storage freely** (no migration shims), so deferring costs **nothing in safety** and avoids real architectural drag. Built once the schema has stopped moving. See [data_and_storage.md](data_and_storage.md).

```
══ arch-check #5 (light) ══
```

## Floating — never milestones  [decided]

- **Persona authoring** (`Otis.md`, the realms, the intents) **and translation tweaking** — both continuous human craft, threaded through everything.
- *(The realm **code** seam is no longer floating — it is folded into M4 as a real build.)*

## Recorded for the arch-checks — not scheduled

Smells the verification surfaced are **parked for the boundary checks** rather than fixed now — the full list was recorded with the verification. Example: an interrupted turn re-sends on every page reload with **no max-attempts guard** (a cost footgun; tolerable pre-release at single-user, low volume).

## Beyond V1 — parked (not scheduled)

- **Image input** (drag-and-drop / file-picker) to leverage Opus's vision — Otis examines what you made *only when you ask*, co-thinker not critic.

## What this is not

Not a schedule and not a contract — no dates, no time pressure. Milestones are an **ordering of confidence and value**, re-orderable as we learn.
