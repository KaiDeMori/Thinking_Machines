# Roadmap & milestones

How we build *Thinking Machines* without painting ourselves into a corner. Philosophy is in [philosophy.md](philosophy.md); the build stack is in [technology.md](technology.md); testing has its own doc, [testing_strategy.md](testing_strategy.md).

## Two foundations  [decided]

The app rests on two different foundations, and they need different treatment:

1. **The technical spine** — the static client, the Anthropic call seam, the prompt assembler, storage, structured outputs, and the experience layer. Ordinary engineering: its unknowns are settled by building and verifying. See [technology.md](technology.md), [model_providers.md](model_providers.md), [prompt_composition.md](prompt_composition.md), [data_and_storage.md](data_and_storage.md), [otis_notebook.md](otis_notebook.md).
2. **The authored persona** — Otis's character, realms, and intents (spoiler-free, non-leading, genuinely persuadable, escape hatches). This is **craft, not engineering**, and — see below — it is **not something we can test or measure**. We write it as well as we can and refine it by hand.

They meet at the prompt assembler + the authored persona — the layered prompt is what the model actually receives.

## Build principle: the persona is unmeasurable; build for the first human test  [decided]

We once planned to "de-risk the persona first" by reading real transcripts. **We've abandoned that.** Whether Otis's persona, realms, and intents land is genuinely **untestable** — no eval, no A/B, no transcript-judging (see [../CLAUDE.md](../CLAUDE.md)). The honest truth: some people will like Otis and some won't, and we only find out when a curious human actually uses the app.

That **inverts the old order.** The scary unknown is no longer "will the character work" (unanswerable in advance) — it is *"is the app good enough that a tester reacts to **Otis itself**, not to bugs or half-baked UI?"* So the work that used to be the low-risk *finale* — the experience layer and polish — is now the **most pressing** work, because it is what the first human test depends on. The worst outcome is a real semantic gold-mine that testers abandon over a stupid CSS bug or a screen that says "placeholder".

What survives from the old principle, narrowed to the *technical* spine: settle the unknowns by building. Browser → Anthropic direct call is ✅ verified (`../anthropic_experiments/browser_direct_call/`); structured-output reliability needs a small spike before we depend on it (see [model_providers.md](model_providers.md)). What goes: treating the persona as a de-riskable milestone.

We have humans waiting to try it. **They are the real first test.** For those tests we deliberately run on **Haiku** (`claude-haiku-4-5`) — cheap and fast, and good enough on content that we can chase interface bugs without being pulled into analysing replies. (Opus 4.8 remains the design substrate Otis is *written* for; see [model_providers.md](model_providers.md).)

## Done so far  ✅

- **M0 — Skeleton stands up.** Vite + TypeScript + Vitest; repo layout (`otis/` prompt layers, `src/`); the technical-config page that validates an API key via the verified direct call.
- **M1 — Walking skeleton.** The thinnest path through *every* layer: pick an intent → type a prompt → `assemble_otis_prompt(...)` → call seam → persist the turn in IndexedDB → reveal. Survives a reload.
- **Flow correction (FC1–FC5)** — gave the skeleton its bones: a real router + Home hub + active-Topic pointer (FC1); the single-latest-reply conversation view with flip-nav and DOMPurify (FC2); the persist-early Topic/draft lifecycle (FC3); the Config hub, Users, and per-user namespacing (FC4); the full onboarding sequence wired as routed steps on stub content (FC5).

This all runs today on **stub** persona/intent markdown and **placeholder** onboarding copy — it proves the *architecture*, not the *experience*. Authoring was decoupled on purpose: Otis's persona is pure markdown (`otis/*.md`, loaded `?raw`, composed by a pure assembler that never inspects content), so the bones could be built and verified on stubs and the prose filled in after. Everything below turns that skeleton into something a human enjoys.

## Milestones — ordered for the first human test  [leaning]

Order reflects the build principle above: make it real and delightful, roughly in the order a tester would notice. The boundaries are soft and re-orderable as we learn. Each names a concrete **done-when**.

- **M2 — No placeholders (real content end to end).** Kill everything a tester *reads* that says "placeholder" or "example". Author the four **intent** layers (real, not stubs — they shape every reply); write the real **welcome / explain / intro** copy; give Topics real **titles** (not "example description"). Persona and realms are authored as well as we can alongside this — continuous craft, never a gate. *Done when:* a fresh install reads as a finished app, with no stub text anywhere a tester goes. Runs on Haiku.
  See [what_is_Otis.md](what_is_Otis.md), [prompt_composition.md](prompt_composition.md), [new_user_onboarding.md](new_user_onboarding.md).

- **M3 — The experience layer (the soul).** The signature inversion, made real: the **deferred reveal** (show nothing while thinking; pre-render and cache; re-engage via a calm "Show me" gate), the **thinking visuals** (clouds in the sky, animated typography, away — opt-in, full-viewport) with the **ambient readiness cue**, the **no-app-sound policy** (Otis *suggests* external listening rather than playing anything — see [soundscapes.md](soundscapes.md)), and **real theming** (light / dark / pastel actually *applied*). *Done when:* the wait feels like Otis's thinking time, not a spinner, and the app feels calm and finished. *(Built so far: deferred reveal, theming, and all three thinking visuals — clouds in the sky, animated typography, away.)*
  See [thinking_time.md](thinking_time.md), [soundscapes.md](soundscapes.md), [technology.md](technology.md).

- **M4 — Real personalization & robustness.** What makes it *yours*, plus the safety nets a tester needs. The **structured-output reliability spike** first (a throwaway: confirm the model reliably returns schema-valid JSON for the seed call); then **notebook seeding** (the `about the user` home page from the meet-Otis close) and the **`notebook_*` tools**; the **`user_situation` mood-flow** (the six mood images + authored descriptions, replacing the "example situation"); the **backup/restore zip**. (**Multi-language strings / i18n** were originally scoped here but are pulled forward as side-quest **SQ1** — see Side-quests below.) *Done when:* a returning user is met by their own notebook and scenes, and data survives export → import.
  See [otis_notebook.md](otis_notebook.md), [data_and_storage.md](data_and_storage.md), [new_user_onboarding.md](new_user_onboarding.md), [model_providers.md](model_providers.md).

- **M5 — find-the-error.** The signature learning mechanic, added once the core experience is solid: a **ruse generator** (an almost-true statement with one planted error), confirmed by **two independent verifier calls** (a citations checker + a structured-output checker — separate calls, since citations and structured outputs are mutually exclusive), with the transient `activity` layer wired into the loop. Depends on M4's structured-output spike and on native web tools (citations). *Done when:* a ruse provably holds up — a factual-correctness check on the *content*, not a judgement of the persona.
  See [interaction_loop.md](interaction_loop.md).

Threaded through all of these and never a milestone of its own: **persona authoring** (`Otis.md`, the realms, the intents — refined by hand) and the small **realm code seam** (give the assembler a realm slot + the `read_realm` tool). The core stands alone with zero realms loaded, so that wiring does not gate the first human test.

## Side-quests  [decided]

Work we insert **out of milestone order** when the moment is right — small, self-contained, slotted between or inside milestones rather than waiting for its "official" one. Numbered **SQn**, with steps **SQn.m**.

- **SQ1 — Internationalisation (i18n).** Pulled forward from M4 and inserted **before the rest of M3**, now that the UI has settled enough to be worth translating once. We translate the **interface only**; the conversation and Otis's English instructions are untouched (see the **Multi-language [decided]** decision in [technology.md](technology.md)). Full architecture, rationale, and step detail live in [internationalisation.md](internationalisation.md); the steps map one-to-one:
  - **SQ1.1** — the planning doc; architecture locked on paper. ✅
  - **SQ1.2** — the core seam: locale id + resolver, the `UI_strings` contract, English + German catalogs, `current_UI_strings`, the `language_hint` derivation. ✅
  - **SQ1.3** — migrate the pages onto `current_UI_strings()`, English and German authored together so nothing is ever half-translated. ✅
  - **SQ1.4** — surface the language selector as a configuration control (the Appearance page, first, with a live in-place re-render). ✅

  Also landed under SQ1, beyond the four steps: the **theme/visual label↔id decoupling** (a stored id with a separately-localised label — resolving the labels-as-ids follow-up), the **locale-first onboarding flow** (language is the first new-user step; the record is created up front and the name comes last — order **language → theme → name**), and the **minimal API key page** (header + field + a single well-formed-gated Test, direct-proceed). **SQ1 is complete** — the interface reads fully in English or German, switchable, with the conversation and Otis's instructions untouched. The German authored prose remains a first-pass draft for native-speaker review. **M3 polish now resumes.**

## Beyond V1 — parked (not scheduled)

- **Image input** (drag-and-drop / file-picker), to leverage Opus's vision — Otis *seeing* a sketch, a photographed problem, a page of a book. Turns the V1 "coaches blind" boundary into an **invited** look: Otis examines what you made *only when you ask*, as a co-thinker, never a critic grading it. Noted now so the feature doesn't drift when it lands.

## What this is not

Not a schedule and not a contract — there are no dates and no time pressure (that would contradict [philosophy.md](philosophy.md) even in our own process). Milestones are an **ordering of confidence and value**, re-orderable as we learn. Status tags travel with each claim as usual.
