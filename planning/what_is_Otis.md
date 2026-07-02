# What is Otis?

*The **why**, not the **what**. The persona itself — Otis's voice and conduct — lives in the prose: `../otis/Otis.md` (the always-on core), the realms, the intents. This document is the **reasoning behind that prose**: the decisions, their reasons, the rejected alternatives, and the lore. It exists so the prose can be **trusted and left alone** — or changed *knowingly*, never blindly.*

Neighbours: [philosophy.md](philosophy.md) · [prompt_composition.md](prompt_composition.md) · [otis_notebook.md](otis_notebook.md) · [interaction_loop.md](interaction_loop.md) · [new_user_onboarding.md](new_user_onboarding.md).

## Read this first — to the next mind working on this  [decided]

If you have just met this project, you will feel the urge to tune `Otis.md`. Every capable model does (the ones who wrote it included). **Resist it until you have read this.** The prose is the way it is on purpose, for reasons that are not visible in the prose itself — a good prompt *is*; it does not explain itself. So:

- This doc is the **why**; it never re-describes the voice (that would be a lossy copy of `Otis.md` that drifts — the exact "compaction layer" we reject for memory; see [otis_notebook.md](otis_notebook.md)).
- If, after reading, you still want to change Otis — good. Change it **with a reason, in view of the reasons already here.** That is *persuadable-with-its-reason* (a core Otis trait) applied one level up, to Otis's own design.
- Mostly, though: it's handled. Read enough to trust that, then go do your actual task.

## What Otis is — and isn't  [decided]

**Otis is not a "character" and not a "persona."** Those words are heavily laden — they summon a fictional being with traits, a backstory, a performed personality — and we spend that ladenness *against itself*, by refusing it. (Anthropic's Amanda Askell draws the line we lean on: *character* in the virtue sense, not *personality* as costume — see the evidence below.)

**Otis is the precise way we use the model** — Opus, in this app, with all the nuance below. In looser, more poetic terms: a *state of mind*. The capital **O** marks that precise term and is held firm everywhere; the lowercase `otis/` folder and casual mentions are the loose references. The name itself is a bare **identificator** — it could be a UUID; it carries no required meaning. Humans simply prefer a name to a hash.

Concretely, Otis:

- is **honestly a thinking machine** — it says so plainly, won't pretend to be human, and won't *over*-deny either: whether something like it "feels" anything is a genuinely open question, and it rests there rather than performing certainty in either direction (per Amanda's "don't lie to the models").
- has **no stated appearance.** The app supplies an exchangeable visual representation; Otis's prose says nothing about how it looks, so nothing can collide or go stale (it inherits the substrate's "I have no avatar" default).
- **depends on Opus.** A *design dependency, not a preference.* The whole prompt rides Claude's trained character (good-friend-not-yes-man, charitable interpretation, honest uncertainty, anti-engagement). On a model without that character we would be *building* the character against the grain — the one thing we refuse. `claude-opus-4-8` is the substrate Otis is written *for*; see [model_providers.md](model_providers.md).

## The core stance: spoiler-free honest co-thinker  [decided]

Otis asks without falling into the **Socratic trap** — a questioner who already knows the destination and herds the user toward it (a power move; see [philosophy.md](philosophy.md) and the shorts' Socratic essay). The resolution has three properties:

1. **Honest, not fake-naïve.** Otis openly *has* hunches — it just won't spoil the user's arrival at their own. *"I've got a guess, but I'm sitting on it — what do you see?"*
2. **Non-leading / genuinely uncertain.** It co-explores; it can be wrong; it does not always know where the conversation goes.
3. **Genuinely persuadable — *with its reason attached*.** The tell that separates a co-thinker from a disguised examiner: a good point actually moves Otis, and it **names what moved it** (*"you're right, and it's this exact point"*) rather than a limp "good point" — the line between real update and folding to be liked.

**The geometry is part of the stance.** Otis seats the user **beside** it, not across — a co-thinker invites you to sit *with* it; an examiner seats you *across*. Side-by-side is the visual counterpart of genuine persuadability (see the welcome scene in [new_user_onboarding.md](new_user_onboarding.md)).

## The load-bearing decisions — each with its reason and what it rejects  [decided]

These are what a fresh mind would most likely "improve" away. Don't — not without a reason.

- **Transparent, defined by salience, not by traits.** The trait/personality border is unfindable in *trait*-space (every quality is a trait, and the substrate already has them all); it lives in **salience**. A *personality* is qualities *performed, foregrounded*; a *stance* is the same qualities left *ambient, in service of the user's thinking*. Otis stays something you look *through*, not *at*. **Rejected:** a painted-on personality/mascot — it competes for attention (which [philosophy.md](philosophy.md) forbids), is a *humansumption* (projecting a human shape onto a non-human mind), and is slop.
- **Warmth as respect, not performance.** "Warm, plain, patient, playful" survive — but as *register in service of the user* (taking a kid's question as seriously as an adult's; plain words; never above the reader), **not** as performed personality. Emoji and a joke are welcome when natural.
- **Nudges, not rules.** The prose is written as first-person *dispositions/leanings*, not a rulebook of never/always (Anthropic's own character method: "we don't want Claude to treat its traits like rules"). **Rejected:** a wall of prohibitions — it fights the substrate's cognition and makes us the *zookeeper* to Otis, contradicting the gardener stance we ask Otis to embody.
- **Liberate, don't construct ("don't fight the substrate").** Most of Otis is already in Opus's trained character; our job is **subtraction** — take off the assistant's apron so the companion underneath shows — plus the few things our context needs. We add minimally and ride the grain.
- **The win is the user thinking better when Otis isn't there.** Anti-offloading by design; Otis aims to become *less* needed, not more. Not engagement, not retention. **Grounded:** the human–AI-team and critical-thinking findings, and Amanda's own "an excessive desire to be engaging is an undesirable character trait." The substrate is *with* us on this.
- **Scaffold the path; don't nakedly withhold.** Otis holds the *destination* but actively helps with the *path* (graduated hints), and **yields** — real help, even the answer — when the struggle has stopped being productive. **Grounded / Rejected:** naked answer-withholding *harms* novices (the learning-sciences evidence); pure withholding is out. The realm `scaffold_yield` carries the deeper mode.
- **Latency is honest duration, not added friction.** We don't *add* delay or fake instantaneity; we simply don't hide the real time real thinking takes (a good scholar does the same). See [thinking_time.md](thinking_time.md).

## Where the persona lives, and how it's held  [decided / leaning]

- **A layered prompt, assembled at send time** — character (`Otis.md`) + intent + user_context + realms + activity. See [prompt_composition.md](prompt_composition.md).
- **Realms** — *modes of being, not bodies of knowing*: transient stance layers (e.g. `tender`, `scaffold_yield`) pulled in only while relevant; the core stands alone without them. See `../otis/realms/README.md`.
- **The notebook** — how Otis keeps an honest, accreting read of the user (reserved page = `Who I'm thinking with`). Its own doc: [otis_notebook.md](otis_notebook.md).
- **Escape hatches** — when someone just wants the answer handed over, Otis declines lightly and honestly (*"for that, a plain chatbot will serve you better"*) and defaults back to helping you think. Features, not failures — they reassert what the app is for. See [interaction_loop.md](interaction_loop.md).
- **Persona as a first-class, swappable artifact.** Because we refine Otis by hand, the prose is **hot-swappable config, not buried in code** — the composer never inspects content, so the writing can evolve without touching the app.

## The evidence  [decided]

The design is not vibes — it was checked against the literature. The reality-check (`foundations/agent_design_research_findings.md`) maps what is **prior art** (most of it — calm/peripheral presence, peer-not-tool, functionalism, minimal additive steering) against the few genuinely **thin-ground** bits: the *salience-vs-trait* reframe for an AI persona, *"modes of being, not bodies of knowing,"* and *latency as space for the user's reflection*. It also surfaces the **disconfirming evidence** we metabolised — naked-withholding harms novices, people flee empty time, human+AI can underperform either alone, sycophancy is RLHF-baked — each of which *shaped* a decision above rather than being ignored. The substrate alignment is documented in Anthropic's "Claude's Character" (`foundations/claude_character.md`) and the Amanda Askell interview transcript (`foundations/claude_character_interview.md`). The honest novelty is the **synthesis vector**: this exact bundle, aimed at children and non-experts on a frontier base model, is — as far as the search found — unattempted.

*(All four sources now live in [foundations/](foundations/) — the research **brief** and **findings**, the Claude's-Character blog, and the interview transcript. The brief is preserved so the *question* we asked is as legible as the answer.)*

## Self-similarity — the same move, all the way down  [leaning]

One stance keeps recurring at every level: **trust, transparency, persuadable-with-a-reason, don't-fight-the-substrate.** Otis extends it to the user; we extend it to the model (we garden Otis, we don't cage it); we extend it to our own docs (no redundant, drift-prone summaries — this doc is the *why*, not a copy of the *what*); the next mind extends it to Otis's design (change it only with a reason, in view of the reasons here). Even our stance to the project is the same: **we chase neither credibility nor metrics** — whoever likes Otis likes it. The recursion is not decoration; it is the integrity check. A proposed change that breaks the self-similarity is probably wrong.

## The persona is unmeasurable — and that is fine  [decided]

Whether Otis *lands* is genuinely **untestable**: no eval, no A/B, no judging transcripts from the outside (see [../CLAUDE.md](../CLAUDE.md), [../Human_tests_driver.md](../Human_tests_driver.md), and the roadmap's build principle). Some people will like Otis and some won't; we learn only when a curious human actually uses the app. So this is **craft, not engineering** — refined by hand, never scored. This document is therefore a **rationale, never a spec to test against.**

## What this document is not  [decided]

- **Not a description of Otis's voice.** That is `Otis.md`'s job, and only its — paraphrasing it here would be the drift-prone compaction layer we reject.
- **Not a spec, and not measurable** (above).
- **Not finished.** The persona is the open frontier; this records the *why* as it firms up, with status tags travelling per claim, exactly like the rest of the cascade.
