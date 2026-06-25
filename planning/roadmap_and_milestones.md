# Roadmap & milestones

How we build *Thinking Machines* without painting ourselves into a corner. Philosophy is in [philosophy.md](philosophy.md); the build stack is in [technology.md](technology.md); testing has its own doc, [testing_strategy.md](testing_strategy.md).

## Two foundations  [decided]

The app rests on two different foundations, and they need different treatment:

1. **The technical spine** — the static client, the Anthropic call seam, the prompt assembler, storage, structured outputs. Ordinary engineering, mostly low-risk. See [technology.md](technology.md), [model_providers.md](model_providers.md), [prompt_composition.md](prompt_composition.md), [data_and_storage.md](data_and_storage.md), [soki_notebook.md](soki_notebook.md).
2. **The behavioral foundation** — whether Soki actually behaves like Soki (spoiler-free, non-leading, genuinely persuadable, escape hatches, find-the-error ruses that hold up). The persona docs flag this as `[open]` and "needs experimentation, not paper design." See [soki_persona.md](soki_persona.md), [interaction_loop.md](interaction_loop.md).

Bottom-up (the spine) and top-down (the experience/behavior) **meet at the prompt assembler + the authored persona** — the layered prompt is what actually determines whether the behavior is right.

## Build principle: de-risk first  [decided]

A foundation is solid when the *scary unknowns* are settled, not when the most code is written. We attack uncertainty in roughly descending order:

- ✅ **Browser → Anthropic direct call** — already verified (`../anthropic_experiments/browser_direct_call/`). See [model_providers.md](model_providers.md).
- 🔴 **Persona behavior** — the #1 product risk; the app is worthless if Soki herds, spoils, or won't update. Highest uncertainty.
- 🟠 **find-the-error holding up** — the two-independent-verifier loop + structured outputs. Novel, untested. See [interaction_loop.md](interaction_loop.md).
- 🟡 **Structured-output reliability** for character-sheet seeding — supported by the API; needs a spike. See [model_providers.md](model_providers.md).
- 🟡 **Notebook write-discipline** — does Soki keep *good* pages (no spam, no drift)? Behavioral, not technical; mitigated by whole-page writes, create-before-write, and visible/prunable pages. See [soki_notebook.md](soki_notebook.md).
- 🟢 **Prompt assembler, storage, backup/restore** — known patterns (the "Imaginer" app already does the zip). Low risk.
- 🟢 **Application flow & navigation skeleton** — Home, the active-Topic model, onboarding's shape: ordinary structure, known patterns. The only real risk is letting it sprawl into a code-monster, held off by one-file-per-step (see [application_flow.md](application_flow.md)).
- 🟢 **Deferred reveal / thinking visuals** — the *soul* of the app, but design+engineering, not a model unknown. Low *risk*, high *value*.

Consequence: the signature experience is the **least risky** part, so it comes **last** — on top of a spine we already trust. High value, low risk ⇒ no reason to gamble it early.

## Sequencing: walking skeleton → flow correction → author the persona  [decided]

Build the thinnest end-to-end thread through every layer (M1); then **correct the flow** — give the skeleton the structural bones the real journey needs (Home, navigation, the active-Topic model, onboarding's shape) so the whole journey from [application_flow.md](application_flow.md) is navigable end to end; **then author the persona by hand** — the prompt craft *is* the work, judged by reading real transcripts ourselves — all before any polished UI.

Two facts set this order. The biggest unknown is model behavior, and it lives in the **writing**, not the wiring — so the persona is its own milestone. And Soki's persona is **pure markdown** (`soki/*.md`, loaded `?raw` and composed by a pure assembler — the code never inspects the content), so authoring it is fully decoupled from the architecture: build and verify the bones on stub markdown, *then* fill the markdown in. The accepted trade-off: nothing pretty to look at for a while.

## Milestones  [leaning]

Each milestone names what it **de-risks** and a concrete **done-when**. Order reflects the sequencing above.

- **M0 — Skeleton stands up.** Vite + TypeScript + Vitest; repo layout (`soki/` prompt layers, `src/`); the technical-config page that validates an API key via the verified direct-call. *De-risks:* build/tooling. *Done when:* `npm run dev` validates a key and `npm test` is green.
- **M1 — Walking skeleton (vertical thread).** The thinnest path through *every* layer: pick an intent → type a prompt → `assemble_soki_prompt(...)` → call seam → persist the turn in IndexedDB → reveal. Ugly UI, no visuals. *De-risks:* the spine fits together. *Done when:* one real turn works end-to-end and survives a reload.

**Flow correction (between M1 and M2) — give the skeleton its bones.**  [leaning]  M1 proved the vertical thread, but the journey it runs through is still a stub: there is no Home, no onboarding, the Conversation echoes the prompt and dumps the whole transcript, and "any Topic exists" stands in for a real active-Topic model. Before authoring Soki we correct the **architecture** so the full journey from [application_flow.md](application_flow.md) is navigable end to end. This is pure structure — it runs on today's stub markdown and adds no persona content. Each step leaves the app runnable.

- **FC1 — Router, Home hub, active-Topic pointer.** A small real router and a Home page (previous Topics + config; *Start new Topic* / *Continue a Topic*). Replace the "any Topic exists" gate with an **active-Topic pointer** (zero or one): set on start/continue, cleared by *Back to Home* — the single exit from a Topic. A Topic is never "ended"; it is the active one or sits on the shelf. Remove the now-dead `topic_turn_store.ts` (superseded by `topic_store.ts`). *De-risks:* the navigational backbone and the Topic-vs-active-Topic data model. *Done when:* you can start a Topic, leave to Home, see it on the shelf, continue it, and a reload resumes only when the pointer is set.
- **FC2 — Conversation view correction.** Show **only the latest Soki reply** (the prompt is not echoed), with `← N / M →` flip navigation through past replies and the prompt box hidden while viewing history. Sanitize rendered markdown with **DOMPurify** (model output is untrusted — an XSS hole today). *De-risks:* the reading model and sanitization. *Done when:* a multi-turn Topic reads one reply at a time, flips cleanly, and rendered HTML is sanitized.
- **FC3 — Topic Start lifecycle correction.** Clicking a question creates the **Topic in memory** (intent set, nothing persisted); the debounced autosave persists **Topic + draft together**; Send persists the turn and clears the draft — exactly as [application_flow.md](application_flow.md) draws it. *De-risks:* the never-lose-the-words timing. *Done when:* a reload before Send restores the draft into the same in-memory Topic.
- **FC4 — Config hub, Users, per-user namespacing.** Config becomes a hub → Users / Technical config / re-read intro. The Users page lists/switches/creates a user (nickname); Topics and the character sheet are namespaced **per user**; creating a user chains into onboarding. *De-risks:* the per-install vs per-user split and the multi-user data model. *Done when:* two users keep separate shelves and sheets in one browser.
- **FC5 — Onboarding navigational skeleton.** Wire the full onboarding sequence (language → theme → visual representation → welcome → explain → meet Soki → first user_situation → Home) as real routed steps with **stub/minimal content**, and wire the seams the later milestones fill: the `language_hint`, the meet-Soki script layer, the structured-output → character-sheet call site, the user_situation entry. *De-risks:* the journey is complete end to end so nothing is bolted on later. *Done when:* a fresh install walks the whole sequence into a usable Home.

- **M2 — Author the persona.**  *(In progress.)* Write the character core (`soki/Soki.md` — the always-on layer, replacing the old `soki/character/` stub), the four intent layers, the escape hatches, and the **behavioral realm layer** (`soki/realms/*.realm.md` — lazy-loaded "modes of being, not bodies of knowing"; see `../soki/realms/README.md`), grounded in [philosophy.md](philosophy.md) and [soki_persona.md](soki_persona.md), in the *nudge-not-rulebook* form that works *with* the Opus substrate's trained character. Iterate by reading real transcripts. *Caveat to the old "content only, no architecture":* realms add one small seam — app-state realms compose deterministically, but conversation-driven ones are pulled by Soki itself via a `read_realm`-style tool (a sliver of model agency over its own context, beyond the pure assembler). *De-risks:* the #1 product unknown — does Soki behave (spoiler-free, non-leading, genuinely persuadable, scaffolds rather than naked-withholds, recedes rather than performs)? *Done when:* a persona we *trust*, with transcripts as evidence.
- **M3 — find-the-error spike.** Generate an almost-true statement, verify with two independent checkers (separate calls: citations vs. structured output), human spot-check. *De-risks:* the find-the-error mechanic. *Done when:* a ruse provably holds up. See [interaction_loop.md](interaction_loop.md).
- **M4 — Data & onboarding thickening.** Fill the FC5 onboarding stubs with real behaviour: the **notebook** — seed its home page (`about the user`) from the meet-Soki structured-output call, ride it in `user_context`, and add the `notebook_*` tools — plus the user_situation mood-flow and the backup/restore zip. *De-risks:* the data foundation. See [soki_notebook.md](soki_notebook.md), [data_and_storage.md](data_and_storage.md), [new_user_onboarding.md](new_user_onboarding.md).
- **M5 — The experience layer.** The experience polish on top of the corrected flow: the deferred reveal, thinking visuals (window/screen/away), the ambient readiness cue, theme, multi-language strings — filling the FC5 visual/theme/language stubs. (The navigation *structure* is built in flow correction; M5 makes it feel right.) *De-risks:* nothing new — it builds on a trusted spine. See [thinking_time.md](thinking_time.md), [application_pages_and_navigation.md](application_pages_and_navigation.md), [technology.md](technology.md).

## Beyond V1 — parked (not scheduled)

- **Image input** (drag-and-drop / file-picker), to leverage Opus's vision — Soki *seeing* a sketch, a photographed problem, a page of a book. Turns the V1 "coaches blind" boundary into an **invited** look: Soki examines what you made *only when you ask*, as a co-thinker, never a critic grading it. Noted now so the feature doesn't drift when it lands.

## What this is not

Not a schedule and not a contract — there are no dates and no time pressure (that would contradict [philosophy.md](philosophy.md) even in our own process). Milestones are an **ordering of confidence**, re-orderable as we learn. Status tags travel with each claim as usual.
