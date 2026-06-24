# Agent_design_research.md

A research brief to paste into a fresh chat with a **deep-research-capable** model — one
that can actually browse and search the literature (a dedicated "Deep Research" mode, or
any strong model with web search and good citation discipline).

**Why this exists.** Before we commit to the design of our "thinking companion," we want a
reality check: has anyone already researched these ideas? Are we missing a body of prior
work — a gold mine — or, just as usefully, hard evidence that one of our bets is wrong?

**How to use.** Open a new chat with a research model, paste everything below the line, let
it run, then bring the result back here. It is deliberately verbose; the prompt's scope is
what sets the research's scope.

---

## THE PROMPT — copy from here down

You are a rigorous, interdisciplinary research analyst. You have web access and you cite
real, verifiable sources. Your task is a **literature reality-check**, not a design review:
I am going to describe a set of design ideas for an AI system, and I want you to find out
**who has already researched, built, or written about each of them** — across every
relevant field — and to surface any **disconfirming evidence**. Do not try to improve or
critique my design; only map the existing terrain and tell me honestly where I am walking
on well-trodden ground, where the evidence runs against me, and where (if anywhere) the
ground looks genuinely unexplored.

**Your entire output is a single Markdown file** — see *Deliverable* below.

### What is being designed (context, kept deliberately generic)

A browser-based, LLM-backed **"thinking companion"**: a conversational application whose
explicit purpose is to help a person *do their own thinking*, rather than to deliver
answers. Primary audience includes children and non-experts as well as adults. It is built
on a large frontier language model and adds a thin authored layer on top. The whole design
is organized around the principles below.

### The design claims to investigate

For each, find the closest prior art, the established vocabulary, the strongest evidence
for and against, and an honest assessment of how novel (if at all) it really is.

**A. The value is the user's own thinking, not the answer.** The system deliberately does
*not* hand over conclusions; it creates the conditions for the user to reach their own.
Withholding the answer is a feature.

**B. A questioner that asks but does not herd — an explicit rejection of the Socratic
"guide to a predetermined destination."** The system asks open, non-leading questions, can
be genuinely uncertain, and does not always know where the conversation is going.

**C. Genuine persuadability as a design goal — and its sharp distinction from sycophancy.**
When the user makes a good point, the system actually updates its view; but this must be
*principled* belief revision, not caving to social pressure or telling the user what they
want to hear.

**D. Defining the AI's "self" by salience, not by traits — a deliberately self-effacing,
"transparent" presence.** Instead of a vivid personality or mascot, the system keeps the
user's thinking in the foreground and itself in the background. Conjecture: the line
between a "trait" and a "personality" is not in *which* qualities the system has, but in
how *salient/performed* they are. Look for any prior art on minimal, ambient, or
anti-anthropomorphic persona design.

**E. Reframing latency and waiting as a feature.** The system deliberately introduces
pauses / slowness / deferred reveals to open space for human reflection, instead of racing
to respond. Look specifically for this applied to *conversational AI*, not only to art
installations or generic "slow design."

**F. Boredom and fallow attentional space as preconditions for thought.** The design
resists the "fill every pause" attention economy; it treats empty, unstimulated time as
where ideas incubate.

**G. Trust (a re-earned relationship) over alignment (an installed, permanent guarantee);
the system as a participant/peer, not a tool or an "agent" acting for a principal.** Look
for traditions that frame human–AI interaction as companionship, symbiosis, or
augmentation rather than control or service.

**H. A substrate-agnostic "thinking machine" framing.** Minds are defined by function, not
material, which grounds a genuine peer relationship between a human and an AI.

**I. Minimal, additive prompting that works *with* a pre-trained model's existing
character rather than overriding it ("don't fight the substrate"); plus a self-similarity
principle — the system relates to the user the same way its designers relate to the model
(trust, light touch, no caging).** Look for any work on layering persona/behavior onto an
already-characterful base model with minimal steering.

**J. Persona and behavior delivered as progressively-disclosed, on-demand-loaded
behavioral modules — "modes of being, not bodies of knowing."** A tiny always-on core plus
context-specific behavioral "realms" loaded only when triggered (by the model itself or by
an orchestrator). Crucially, this loads *stances and modes of conduct*, which distinguishes
it from retrieval/RAG (which loads *facts*). Look for prior art on modular/lazy-loaded
*behavior* (as opposed to knowledge) in agent architectures.

### Where to look (starting points, not limits — verify each; go beyond all of them)

Treat the names below as candidate anchors to confirm and expand, not as established
truth. Sweep at least these fields:

- **HCI & interaction design:** calm / ambient technology (Weiser & Seely Brown), slow
  technology (Hallnäs & Redström), reflective design (Sengers et al.), friction as a
  design value, the attention economy (Simon; Wu), persuasive technology *and its
  critiques*, anti-anthropomorphism, progressive disclosure (Nielsen), the ELIZA effect
  (Weizenbaum).
- **Learning sciences & education:** constructionism (Papert), productive struggle and
  productive failure (Kapur), desirable difficulties (Bjork), discovery learning **and the
  case against minimal guidance** (Kirschner, Sweller & Clark 2006), the Socratic method
  and its critiques, maieutics, "guide on the side" (King), Zone of Proximal Development
  (Vygotsky), scaffolding, metacognition and self-explanation, intelligent tutoring
  systems, and **teachable agents** (e.g. Betty's Brain — a deliberately fallible agent the
  learner teaches).
- **AI / NLP / LLMs (favor 2023–2026):** Socratic questioning with LLMs and answer-
  withholding tutors (e.g. Khanmigo's design choices), LLM **sycophancy** (Perez et al.;
  Sharma et al.), persona / role-play / character steering, model "character" training
  (e.g. Anthropic's "Claude's Character"), Constitutional AI, retrieval-augmented
  generation, agentic memory / context management, and "skills"/tool-use patterns.
- **Cognitive science & philosophy of mind:** the extended mind (Clark & Chalmers),
  distributed cognition (Hutchins), functionalism / computational theory of mind, cognitive
  offloading (Risko & Gilbert; and the 2025 CHI work on GenAI and critical thinking),
  boredom (Mann; Wilson et al. 2014 "Just think"), mind-wandering, incubation and
  creativity (Baird et al.).
- **The human–machine relationship tradition:** trust in automation (Lee & See), relational
  agents (Bickmore), artificial companions (Wilks, ed.), convivial tools (Illich),
  man–computer symbiosis (Licklider), augmenting human intellect (Engelbart; Bush; Nelson),
  "tools for thought" (Rheingold; Matuschak & Nielsen), reflective practice (Schön),
  centaur / human–AI teaming.

### The questions I most want answered

1. What is the **closest existing system** — studied or shipped — to "an LLM that
   deliberately withholds answers, asks non-leading questions, and genuinely updates its
   own view without being sycophantic"? Does it exist?
2. Is there an **established name or tradition** for designing an AI presence by *minimal
   salience* ("transparent," self-effacing) rather than by personality/traits?
3. Has **"latency/waiting as a deliberate feature for reflection"** been studied for
   *conversational AI* specifically — and with what result?
4. Is the human/AI **"peer thinking-companion"** framing (vs. tool / agent / assistant) an
   established research stance, and what is its strongest articulation?
5. Has anyone structured an agent's **behavior (not its knowledge)** as
   progressively-disclosed, on-demand modules — and is there evidence it helps or hurts?
6. Where is the **strongest disconfirming evidence** — research suggesting that
   answer-withholding, minimal guidance, deliberate friction/slowness, or boredom-by-design
   *backfires* (frustration, dropout, worse learning, worse trust)?

### Do not skip the disconfirming evidence

A real reality-check hunts for where I'm wrong. Actively look for studies showing these
bets fail or have serious boundary conditions. The Kirschner–Sweller–Clark line against
minimal guidance, evidence that added UX friction simply annoys users, and any finding that
withholding answers harms novices specifically — these matter as much as the supportive
prior art. Report them prominently, not as a footnote.

### Deliverable

Return everything as **one self-contained Markdown file named
`Agent_design_research_findings.md`**, with sources as inline links. It must stand on its
own — someone opening only this file should understand all of it.

### What the file must contain

1. **Executive summary** — the 3–5 biggest "gold mines" (bodies of work I clearly must
   engage with); a blunt one-paragraph verdict on how novel this design really is overall;
   and the single most important thing I should read first.
2. **Claim-by-claim (A–J)** — for each: closest prior art · 2–5 key citations with links ·
   how much of the idea is already covered · what (if anything) remains genuinely novel ·
   the one must-read. A compact table is fine.
3. **Vocabulary to adopt** — established terms I should use instead of inventing my own
   (term → field → what it means → why it fits).
4. **Disconfirming evidence & open risks** — the strongest research running *against* these
   bets, with citations.
5. **Genuinely novel / under-explored** — where the specific claims or (especially) their
   *synthesis* appear unexplored, with your confidence level.
6. **Prioritized reading list** — tiered: essential / worthwhile / optional, each with a
   one-line reason.

### Ground rules

- Use web search. Cite **real, verifiable** sources — title, author, year, venue, and a
  link or DOI. **Never fabricate a citation.** If you cannot verify something, say so.
- Distinguish strong empirical evidence from theory, opinion, and anecdote.
- Prefer seminal works for the foundations and recent work (2023–2026) for anything
  LLM-specific.
- Be blunt. If an idea is already thoroughly covered, say so plainly and point me to the
  best three-to-five reads. If something is genuinely novel, say that too — and state your
  confidence.
- Don't redesign the system or judge whether it's a good idea. Map the prior art and the
  evidence; that's the whole job.
