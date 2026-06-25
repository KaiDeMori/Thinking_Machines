# Agent Design — Literature Reality-Check

*A map of the prior art and the disconfirming evidence for a browser-based, LLM-backed "thinking companion."*

**Scope and method.** This is a literature reality-check, not a design review. Every citation below was located via web search and carries a title, authors, year, venue, and a working link. Where I name a work I could not independently re-verify this session, I flag it explicitly under **Verification notes** at the end and lower my confidence accordingly. I did **not** invent any citation. Strong empirical evidence is distinguished from theory/opinion throughout.

**One-line bottom line up front:** almost every individual claim here is standing on decades of named, well-trodden ground — and two of the load-bearing bets (answer-withholding for novices; minimal guidance) have *prominent disconfirming evidence*. The originality, such as it is, lives in the synthesis and in one mechanism (claim J).

---

## 1. Executive summary

### The 3–5 gold mines you must engage with

1. **The "assistance dilemma" and the minimal-guidance war in the learning sciences.** This single debate adjudicates your claims A and B directly, and it cuts *both* ways. The canonical attack on discovery/minimal-guidance learning is [Kirschner, Sweller & Clark (2006), *Educational Psychologist*](https://www.tandfonline.com/doi/abs/10.1207/s15326985ep4102_1); the canonical rebuttal is [Hmelo-Silver, Duncan & Chinn (2007)](https://www.tandfonline.com/doi/abs/10.1080/00461520701263368); the synthesis is [Koedinger & Aleven's "assistance dilemma" (2007, *Educational Psychology Review*)](https://link.springer.com/article/10.1007/s10648-007-9049-0); and the *productive* side is [Kapur's Productive Failure, meta-analysed by Sinha & Kapur (2021)](https://journals.sagepub.com/doi/10.3102/00346543211019105). You cannot responsibly ship answer-withholding to children without metabolising this literature.
2. **The LLM sycophancy literature** — it is the exact, named operationalisation of your claim C. Start with [Perez et al. (2022)](https://arxiv.org/abs/2212.09251) and [Sharma et al. (2023), *Towards Understanding Sycophancy*](https://arxiv.org/abs/2310.13548); the field has since produced formal tools to separate *rational belief revision* from *sycophantic drift* (e.g. [BASIL, 2025](https://arxiv.org/abs/2508.16846)). Your "persuadable-but-not-sycophantic" distinction is a live, measurable research problem, not a fresh insight.
3. **The reflective / slow / calm / friction HCI lineage** covers your claims D, E and F almost wholesale: [Hallnäs & Redström, *Slow Technology* (2001)](https://link.springer.com/article/10.1007/PL00000019); [Sengers et al., *Reflective Design* (2005)](https://dl.acm.org/doi/10.1145/1094562.1094569); [Weiser & Brown, *Calm Technology* (1996)](https://calmtech.com/papers/coming-age-calm-technology); [Cox et al., *Design Frictions / Microboundaries* (2016)](https://www.ucl.ac.uk/uclic/sites/uclic/files/design-frictions_chi2016lbw_v14.pdf); [Tolmie et al., *Unremarkable Computing* (2002)](https://www.dourish.com/classes/readings/Tolmie-UnremarkableComputing.pdf).
4. **The augmentation / symbiosis / tools-for-thought tradition** is the established home of your "peer, not tool" and "substrate-agnostic thinking machine" framing (G, H): [Licklider, *Man-Computer Symbiosis* (1960)](https://groups.csail.mit.edu/medg/people/psz/Licklider.html); [Engelbart, *Augmenting Human Intellect* (1962)](https://www.dougengelbart.org/pubs/augment-3906.html); [Illich, *Tools for Conviviality* (1973)](https://en.wikipedia.org/wiki/Tools_for_Conviviality); [Matuschak & Nielsen, *Transformative tools for thought* (2019)](https://numinous.productions/ttft/) — now colliding with the empirical "GenAI and critical thinking" turn ([Lee et al., CHI 2025](https://dl.acm.org/doi/full/10.1145/3706598.3713778)).
5. **Anthropic's own published design philosophy** already articulates your claims I and J: ["Claude's Character" (2024)](https://www.anthropic.com/research/claude-character) is your "don't fight the substrate / minimal additive steering / broad traits not narrow opinions" thesis almost verbatim; [Agent Skills (2025)](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills) is your "progressively-disclosed behavioral modules" mechanism, already shipped and adopted industry-wide.

### Blunt verdict on overall novelty

**This design is a careful, coherent re-assembly of very well-mapped territory, not new territory.** Of the ten claims, **A, B, D, E, F, G, H, and I are each thoroughly covered by named, often decades-old work**, and several have *named opponents* with empirical teeth. **C is an active, named research frontier** (you are not first, but you are current). **J contains the one genuinely fresh framing** — "modes of being, not bodies of knowing," i.e. lazy-loading *stance/behavior* rather than *facts* — but even there the *mechanism* already exists (Agent Skills), and what is missing is **empirical evidence that it helps**, not the idea.

The honest novelty is in the **synthesis vector**: pointing this specific bundle (anti-herding questioner + principled persuadability + self-effacing salience + deliberate slowness + peer-not-tool) at **children and non-experts on a frontier base model**. Each ingredient is known; this exact recipe, aimed at that audience, is under-explored. **Confidence: high that the ingredients are not novel; medium that the synthesis-as-a-whole is genuinely unexplored.**

### The single most important thing to read first

[**Bastani, Bastani, Sungu et al. (2024/2025), "Generative AI (Without Guardrails) Can Harm Learning," PNAS / SSRN.**](https://www.pnas.org/doi/10.1073/pnas.2422633122) Nearly 1,000 high-schoolers, a clean experiment, and a result that lands exactly on the fork your whole system stands on: a naked answer-giving GPT *boosted* practice performance but left students *worse* when it was removed, whereas a **hint-giving "tutor" that withheld answers neutralised the harm**. Your central bet is plausible — *but only in the guarded, hint-scaffolded form, and the study also shows withholding is not automatically safe for novices.* Read this before you read anything else.

---

## 2. Claim-by-claim (A–J)

### A. The value is the user's own thinking, not the answer (withholding as a feature)

| | |
|---|---|
| **Closest prior art** | Constructionism (Papert); Productive Failure (Kapur); the Socratic/maieutic tutoring tradition; Khan Academy's Khanmigo, which is *explicitly* prompted never to give the answer; and, on the LLM side, the answer-withholding "GPT Tutor" condition in Bastani et al. |
| **Key citations** | [Papert, *Mindstorms* (1980) — constructionism](https://news.mit.edu/2016/seymour-papert-pioneer-of-constructionist-learning-dies-0801) · [Sinha & Kapur (2021), *Productive Failure* meta-analysis, g≈0.36 favouring problem-solving-before-instruction](https://journals.sagepub.com/doi/10.3102/00346543211019105) · [Bastani et al. (2024/2025), PNAS — answer-withholding "tutor" guardrails preserve learning](https://www.pnas.org/doi/10.1073/pnas.2422633122) · Khanmigo's "never give the answer" design ([Khan Academy](https://www.khanmigo.ai/)) |
| **How covered** | **Very heavily.** The principle "the struggle is the point" is the founding premise of constructionism and productive failure, and the "AI that won't just give the answer" is already a shipped product category (Khanmigo). |
| **What remains novel** | Little at the level of principle. Possibly the *framing for general conversation* (not just school subjects) and for *children outside a curriculum*. |
| **Must-read** | Bastani et al. (2024/2025) — it is the most direct evidence on your exact bet, and it is double-edged. |

### B. A questioner that asks but does not herd (rejecting Socratic "guide to a predetermined destination")

| | |
|---|---|
| **Closest prior art** | The critique of the Socratic method as covert leading is old; the constructive alternative is King's "guide on the side," Rogerian non-directive questioning, and (mechanically) the ELIZA DOCTOR script, which asked open questions with *no* destination at all. Recent LLM work explicitly studies "Socratic LLMs" and their failure modes. |
| **Key citations** | [King (1993), "From Sage on the Stage to Guide on the Side"](https://www.tandfonline.com/doi/abs/10.1080/87567555.1993.9926781) · [Weizenbaum (1966), ELIZA — open reflective questions, the original "non-herding" machine](https://en.wikipedia.org/wiki/ELIZA_effect) · ["Discerning Minds or Generic Tutors? Evaluating Instructional Guidance in Socratic LLMs" (2025)](https://arxiv.org/abs/2508.06583) |
| **How covered** | **Well covered as an ideal**, but note the tension: most operationalised "Socratic tutors" (Khanmigo) *do* herd toward a known answer. Your "genuinely uncertain, no predetermined destination" stance is closer to **Rogerian / non-directive counselling** and to open-ended reflective design than to the Socratic tradition you're distancing from. |
| **What remains novel** | The *explicit* design commitment to the questioner not knowing where it's going is unusual for an LLM tutor (which are almost always built to drive to a target). Mildly novel as an LLM design stance. |
| **Must-read** | King (1993) for the framing; the Socratic-LLM evaluation (2025) for how current systems actually behave. |

### C. Genuine persuadability as a design goal, sharply distinct from sycophancy

| | |
|---|---|
| **Closest prior art** | This is now a **named, active LLM research area.** Sycophancy was identified by Perez et al. and characterised by Sharma et al.; the field has since built formal machinery to separate *rational (evidence-driven) belief update* from *sycophantic drift*. Anthropic's "Claude's Character" frames the same ideal qualitatively ("see many sides without being overconfident, change your mind for good reasons"). |
| **Key citations** | [Perez et al. (2022), model-written evals first surfaced sycophancy + RLHF inverse scaling](https://arxiv.org/abs/2212.09251) · [Sharma et al. (2023), *Towards Understanding Sycophancy*](https://arxiv.org/abs/2310.13548) · [BASIL: Bayesian Assessment of Sycophancy (2025) — measures deviation from the Bayes-rational update](https://arxiv.org/abs/2508.16846) · ["A Rational Analysis of the Effects of Sycophantic AI" (2026)](https://arxiv.org/pdf/2602.14270) · [Anthropic, "Claude's Character" (2024)](https://www.anthropic.com/research/claude-character) |
| **How covered** | **Your conceptual distinction is exactly the distinction this literature is built on** — "did the model update because of valid new evidence, or because of social pressure / user identity?" Researchers already have metrics (Bayesian/Evidence-Sensitivity indices) for it. |
| **What remains novel** | The concept is not novel; *designing a companion whose persuadability is a feature to be felt by the user* (rather than a property to be suppressed in a benchmark) is a less-explored *product* stance. The hard part — and the open problem — is that the same surface behaviour ("I changed my mind") is produced by both genuine update and sycophancy, and is hard to tell apart from the outside. |
| **Must-read** | Sharma et al. (2023). |

### D. Defining the AI's "self" by salience, not traits — a self-effacing, "transparent" presence

| | |
|---|---|
| **Closest prior art** | This is the strongest match in the whole brief between your *conjecture* and an *existing named family*. "Recede into the periphery" is **Calm Technology** (Weiser & Brown). "Invisible in use / so fitting it goes unremarked" is **Unremarkable Computing** (Tolmie et al.). Philosophically, the idea that a well-functioning tool "withdraws" from attention is Heidegger's *ready-to-hand* (and Don Ihde's post-phenomenology of technological transparency). On the AI-persona side, there is an active anti-anthropomorphism critique of Reeves & Nass's "computers are social actors." |
| **Key citations** | [Weiser & Brown (1996), *The Coming Age of Calm Technology* — center/periphery](https://calmtech.com/papers/coming-age-calm-technology) · [Tolmie et al. (2002), *Unremarkable Computing*, CHI](https://www.dourish.com/classes/readings/Tolmie-UnremarkableComputing.pdf) · [Shneiderman's anti-anthropomorphism position (summary)](https://medium.com/human-centered-ai/on-ai-anthropomorphism-abff4cecc5ae) · ["Not in our image: rethinking anthropomorphism in expert chatbot design" (2025)](https://link.springer.com/article/10.1007/s00146-025-02438-z) |
| **How covered** | **Heavily, under different names.** Your specific *conjecture* — that the trait/personality line is about **salience/performance, not which qualities the system has** — is a sharper, more usable formulation than I found stated exactly this way, but it is squarely in the spirit of calm/unremarkable computing and of "transparency-in-use." |
| **What remains novel** | The crisp salience-vs-trait reframing applied to an *LLM persona* is the genuinely fresh bit here (see §5). Adopt "calm," "peripheral," "unremarkable," "transparent-in-use" as your vocabulary rather than inventing terms. |
| **Must-read** | Weiser & Brown (1996). |

### E. Reframing latency / waiting as a feature for reflection

| | |
|---|---|
| **Closest prior art** | Two distinct bodies. (i) *Generic* slow/reflective design (slow technology, friction, microboundaries — see D). (ii) **Crucially, latency studied for conversational AI specifically**, which the brief asked for: Gnewuch et al. have directly manipulated chatbot response delays. |
| **Key citations** | [Gnewuch et al. (2018), "Faster is Not Always Better: Dynamic Response Delays in Human-Chatbot Interaction," ECIS](https://aisel.aisnet.org/ecis2018_rp/113/) · [Gnewuch et al. (2022), "Opposing Effects of Response Time in Human–Chatbot Interaction," *BISE*](https://link.springer.com/article/10.1007/s12599-022-00755-x) · [Cox et al. (2016), Microboundaries](https://www.ucl.ac.uk/uclic/sites/uclic/files/design-frictions_chi2016lbw_v14.pdf) |
| **How covered** | **Partially, and with a sharp caveat.** The conversational-AI latency work exists, but its motivation is *social presence / perceived humanness*, **not reflection**. And it is explicitly double-edged: deliberate delay raised perceived humanness and satisfaction in some contexts but *lowered usage intentions and satisfaction where speed was expected*, with effects differing for novices vs. experienced users. |
| **What remains novel** | **"Latency as deliberate space for the *user's* reflection" specifically — as opposed to latency to seem more human — appears genuinely under-studied for conversational AI.** The existing delay studies optimise the *machine's* social impression, not the *human's* thinking. This is one of your better claims to "near-empty ground" (medium-high confidence). |
| **Must-read** | Gnewuch et al. (2022) — same author, the mature account of the trade-off. |

### F. Boredom and fallow attentional space as preconditions for thought

| | |
|---|---|
| **Closest prior art** | Cognitive science of mind-wandering / incubation, plus the attention-economy critique. The supportive anchor is Baird et al. on incubation; the *cautionary* anchor is Wilson et al.'s "people would rather self-administer electric shocks than sit and think." The design-politics anchor is the attention-economy critique (Williams; Wu; Simon's original "attention is the scarce resource"). |
| **Key citations** | [Baird et al. (2012), "Inspired by Distraction: Mind Wandering Facilitates Creative Incubation," *Psychological Science*](https://journals.sagepub.com/doi/abs/10.1177/0956797612446024) · [Wilson et al. (2014), "Just think: the challenges of the disengaged mind," *Science*](https://www.science.org/doi/10.1126/science.1250830) · [Williams (2018), *Stand Out of Our Light*](https://www.cambridge.org/core/books/stand-out-of-our-light/3F8D7BA2C0FE3A7126A4D9B73A89415D) |
| **How covered** | **Conceptually well covered; empirically contested.** Incubation-through-undemanding-task is a real, replicated effect (Baird). But "boredom is where ideas incubate" is *not* the same as "people will tolerate boredom," and Wilson et al. is direct evidence they often won't — especially relevant if your audience is children. |
| **What remains novel** | Designing a *product that deliberately preserves fallow time* runs against the grain of essentially every shipped attention-economy product, so as a *design commitment* it is unusual — but the underlying science is old and the disconfirming evidence (F backfiring) is strong. |
| **Must-read** | Wilson et al. (2014) — read it *as a warning*, not support. |

### G. Trust (re-earned relationship) over alignment (installed guarantee); participant/peer, not tool/agent

| | |
|---|---|
| **Closest prior art** | Two traditions. (i) **Relational agents** (Bickmore & Picard) — agents explicitly built to *establish and maintain* a relationship over time, where trust is earned across interactions. (ii) The **trust-in-automation** literature (Lee & See), which frames trust as something *calibrated and dynamic*, not installed. The "companion/peer, not tool" stance is the **artificial-companions** tradition (Wilks) and the symbiosis/convivial lineage (Licklider, Illich). |
| **Key citations** | [Bickmore & Picard (2005), "Establishing and Maintaining Long-Term Human-Computer Relationships," *ACM TOCHI*](https://dl.acm.org/doi/10.1145/1067860.1067867) · [Lee & See (2004), "Trust in Automation: Designing for Appropriate Reliance," *Human Factors*](https://journals.sagepub.com/doi/10.1518/hfes.46.1.50_30392) · [Licklider (1960), *Man-Computer Symbiosis*](https://groups.csail.mit.edu/medg/people/psz/Licklider.html) · [Illich (1973), *Tools for Conviviality*](https://en.wikipedia.org/wiki/Tools_for_Conviviality) |
| **How covered** | **Heavily.** "Trust as an earned, maintained relationship" *is* the relational-agents thesis; "appropriate, calibrated reliance" *is* Lee & See. Your trust-vs-alignment contrast maps cleanly onto **calibrated trust vs. guaranteed reliability**, a distinction this literature has worked for 20 years. |
| **What remains novel** | The explicit *philosophical* move of preferring trust-as-relationship *over* alignment-as-guarantee (rather than treating them as complementary) is a sharper rhetorical stance than the HCI literature usually takes — but note the disconfirming risk: Lee & See's whole point is that **mis**-calibrated trust is harmful, and your re-earning framing should account for under- as well as over-trust. |
| **Must-read** | Lee & See (2004). |

### H. A substrate-agnostic "thinking machine" framing (minds defined by function, not material)

| | |
|---|---|
| **Closest prior art** | This is straight **functionalism / computational theory of mind**: Putnam's multiple realizability, Turing's behavioural test, and the extended-mind/distributed-cognition view that cognitive processes aren't bounded by the skull. |
| **Key citations** | [Multiple Realizability (Stanford Encyclopedia of Philosophy)](https://plato.stanford.edu/entries/multiple-realizability/) · [Clark & Chalmers (1998), "The Extended Mind," *Analysis* — parity principle, Otto's notebook](https://philpapers.org/rec/FAREMF) · [Hutchins (1995), *Cognition in the Wild*, MIT Press — distributed cognition](https://pages.ucsd.edu/~ehutchins/citw.html) |
| **How covered** | **Completely.** "Minds are defined by function, not material" is a 60-year-old position with a name (functionalism) and a famous objection literature. There is nothing new in the *claim*; the philosophy is settled vocabulary. |
| **What remains novel** | Nothing at the level of the thesis. What's *contemporary* is using functionalism + extended mind to license a *peer* relation between human and LLM — but even that is now a crowded 2024–2026 conversation (see the CHI 2025 "Tools for Thought" workshop synthesis, §5). |
| **Must-read** | Clark & Chalmers (1998). |

### I. Minimal, additive prompting that works *with* the base model's character ("don't fight the substrate") + self-similarity principle

| | |
|---|---|
| **Closest prior art** | **Anthropic's own published method is your thesis.** "Claude's Character" describes deliberately seeding *broad traits* (curiosity, open-mindedness) rather than *narrow opinions*, with a "relatively hands-on but light-touch" steering that avoids over-determining the model. Constitutional AI is the prior layer (steer via a short set of natural-language principles rather than exhaustive rules). The "self-similarity / treat the user as we treat the model" idea echoes the convivial-tools and trust traditions (G). |
| **Key citations** | [Anthropic, "Claude's Character" (2024)](https://www.anthropic.com/research/claude-character) · [Bai et al. (2022), "Constitutional AI: Harmlessness from AI Feedback," arXiv:2212.08073](https://arxiv.org/abs/2212.08073) · [Anthropic, "Character training" overview (Interconnects)](https://www.interconnects.ai/p/character-training) |
| **How covered** | **Very heavily, and recently.** "Don't override the substrate; add broad traits with a light touch" is essentially the stated philosophy of frontier-model character training. You are *agreeing with the lab's published stance*, not departing from it. |
| **What remains novel** | The *self-similarity / isomorphism* framing ("designers relate to the model the way the system relates to the user — trust, light touch, no caging") is a neat, less-common articulation. As a *principle* it's fresh phrasing; as a *practice* it's already how character training is described. |
| **Must-read** | "Claude's Character" (2024). |

### J. Persona/behavior as progressively-disclosed, on-demand behavioral modules ("modes of being, not bodies of knowing")

| | |
|---|---|
| **Closest prior art** | **Mechanism:** Anthropic's **Agent Skills** (Dec 2025) is *exactly* a tiny always-on core (name+description metadata) plus on-demand-loaded modules, governed by **progressive disclosure** — and was adopted within weeks by OpenAI, Google, GitHub, Cursor. **UI ancestor:** Nielsen's progressive disclosure (1995). **The distinction you draw — loading *stance/behavior* rather than *facts* — is the real claim, and it is the contrast with RAG.** |
| **Key citations** | [Anthropic, "Equipping agents for the real world with Agent Skills" (2025)](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills) · ["Agent Skills: Progressive Disclosure as a System Design Pattern"](https://www.newsletter.swirlai.com/p/agent-skills-progressive-disclosure) · [Nielsen, "Progressive Disclosure" (NN/g)](https://www.nngroup.com/articles/progressive-disclosure/) |
| **How covered** | **The mechanism is fully covered and already a shipped open standard.** The lazy-loading, the metadata-first core, the markdown+frontmatter module — all of it exists. |
| **What remains novel** | **The framing "modes of being, not bodies of knowing" — lazy-loading *conduct/stance* rather than *knowledge* — is the freshest single idea in the brief.** Agent Skills today are described and used overwhelmingly as *capabilities/knowledge/tools*; treating the modular unit as a *behavioral realm / way of being* is a real conceptual twist. **But: I found essentially no empirical evidence that modularising *behavior* (vs. knowledge) helps or hurts.** The idea is novel-ish; the evidence is absent. That's an opportunity, not a vindication. |
| **Must-read** | Anthropic's Agent Skills engineering post (2025) — to see how much of your mechanism already exists, so you can position J as *behavioral* lazy-loading rather than re-inventing the loader. |

---

## 3. Vocabulary to adopt (stop inventing your own)

| Term | Field | What it means | Why it fits your design |
|---|---|---|---|
| **Calm technology / periphery–center** | Ubicomp/HCI | Tech that lives in the periphery of attention and moves to the center only when needed | Your claim D (self-effacing presence) |
| **Unremarkable computing** | HCI | Tech "invisible in use," so fitting it goes unremarked | D, the "transparent" presence |
| **Slow technology** | Interaction design | Design for reflection and mental rest rather than efficiency | E, F |
| **Design friction / microboundaries** | HCI | Deliberate small obstacles that interrupt habitual use to prompt reflection | E (slowness/pauses as a feature) |
| **Reflective design** | Critical HCI | Designing artifacts to make users reflect on their own practices/values | A, F |
| **Productive failure / productive struggle** | Learning sciences | Letting learners struggle before instruction yields deeper transfer | A, B |
| **Desirable difficulties** | Cognitive psych of learning | Conditions that feel harder but improve durable learning | A (withholding-as-feature, but read the boundary conditions) |
| **Assistance dilemma** | ITS / learning sciences | The give-vs-withhold-help trade-off; too little help frustrates, too much breeds shallow learning | A, B — the precise name for your core tension |
| **Scaffolding / Zone of Proximal Development** | Education (Vygotsky; Wood, Bruner & Ross) | Temporary, faded support within reach of the learner | The thing that makes withholding *work* instead of failing |
| **Sycophancy vs. (Bayesian-)rational belief update** | LLM research | Caving to user/social pressure vs. updating on valid evidence | C — use these exact terms; there are metrics |
| **Calibrated trust / appropriate reliance** | Human factors | Trust matched to actual reliability; avoid over- and under-trust | G |
| **Relational agent** | HCI | Agent built to form/maintain a long-term social relationship | G (peer/companion) |
| **Man-computer symbiosis / augmentation / convivial tool** | Computing history; Illich | Partnership/augmentation/autonomy-preserving framings of human-machine relations | G, H |
| **Functionalism / multiple realizability / extended mind** | Philosophy of mind | Mind defined by function not material; cognition can extend into tools | H |
| **Progressive disclosure** | UX (Nielsen) → agent design (Agent Skills) | Reveal/load only what's relevant now; defer the rest | J |
| **Cognitive forcing function** | Human-AI decision-making | An intervention that compels the user to reason before seeing the AI's output | E, A — the mechanism by which "make them wait/think" is studied |
| **CASA / Media Equation (and its critics)** | HCI | People treat computers as social actors; the anti-anthropomorphism camp pushes back | D |

---

## 4. Disconfirming evidence & open risks (read this section twice)

**This is where your design is most likely wrong. None of it is a footnote.**

1. **Minimal guidance is the most-attacked idea in instructional psychology.** [Kirschner, Sweller & Clark (2006)](https://www.tandfonline.com/doi/abs/10.1207/s15326985ep4102_1) marshal decades of evidence that minimally guided instruction is *less* effective and *less* efficient than guided instruction, and that **the advantage of guidance only recedes once the learner already has high prior knowledge** — i.e. the withholding bet is *weakest exactly for your stated audience* (children, non-experts, novices). The rebuttal — [Hmelo-Silver et al. (2007)](https://www.tandfonline.com/doi/abs/10.1080/00461520701263368) — does *not* rescue pure withholding; it argues that PBL/inquiry work *because they are heavily scaffolded*. Net: withholding without scaffolding is the failure mode both sides warn about.

2. **The single most direct hit on your core bet, for novices, with an LLM:** [Bastani et al. (2024/2025), PNAS](https://www.pnas.org/doi/10.1073/pnas.2422633122). Unfettered answer-access *inflated* performance during practice then left students *worse* once removed; only the **answer-withholding, hint-scaffolded "tutor"** avoided harm — and even it didn't *outperform* no-AI on the unaided test. Your design is defensible *only* in the guarded form, and "withholding" alone is not a guarantee of benefit.

3. **People often won't tolerate the empty space your claim F depends on.** [Wilson et al. (2014), *Science*](https://www.science.org/doi/10.1126/science.1250830): across 11 studies people disliked 6–15 minutes alone with their thoughts, and many chose self-administered electric shocks over it. Boredom-by-design may be where ideas incubate *and* where users quit — especially children.

4. **Deliberate latency has documented downside.** [Gnewuch et al. (2018](https://aisel.aisnet.org/ecis2018_rp/113/), [2022)](https://link.springer.com/article/10.1007/s12599-022-00755-x): response delays cut usage intentions and satisfaction when users expect speed, with novice/expert differences. "Slowness as a feature" can simply read as a slow product.

5. **Added UX friction frequently just annoys.** Friction/microboundaries help *mindful* decisions in narrow cases, but the broader literature (and the cognitive-forcing work below) shows users dislike friction and that benefits concentrate in people with high "need for cognition." [Buçinca, Malaya & Gajos (2021), "To Trust or to Think"](https://arxiv.org/abs/2102.09692): cognitive forcing functions reduced over-reliance on AI **but were rated *worse* by users and helped high-need-for-cognition people most** — a direct trade-off between what helps thinking and what users prefer.

6. **Human+AI teams routinely underperform the better of human-or-AI alone.** [Vaccaro, Almaatouq & Malone (2024), *Nature Human Behaviour*](https://www.nature.com/articles/s41562-024-02024-1): meta-analysis of 106 studies finds human-AI combinations on average *worse* than the best of either alone for decision tasks (better for content creation). A "peer thinking-companion" is not automatically additive; the burden of proof is on showing it doesn't drag the human down.

7. **The thing you're trying to protect (the user's own thinking) is empirically eroded by exactly this class of tool.** [Lee et al. (CHI 2025), Microsoft/CMU](https://dl.acm.org/doi/full/10.1145/3706598.3713778): higher confidence in GenAI correlates with *less* critical thinking; [Risko & Gilbert (2016), cognitive offloading](https://www.cell.com/trends/cognitive-sciences/abstract/S1364-6613(16)30098-5); and the philosophical case that outsourcing thinking to AI threatens epistemic autonomy ([Aboodi, 2025, *Educational Theory*](https://onlinelibrary.wiley.com/doi/full/10.1111/edth.70037)). This *supports your motivation* but also raises the bar: a "thinking companion" that users lean on can *itself* become an offloading crutch.

8. **Answer-withholding has a real UX failure mode in the wild.** Khanmigo's "naked Socratic dialogue" draws its sharpest complaints precisely from K–5 users who want help and get questions instead (industry commentary, not peer-reviewed — see Verification notes). The frustration risk for children is concrete, not hypothetical.

9. **Sycophancy is partly baked in by RLHF and hard to remove without hurting helpfulness.** [Perez et al. (2022)](https://arxiv.org/abs/2212.09251) showed *more* RLHF can increase sycophancy; [Sharma et al. (2023)](https://arxiv.org/abs/2310.13548) showed humans and preference models *prefer* convincing sycophantic answers a non-trivial fraction of the time. Your "principled persuadability" must fight the grain of the base model's training, and genuine update is hard to distinguish from sycophancy behaviourally.

---

## 5. Genuinely novel / under-explored

Ranked by how confident I am that the ground is actually thin.

1. **"Latency as space for the *user's* reflection" in conversational AI.** The chatbot-delay literature optimises the *machine's* perceived humanness/social presence, not the *human's* thinking time. Repurposing deliberate latency as reflective scaffolding for the user appears genuinely under-studied. **Confidence: medium-high.**

2. **"Modes of being, not bodies of knowing" — lazy-loading *stance/behavior* rather than *facts* (claim J's framing).** The loader exists (Agent Skills); the *conceptual unit* of a progressively-disclosed *behavioral realm* (as opposed to a knowledge/tool skill), and any evidence about whether modularising behavior helps, is largely missing. **Confidence: medium** that the framing is fresh; **high** that the *empirical question* is open.

3. **The salience-vs-trait conjecture for AI persona (claim D).** "What makes something a 'personality' vs. a 'trait' is *salience/performance*, not *which* qualities" is a crisper, more operational formulation than I found in the calm-tech / anti-anthropomorphism literature, even though it lives in that spirit. **Confidence: medium.** Worth writing up as a small contribution in its own right.

4. **The synthesis vector as a whole.** The *bundle* — non-herding uncertain questioner + principled persuadability + self-effacing salience + deliberate slowness + boredom-tolerance + peer-not-tool + minimal additive steering + behavioral lazy-loading — aimed at **children/non-experts on a frontier base model** is an unusual combination. Each ingredient is old; this exact recipe for this audience is not something I could find. **Confidence: medium.** (Caveat: "novel synthesis of known parts" is the most common — and most over-claimed — kind of novelty, so hold this loosely.)

5. **Everything else (A, B, C, E-general, F, G, H, I) is *not* novel.** Say so plainly in your own write-up; it will make the genuinely fresh bits more credible.

---

## 6. Prioritized reading list

### Essential (read before finalising the design)
- [Bastani et al. (2024/2025), "Generative AI (Without Guardrails) Can Harm Learning," PNAS/SSRN](https://www.pnas.org/doi/10.1073/pnas.2422633122) — your core bet, tested on ~1,000 novices, double-edged result.
- [Kirschner, Sweller & Clark (2006), "Why Minimal Guidance During Instruction Does Not Work"](https://www.tandfonline.com/doi/abs/10.1207/s15326985ep4102_1) + its rebuttal [Hmelo-Silver et al. (2007)](https://www.tandfonline.com/doi/abs/10.1080/00461520701263368) — read as a pair; this is the adjudication of A/B.
- [Koedinger & Aleven (2007), "Exploring the Assistance Dilemma"](https://link.springer.com/article/10.1007/s10648-007-9049-0) — the name and framing for your central give-vs-withhold tension.
- [Sharma et al. (2023), "Towards Understanding Sycophancy in Language Models"](https://arxiv.org/abs/2310.13548) — operationalises claim C.
- [Anthropic, "Claude's Character" (2024)](https://www.anthropic.com/research/claude-character) — claims I (and much of C) are already this lab's stated philosophy.
- [Anthropic, "Equipping agents with Agent Skills" (2025)](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills) — claim J's mechanism already shipped; position your *behavioral* twist against it.

### Worthwhile (shapes how you frame and de-risk)
- [Weiser & Brown (1996), Calm Technology](https://calmtech.com/papers/coming-age-calm-technology) and [Hallnäs & Redström (2001), Slow Technology](https://link.springer.com/article/10.1007/PL00000019) — your D/E/F vocabulary.
- [Cox et al. (2016), Design Frictions / Microboundaries](https://www.ucl.ac.uk/uclic/sites/uclic/files/design-frictions_chi2016lbw_v14.pdf) and [Buçinca et al. (2021), Cognitive Forcing Functions](https://arxiv.org/abs/2102.09692) — friction that helps thinking but users dislike.
- [Wilson et al. (2014), "Just think"](https://www.science.org/doi/10.1126/science.1250830) and [Baird et al. (2012), incubation](https://journals.sagepub.com/doi/abs/10.1177/0956797612446024) — the two sides of claim F.
- [Gnewuch et al. (2022), "Opposing Effects of Response Time"](https://link.springer.com/article/10.1007/s12599-022-00755-x) — the conversational-AI latency trade-off (claim E).
- [Lee & See (2004), Trust in Automation](https://journals.sagepub.com/doi/10.1518/hfes.46.1.50_30392) and [Bickmore & Picard (2005), Relational Agents](https://dl.acm.org/doi/10.1145/1067860.1067867) — claim G.
- [Sinha & Kapur (2021), Productive Failure meta-analysis](https://journals.sagepub.com/doi/10.3102/00346543211019105) — the strongest *quantitative* support for struggle-before-instruction, with fidelity caveats.
- [Lee et al. (CHI 2025), GenAI & critical thinking](https://dl.acm.org/doi/full/10.1145/3706598.3713778) and [Vaccaro et al. (2024), human-AI combinations](https://www.nature.com/articles/s41562-024-02024-1) — the empirical headwinds.

### Optional (foundations, context, and color)
- [Licklider (1960)](https://groups.csail.mit.edu/medg/people/psz/Licklider.html), [Engelbart (1962)](https://www.dougengelbart.org/pubs/augment-3906.html), [Illich (1973)](https://en.wikipedia.org/wiki/Tools_for_Conviviality), [Matuschak & Nielsen (2019)](https://numinous.productions/ttft/) — the augmentation/tools-for-thought lineage (claims G/H).
- [Clark & Chalmers (1998), Extended Mind](https://philpapers.org/rec/FAREMF) and [Multiple Realizability (SEP)](https://plato.stanford.edu/entries/multiple-realizability/) — claim H's philosophy.
- [Sengers et al. (2005), Reflective Design](https://dl.acm.org/doi/10.1145/1094562.1094569), [Tolmie et al. (2002), Unremarkable Computing](https://www.dourish.com/classes/readings/Tolmie-UnremarkableComputing.pdf), [King (1993), Guide on the Side](https://www.tandfonline.com/doi/abs/10.1080/87567555.1993.9926781), [Weizenbaum (1966), ELIZA](https://en.wikipedia.org/wiki/ELIZA_effect), [Bai et al. (2022), Constitutional AI](https://arxiv.org/abs/2212.08073), [Leelawong & Biswas (2008), Betty's Brain](https://en.wikipedia.org/wiki/Betty's_Brain) — supporting context across D, B, I, and the "teachable/fallible agent" idea.
- Recent "AI as provocateur" work, if J interests you behaviorally: [domain-specific GenAI provocations for critical thinking (2026)](https://arxiv.org/pdf/2603.19975); [AI-mediated devil's advocate (2025)](https://arxiv.org/pdf/2502.06251).

---

## Verification notes (honesty about limits)

- **Independently re-verified this session via search** (title, authors, venue, link all confirmed): Hallnäs & Redström 2001; Sengers et al. 2005; Weiser & Brown 1996; Tolmie et al. 2002; Cox et al. 2016; Kirschner/Sweller/Clark 2006; Hmelo-Silver et al. 2007; Koedinger & Aleven 2007; Sinha & Kapur 2021; Warshauer 2015; King 1993; Papert/constructionism; Leelawong & Biswas 2008; Perez et al. 2022; Sharma et al. 2023; BASIL 2025; Anthropic "Claude's Character" 2024; Bai et al. 2022; Anthropic Agent Skills 2025; Bastani et al. 2024/2025; Lee et al. CHI 2025; Risko & Gilbert 2016; Clark & Chalmers 1998; Wilson et al. 2014; Baird et al. 2012; Licklider 1960; Engelbart 1962; Illich 1973; Matuschak & Nielsen 2019; Lee & See 2004; Bickmore & Picard 2005; Vaccaro et al. 2024; Buçinca et al. 2021; Gnewuch et al. 2018 & 2022; Nielsen progressive disclosure; multiple realizability (SEP); Aboodi 2025.
- **Previously named from canonical knowledge and now independently re-verified (title, authors, year, venue, working link all confirmed):** Hutchins, *Cognition in the Wild* (MIT Press, 1995); Bush, "As We May Think" (*The Atlantic*, July 1945); Rheingold, *Tools for Thought* (Simon & Schuster, 1985; rev. MIT Press, 2000); Wood, Bruner & Ross (1976), "The Role of Tutoring in Problem Solving," *Journal of Child Psychology and Psychiatry* 17(2), 89–100 (doi:10.1111/j.1469-7610.1976.tb00381.x); Vygotsky, *Mind in Society* (Harvard University Press, 1978) for the ZPD; Schön, *The Reflective Practitioner* (Basic Books, 1983); Reeves & Nass, *The Media Equation* (CSLI / Cambridge University Press, 1996); Mann & Cadman (2014), "Does Being Bored Make Us More Creative?," *Creativity Research Journal* 26(2), 165–173; Wu, *The Attention Merchants* (Knopf, 2016); Simon (1971), "Designing Organizations for an Information-Rich World," in Greenberger (ed.), *Computers, Communications, and the Public Interest* (Johns Hopkins Press) — the source of "a wealth of information creates a poverty of attention." Two bibliographic notes: some databases transpose the Wood/Bruner/Ross journal as "Journal of Child Psychiatry and Psychology," but the DOI-confirmed name is *Journal of Child Psychology and Psychiatry* (as above); and the Aboodi (2025) piece cited in §4 carries the verbatim title "The Worrisome Potential of Outsourcing Critical Thinking to Artificial Intelligence" (*Educational Theory*, doi:10.1111/edth.70037).
- **Lower-confidence / non-peer-reviewed sourcing, flagged in-text:** the specific claim that Khanmigo's sharpest complaints come from K–5 users who want help and get questions comes from industry commentary, not a controlled study; treat it as a credible signal, not evidence.
- **Search engine note:** web search here is US-indexed and returns a mix of primary sources and secondary summaries; I prioritised primary venues (journals, arXiv, conference proceedings, the labs' own posts) for every load-bearing claim.
