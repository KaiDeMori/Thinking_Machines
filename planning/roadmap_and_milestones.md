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

## Done so far  ✅

Verified against code — `tsc` clean, full suite green, build green. The arc and its corrections live in [../project_history.md](../project_history.md).

- **M0** — Skeleton (Vite + TypeScript + Vitest; repo layout; API-key config page).
- **M1** — Walking skeleton (thinnest path through every layer; survives reload) **+ FC1–FC5** (router, Home hub, conversation view, persist-early lifecycle, Config/Users/per-user namespacing, onboarding sequence).
- **M2** — No placeholders (real intent layers, welcome/explain/intro copy, real Topic titles).
- **M3** — Experience layer (deferred reveal, real theming, all three thinking visuals: clouds in the sky, animated typography, away). Remaining polish → `M3_TBD.md`; the shared appearance step (reading + code fonts, size, live preview) is done.
- **SQ1** — i18n (English / Deutsch), interface only; conversation + Otis's instructions untouched. Locale ids are the spelled-out `english`/`deutsch`. German authored prose = continuous craft. See [internationalisation.md](internationalisation.md).
- **SQ2** — Preload screen: warms the bundled fonts into cache after the connection test, before onboarding, so the appearance step renders flash-free; scene images warm on pick. No service worker — plain HTTP disk cache. See [technology.md](technology.md), [application_flow.md](application_flow.md).
- **M4 — notebook mechanism + realm seam** — the `notebooks` store, the tool-agnostic tool loop, and the five `notebook_*` tools, live in the Topic turn; meet-Otis is a live conversation that seeds the person information (its own store + `person_information_write`). The **realm seam** is now built too: the `read_realm` tool, a registry parsed from each realm file's **YAML frontmatter**, and a generic **tool-bundle** composition seam. **The first/second-person sweep remains** (below).

## Forward milestones  [leaning]

```
══ arch-check #1 — DONE  (the verification pass above; findings recorded) ══
```

### M4 — The Notebook
*The first real load-test of the whole spine (storage + assembler + tools + accreting real data).*

The mechanism is **live** — the `notebooks` store, the `person_information` store, the tool-agnostic tool loop, the five `notebook_*` tools plus `person_information_write`, and meet-Otis seeding the person information. See [notebook.md](notebook.md), [model_providers.md](model_providers.md).

- **Realm seam — built.** Realms are **conversation-driven only** — Otis pulls one itself via the `read_realm` tool; there is **no assembler realm slot** (an app-state-triggered realm was a phantom — its only real examples, the active intent and find-the-error, are already the intent and activity layers). Reusing the proven tool loop. One refinement over the plan: the realm listing rides **inside the `read_realm` tool** (its stance + a registry-derived listing + a `strict` name enum), so the pure assembler is untouched — realms are a tools concern end to end. The registry is parsed from each realm file's **YAML frontmatter** (single source for the enum, the listing, and the returned body), and a generic **tool-bundle** seam (`compose_tool_bundles`) lets the topic-conversation turn and onboarding compose their tool sets independently. Both turns carry realms. See [prompt_composition.md](prompt_composition.md).
- **First/second-person sweep (brief) — remaining.** `Otis.md` is authored first-person (**I = Otis, you = the person**). Verify the *whole assembled prompt* holds that single frame — the user-context heading, `notebook_stance.md`, any realm body a `read_realm` returns, and the meet-Otis script — so no piece reintroduces a second-person-Otis frame. Watch live for I/you attribution slips in both directions.

```
══ arch-check #2 — the heavy one (closes the Notebook load-test) ══
```

### M5 — Music & Soundscapes
*Builds straight on the just-hardened notebook read/write loop; the notebook is the only bridge between its two halves.*

- **The "How about music?" topic** — a fifth, subject-flavored topic button: the deliberate occasion Otis gets to know the person *as a listener* and seeds a **Music** subject page. The **write** side. See [music_topic.md](music_topic.md).
- **The soundscape side-call** — the first **thinking-time side-call**: a parallel, read-only, topic-aware call fired by the music thinking-visual, with its own thin prompt + model, web tools on, best-effort (static fallback), links in a new tab. The **read** side. See [soundscapes.md](soundscapes.md), [prompt_composition.md](prompt_composition.md).
- **where-to-drive:** the `web_search` shape for the side-call — the **first web-tools spike**, which Find-the-error then reuses rather than re-spiking.
- **test reconciliation:** restore green against the new topic button + the side-call.

```
══ arch-check #3 ══
```

### M6 — Find-the-error
- **where-to-drive:** citations / structured outputs — and **verify against the LIVE API** the claim that "citations and structured outputs are mutually exclusive in one call" (may be obsolete). Web-search itself is already de-risked in M5.
- **steps:** the ruse generator · **two independent verifier calls** (a citations checker + a structured-output checker, separate calls) · the transient `activity` layer wired into the loop (the assembler slot exists but is always `null` today). See [interaction_loop.md](interaction_loop.md).

```
══ arch-check #4 ══
```

### M7 — Backup / Restore  *(deliberately last)*
- **steps:** gather persistence → zip → parse back. **No real where-to-drive** (purely local).
- **Scope note:** persistence is mixed — **per-user** (IndexedDB topics, notebooks, conversations, the active-topic pointer + turn-draft), and **per-install** (the API key, correctly install-wide). Backup/restore must mirror all of them.
- **Why last:** it **mirrors the entire persistence schema** → a *second source of truth* that resists every schema change and tempts premature freezing. Pre-release we **reset storage freely** (no migration shims), so deferring costs **nothing in safety** and avoids real architectural drag. Built once the schema has stopped moving. See [data_and_storage.md](data_and_storage.md).

```
══ arch-check #5 (light) ══
```

## Floating — never milestones  [decided]

- **Persona authoring** (`Otis.md`, the realms, the intents) **and translation tweaking** — both continuous human craft, threaded through everything. *(The realm **code** seam is not floating — it is a real build in M4.)*

## Recorded for the arch-checks — not scheduled

Hygiene/architecture smells are **parked for the boundary checks** rather than fixed now (the full list is in [../project_history.md](../project_history.md)). Example: an interrupted turn re-sends on every page reload with **no max-attempts guard** (a cost footgun; tolerable pre-release at single-user, low volume).

## Beyond V1 — parked (not scheduled)

- **Image input** (drag-and-drop / file-picker) to leverage Opus's vision — Otis examines what you made *only when you ask*, co-thinker not critic.

## What this is not

Not a schedule and not a contract — no dates, no time pressure. Milestones are an **ordering of confidence and value**, re-orderable as we learn.
