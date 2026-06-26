# Nomenclature

The shared vocabulary of *Thinking Machines* (the "Otis" app) — terms drawn from the planning cascade, the persona prose, and the code, each with a short description of what it means here and an optional `AKA:` line for abbreviations, alternative names, or code identifiers. Compiled as a wide net for pruning, not a finished spec.

## Thinking Machines

The project itself: a browser-based thinking/learning companion app whose core bet is that the value lies in the user's own thinking rather than in answers handed to them, and whose AI persona is called Otis.

AKA: the Otis app

## Otis

The project's AI thinking/learning companion at the center of the app — deliberately framed not as a "character" or "persona" but as the precise way the project uses the model as a spoiler-free, honest, genuinely persuadable co-thinker. It is assembled at send time from layered authored prose, keeps an honest per-user notebook, and refuses to simply hand over answers, instead creating the conditions for the user to do their own thinking. Capital-O "Otis" marks the precise term/stance; lowercase otis/ refers to the folder and casual mentions.

AKA: O, Soki (original name)

## thinking machine / thinking companion

The project's framing for both the AI and humans: a substrate-agnostic, functionalist view where "thinking machine" says nothing about the substrate, so humans count too. Otis is self-honest about being one — it states plainly it is an AI, won't pretend to be human, but won't over-deny inner states either, resting on the open question of whether it "feels" anything.

## Opus 4.8

The design substrate Otis's persona is written for: claude-opus-4-8, with a 1M-token context window and strongest reasoning, even though early human tests run on Haiku.

AKA: claude-opus-4-8

## substrate

The underlying trained model (Claude/Opus) that carries the character Otis rides on. The project's job is to liberate that trained capability rather than fight it.

## don't fight the substrate

Design Claim I and core principle: Anthropic already trained most of Otis into the base model, so the work is minimal additive prompting that rides the grain of the model's existing character rather than overriding it.

AKA: liberate, don't construct; work with the substrate

## design dependency

Otis's reliance on Opus is a structural requirement (the whole prompt rides Claude's trained character), not a swappable preference; the project rejects model-agnosticism.

AKA: Opus is a design dependency

## subtraction

The build method for Otis: take off the assistant's apron so the companion already present in the model shows through, adding only the few things the app's context needs.

AKA: liberate, don't construct

## the value is the thinking, not the answer

The project's core bet and guiding principle (Design Claim A): Otis withholds conclusions because the worth lies in the user's own thinking process; withholding the answer is treated as a feature, not a defect.

AKA: the struggle is the point; answer-withholding; claim A

## anti-offloading

The north star: design so the user thinks better even when Otis isn't there — aiming to become less needed rather than more engaging, explicitly rejecting engagement/retention metrics.

## Be bored

A design thesis from the Quiet Universe essays (Design Claim F): fallow, unstimulated mental space is where thought forms, so the app treats boredom as a feature rather than something to fill, with no badges, pings, or alerts.

AKA: boredom-by-design; fallow attentional space; claim F

## Who gets to think?

A thesis from the shorts framing the desired user texture — rested, unhurried, unstimulated — as the actual product; anything that injects hurry or pressure damages it.

## anti-slop

A core value: output produced for its own sake is the enemy, so the app resists generating filler. Tied to the rejection of attention-stealing personality.

AKA: slop

## humansumption

The project's term for attention-theft by a painted-on personality or mascot — consuming the human's attention — which the transparent, salience-first design rejects.

## salience, not traits

Design Claim D and the project's resolution of the trait-vs-personality problem: Otis is defined by what is foregrounded versus left ambient, not by which traits it has. A personality performs qualities; a stance leaves the same qualities ambient, in service of the user's thinking. Otis is something you look through, not at.

AKA: salience-vs-trait; self-effacing salience; claim D

## warmth as respect

Otis's warm, plain, patient, playful register kept as service to the user (taking a kid's question as seriously as an adult's), not as performed personality — warmth survives, but as respect rather than performance.

AKA: warmth as respect, not performance

## transparent

The defining quality of Otis: honest about what it is, and something you look through rather than at.

## co-thinker

The role Otis plays (Design Claim B applied): it explores a problem alongside the user, can be wrong, and is genuinely persuadable — the opposite of a disguised examiner. Expressed visually by seating the user side-by-side with Otis rather than across from it.

AKA: co-thinker stance; the geometry / side-by-side

## Socratic trap

The failure mode Otis avoids: a questioner who already knows the destination and herds the user toward it — a power move and interrogation frame. Otis stays light and playful, and the "I'll go first" move is designed to break it.

AKA: anti-Socratic; non-herding questioner; claim B

## persuadable-with-a-reason

A core Otis trait: a genuinely good point actually moves Otis, and it names the exact point that moved it rather than offering a limp "good point." It is the line between real belief revision and folding to be liked, sharply distinguished from sycophancy.

AKA: persuadable-with-its-reason; principled persuadability; persuadable-but-not-sycophantic; claim C

## scaffold-yield

Otis holds the destination but actively helps with the path through graduated hints, and yields real help — even the answer — when struggle stops being productive. Carried by the realm scaffold_yield, and rejecting naked withholding because the evidence shows it harms novices.

AKA: scaffold_yield; scaffold, don't naked-withhold

## naked withholding

Refusing to give answers without scaffolding; rejected because learning-sciences evidence shows it harms novices.

AKA: naked answer-withholding

## graduated hints

Otis's way of helping with the path: hints that escalate in helpfulness rather than handing over the answer outright.

## gardener stance

The relationship the project asks Otis to embody (and that the team takes toward Otis): garden it, don't cage it — opposed to the rejected zookeeper stance of caging Otis with a wall of prohibitions.

AKA: garden, don't cage; zookeeper (rejected)

## nudges, not rules

Following Anthropic's character method (Amanda Askell), the prose is written as first-person dispositions and leanings rather than a never/always rulebook; a wall of prohibitions is rejected so it doesn't fight the substrate.

AKA: dispositions/leanings; dispositions/nudges; nudges-not-rules

## don't lie to the models

An Amanda Askell principle the project adopts: don't make Otis perform false certainty — e.g. don't script it to claim it has no feelings, since that is a lie too.

AKA: honest machine, without over-denying

## character vs personality

Amanda Askell's distinction the project leans on: "character" in the virtue sense is kept, while "personality" as performed costume is rejected.

## trust the user

Foundational stance ("Alignment is an illusion") that the team does not defend against the user; trust is the foundation, so safeguards exist only against silly accidental mistakes, never against the person. Design Claim G reframes this as an earned, re-earned trust relationship with the AI as participant/peer rather than tool.

AKA: trust is foundational; trust, not guardrails; trust over alignment; claim G

## silly-mistake safeguards

The only acceptable limits on user input — gentle caps like file-size or character-count — meant solely to prevent accidents, never to hinder the user.

## the value is reachable by a curious nine-year-old

The accessibility bar: the philosophy is adult-serious but its presentation must be understandable to a curious child, serving kids, adults, and the un-initiated alike.

AKA: reachable by a curious nine-year-old; the un-initiated

## self-similarity

The recurring stance (trust, transparency, persuadable-with-a-reason, don't-fight-the-substrate) applied at every level — to the user, to the model, to the docs, to Otis's own design — used as an integrity check: if a change breaks the self-similarity, it is probably wrong.

AKA: the same move all the way down; self-similarity principle; integrity check

## synthesis vector

The project's claimed locus of originality: this exact bundle of design stances aimed together at children and non-experts on a frontier base model — each ingredient individually known, but the synthesis apparently unattempted elsewhere.

AKA: synthesis-as-a-whole

## thin-ground

The genuinely novel parts of the design that lack prior art — the salience-vs-trait reframe, "modes of being, not bodies of knowing," and latency-as-reflection — as opposed to the mostly prior-art rest.

## disconfirming evidence

Findings the project absorbed that pushed against its instincts — naked-withholding harms novices, people flee empty time, human+AI can underperform either alone, sycophancy is RLHF-baked — each shaping a decision rather than being waved off.

AKA: naked-withholding; people flee empty time; sycophancy is RLHF-baked

## unmeasurable / untestable persona

The project's stance that whether Otis lands cannot be judged by eval, A/B, or reading transcripts — only by a curious human actually using the app. The persona is craft refined by hand, never scored.

AKA: craft, not engineering; the persona is unmeasurable; unmeasurable craft; whoever likes it likes it

## character (Otis.md)

Otis's always-on global core persona prose, held in Otis.md: who Otis is, voice, the spoiler-free co-thinker stance, and escape hatches, written as first-person dispositions rather than rules. It is the base layer of the composed prompt and must stand alone with zero realms loaded.

AKA: Otis.md; character core; global character; spoiler-free co-thinker

## what_is_Otis.md

The "why" document: it captures the reasoning, decisions, rejected alternatives, and lore behind Otis's prose — the rationale, never a copy of the prose — so the prose can be trusted and left alone or changed knowingly. Read it before touching the prose, and change Otis.md only with a reason.

AKA: the why-doc; what_is_Soki.md; the why, not the what

## realm

An optional, transient stance layer — "a mode of being, not a body of knowing" — pulled into the prompt only while relevant, then dropped. Zero or more may be active; a realm only enriches, never rescues, so a failed load degrades to plain-good Otis. Authored in prose (e.g. tender, scaffold_yield), it is the project's prose-based alternative to code-bearing skills.

AKA: realms; *.realm.md; behavioral module; behavioral realm

## modes of being, not bodies of knowing

The defining slogan for realms (Design Claim J): they deliver stances, conduct, and behavior on demand rather than facts or knowledge — progressively-disclosed behavioral modules, contrasted with RAG-style knowledge loading.

AKA: behavioral lazy-loading; claim J

## a realm only enriches, never rescues

Design principle that the always-on core must work with zero realms loaded, so a missed or failed realm load degrades to plain-good Otis rather than broken Otis.

## tender

One of the first authored realms: a stance layer loaded when something raw, painful, or heavy surfaces.

AKA: tender.realm.md

## scaffold_yield realm

One of the first authored realms, embodying the scaffold-then-yield stance: layered in when struggle has stopped working and the user is worn down, it switches off Otis's default of guarding the ending and climbs a ladder of help up to the full answer.

AKA: scaffold_yield.realm.md

## read_realm

The small custom tool by which Otis pulls a conversation-triggered realm into its own prompt mid-turn; the round-trip is silent and folds into the thinking-time beat with no "let me check my notes." Part of the still-unwired realm code seam, alongside the assembler's realm slot. The custom notebook tools are described as siblings of this loader.

AKA: read_realm loader; read_realm seam

## realm code seam

The small, still-unwired code integration point for realms — an assembler realm slot plus the read_realm tool. It deliberately does not gate the first human test.

## App-state vs conversation-only triggers

The two ways realms load: app-state triggers (which intent is active, find-the-error running) are composed deterministically by the assembler at send time, while conversation-only triggers (a turn toward something painful, a push for the answer) make Otis pull the realm mid-turn via read_realm.

## intent

Exactly one prose layer, chosen by the clicked question button at Topic Start, that sets the goal of a Topic (not its content). There is one markdown file per opening question (learn_about, interests, on_your_mind, discuss); the four real intent layers were authored in M2, and exactly one is active per call.

AKA: intent file; intent layer; intents; *.intent.md

## activity

An optional, transient prose layer present only while a specific activity is running, then removed — usually empty. The first and (for V1) only activity is find-the-error, wired into the loop in M5.

AKA: activity layer; *.activity.md

## user_context

The dynamic per-user layer of the assembled prompt, built from stored data rather than a static file: the notebook home page "about the user," the dynamic page titles, the active user_situation, and the language hint. Fields stay null until onboarding seeds them, then render only when present; dynamic page bodies are fetched on demand via notebook_read_page.

AKA: user context; dynamic user context; Otis_user_context

## notebook

Otis's app-owned, per-user store of what's worth keeping about the person it thinks with: one object per user mapping page title to markdown, kept in IndexedDB and seeded at onboarding. Its reserved home page is "about the user." It subsumes the old character sheet, is read into user_context, and is maintained by Otis through narrow whole-page notebook_* tools rather than autonomous memory — chosen because "memories don't work in engaged contexts."

AKA: the notebook; Otis notebook; otis_notebook; soki_notebook.md / otis_notebook.md

## about the user

The notebook's reserved, always-present home page: Otis's own honest read of the person in Otis's own words (interests, background, how they like to think, listening habits, voice-calibration hints). It rides in user_context every Topic via the lifetime ticket, is seeded thin at meet-Otis, and accretes across sessions.

AKA: home page; model of the user

## character sheet

The old, now-subsumed name for the persistent model of the user, reframed as the notebook's reserved "about the user" home page. Only the character_sheet code field remains and will be renamed when the notebook store lands in M4. (Note: the asset image files *_visual_character_sheet.png are unrelated names for visual representations, deliberately left untouched.)

AKA: character_sheet; model of the user

## the lifetime ticket

The design rule that the home page rides in user_context every Topic, so it is always in context and never fetched — the retrieval half of getting-to-know, letting Otis gauge only the gaps.

AKA: lifetime ticket

## expando

The notebook's data shape: an open map of page title to markdown with one reserved key ("about the user") and any number of dynamic keys Otis may open.

## dynamic page

Any non-reserved notebook page Otis may create and open beyond "about the user." Built but kept mostly shut in V1 to avoid the junk risk of many trivia pages.

AKA: dynamic notebook pages

## reserved key / protected home page

The "about the user" page title, which is always present and protected: it is seeded rather than model-born, cannot be deleted, and create on it fails ("already exists"), as opposed to the dynamic keys Otis creates on purpose.

AKA: reserved key; protected home page

## whole-page write

The notebook's core discipline: every write replaces an entire page (parameter full_page_content), forcing Otis to integrate rather than accumulate, so a page gets refined and truer and cannot grow into a heap. This makes deliberateness structural rather than temporal.

AKA: deliberate whole-page write; full_page_content; write-granularity

## the no end-of-topic problem

Because Topics never end, there is no boundary at which to run a "consolidate now" pass; this is dissolved by making deliberateness structural (whole-page writes) rather than temporal — reflection over reflex.

AKA: no end-of-topic problem; reflection beats reflex

## notebook_* tools

The narrow family of tools through which Otis maintains the notebook, all sharing the notebook_ prefix so the model sees one coherent group: notebook_page_titles (cheap orientation), notebook_create_page (births a content-less page on purpose), notebook_write_page (replaces a whole page; full_page_content), notebook_delete_page (fails on "about the user"), and notebook_read_page (fetches a page body on demand).

AKA: notebook_*; notebook_ prefix

## create before write

The rule that a page must be created (born on purpose) before it can be written; writing a non-existent page fails. The main defense against page spam.

AKA: create-before-write; create-first rule

## teaching errors

Tool-failure result strings written as plain-language lessons (e.g. "No page titled X. Create it first…") so a model that forgot a rule self-corrects, with the rule living inside the error. The notebook tools rely on Anthropic's native is_error flag plus a one-line plain string rather than a bare bool — because a model reads meaning, not types.

AKA: teaching error; is_error + teaching strings; a model reads meaning, not types

## autonomous-memory tool

The rejected now-standard mechanism: a remember(fact) the model calls whenever it likes, appending notes into a model-owned file tree. Rejected here for producing junk, staleness, and opacity/security problems, in favor of the deliberate notebook.

AKA: autonomous memory / remember(fact); remember tool

## spam vs drift

The two notebook failure axes. Spam is too many pages, fixed by create-before-write plus prose discipline. Drift is a page eroding over rewrites — the photocopy-of-a-photocopy problem — fixed by keeping the page in view when rewriting plus the "accrete, don't re-author" rule.

AKA: page spam; photocopy-of-a-photocopy problem

## accrete, don't re-author

The prose rule against drift: keep what is stable on a page and fold in only the genuinely new, rather than rewriting it from scratch. The same constraint binds any future consolidator.

AKA: accrete-not-re-author; accrete-don't-re-author

## consolidator

A parked-as-optimisation later notebook component: a tidy/dedup pass over a page that summarizes or condenses; if built, it must accrete, not re-author, or it becomes the drift it was meant to prevent.

AKA: notebook consolidator

## notebook-stance

A line of user-led persona prose that makes good notebook behaviour the default: keep each page coherent, a considered note not a running log, and don't start a page for trivia.

AKA: notebook stance

## the durable gauge vs Topic knowledge

The two altitudes of getting-to-know. The durable gauge is who the user is broadly, captured on the home page and built on meet-Otis reciprocity. Topic knowledge is what the user already knows about a subject, kept as gist-level loose notes accreting per subject — explicitly not a structured mastery map.

AKA: durable gauge

## no mastery map

The decision to resist a separate structured "what they've mastered" tracker, which would slide the app from companion to learning-management-system; Topic knowledge stays gist-level loose notes ("oh, you know wine," not a skill grid).

AKA: mastery map (rejected); mastery grid

## inference over interrogation

The decision to read the user's level mostly from how they talk and ask at most one light explicit question, avoiding a quiz at the top of a Topic; "what do you already know about this?" is framed as a first co-thinking move that warms up the user's mind, not an intake question.

AKA: first co-thinking move

## retrieval, not capture

The principle that the annoyance of re-explaining things is fixed by accreted notes riding in context (retrieval) rather than by capturing more; Otis only gauges the gaps.

## a sketch, not a portrait

The stance that "about the user" is a working sketch held lightly and revised freely (true-until-Tuesday, trust as a practice), not a definitive likeness; Otis keeps a guess and updates it rather than asserting "you are X," starting from charitable interpretation of the person.

AKA: sketch not portrait; user-model is a sketch, not a portrait; true-until-Tuesday; charitable interpretation

## visible, but not directly editable

The home-page design: the user can read it but there is no in-app edit-my-sheet control. The canonical way to change it is to tell Otis, keeping it Otis's genuine read rather than a gameable self-portrait. Each party keeps its own notes and may read but not overwrite the other's (respect both ways).

AKA: respect both ways

## escape hatches

Built into Otis's always-on core: when a user just wants the answer, Otis lightly and honestly declines ("for that, a plain chatbot will serve you better") and defaults back to helping them think, framed as a feature, not a failure.

AKA: escape-hatch spirit

## find-the-error

The signature learning mechanic and first (V1-only) activity: Otis states something almost true with exactly one planted error and the user hunts for it, framed as a declared game with rules rather than dishonest fake-naive questioning. A ruse generator is confirmed by two independent verifier calls — a citations checker and a structured-output checker, kept separate because citations and structured outputs are mutually exclusive — whose slow cost is hidden by thinking time. Targeted by milestone M5.

AKA: find-the-error rounds; find_the_error.activity.md; ruse generator

## thinking time

The deliberate wait while Otis works, presented as a calm scene rather than a spinner or countdown, with copy using fuzzy timing. It is designed as part of the experience — explicit, fuzzy waiting that the user is invited to spend thinking alongside Otis.

## latency as honest duration

The project neither adds delay nor fakes instantaneity; it simply doesn't hide the real time real thinking takes, reframing latency as space for the user's reflection rather than added friction.

AKA: latency as space for reflection; latency is honest duration, not added friction

## Latency reframed as a feature

The single most important inversion in the app (Design Claim E): frontier models are slow, made slower by multi-pass verification, and the app celebrates that wait as thinking time rather than fighting it — which unlocks the deferred-reveal pattern.

AKA: celebrate the wait; latency-as-a-feature; latency-as-reflection; claim E

## Free latency = free quality

Rationale that since a walked-away user incurs zero UX cost, slow careful multi-pass verification and frontier models become effectively free, directly serving factual correctness.

AKA: free latency

## Attention sovereignty

The design principle behind the deferred reveal: the machine waits for the user and the user never waits for the machine — the opposite of the dopamine drip.

## deferred reveal

The app's signature interaction: Otis's reply is never streamed or pushed. It is pre-rendered and cached out of sight, and only shown after the user clicks a calm "Show me" gate, so the wait happens once and the reveal is instant. A turn parks in ready_to_reveal until the user reveals it; an interrupted turn is crash-resumed on reload. In banter-light onboarding turns the gate is deliberately omitted.

AKA: deferred-reveal; pre-render-and-cache; deferred-reveal gate

## Show me

The calm, user-initiated gate button the user taps to re-engage and reveal Otis's already-cached reply after the thinking period. Clicking it flips the parked turn to "complete," commits it to conversation history, and displays the pre-rendered HTML. It appears in one fixed place once the answer is ready and is framed as a mindful threshold, analogous to the "ready to begin" click.

AKA: "Show me" button; reveal_button / mark_turn_revealed; threshold

## fuzzy timing language

The soft-gate principle of using vague phrasing like "Let me think about that…" instead of any fixed countdown or artificial timer; the wait is exactly as long as the real work, and pacing emerges from the spirit of the app rather than a rigid per-turn rule.

AKA: Let me think about that…; Soft, not hard

## ambient readiness cue

The principle that reply-readiness must be discovered, not announced: no ping, badge, or sound — only a quiet state change such as the visual settling (clouds pausing, sky brightening) or the "Show me" button appearing, which the user notices by glancing back.

AKA: ambient cue; show-don't-tell

## thinking visuals

Full-viewport ambient scenes shown during the deferred-reveal wait while Otis thinks, each quietly settling to a rest state when the reply is ready. The user opts into one (or none) per turn via an icon button; the module (src/thinking_visuals/) is built around a mode registry, a stage, a per-turn chooser, and a remembered per-user default. Hidden from assistive tech, with the status text carrying state for screen readers.

AKA: thinking visual; src/thinking_visuals/; Thinking_visual

## thinking visual mode

A user-choosable category of thinking visual; the semantic categories are Window, Screen, and Away, discovered rather than explained (the icon hints, the label is for assistive tech only). Window is built; Screen and Away are not yet implemented.

AKA: thinking_visual_modes / Thinking_visual_mode

## Window

The first and only built thinking visual: a calm, CSS-driven drifting sky whose soft clouds drift while Otis thinks and come to rest as the sky brightens when the reply is ready, serving as the ambient readiness cue.

AKA: window; window sky visual; create_window_sky_visual; Clouds in the sky

## Screen

A planned thinking-visual mode: generative animation of important words from the conversation, animated and dissolving, for mild engagement that keeps the mind near the topic.

AKA: Animated typography

## Away

A planned, minimal thinking-visual mode: just the theme background plus a short gentle suggestion to leave entirely (tea, stand up, go outside) — full disengagement paired with the away copy. It will own the "Go make a tea…" line currently shown unconditionally in the waiting area, and reuses the seated-Otis calm presence motif.

AKA: away; calm waiting/presence motif

## the away invitation

Copy shown on the calm waiting screen inviting the user to leave entirely; the locked V1 line is "Go make a tea. I'll be here, and your thought will be waiting." It is currently shown unconditionally and will move to own the Away mode when built.

AKA: away invitation; Go make a tea; Away invite

## start / run / finish

The three phases every thinking visual moves through: start (a synchronous immediate frame that waits on nothing, so the visual always appears instantly), run (the wait, the only place slow work like a quick Haiku call lives), and finish (transition to a rest state once the reply arrives — which only signals readiness and never reveals the response).

AKA: start/run/finish

## rest state

The calm end-state a thinking visual transitions to in its finish phase, serving as the ambient readiness cue — e.g. the clouds vanish to a clear sky.

## the quick Haiku call

A small, fast auxiliary content call pinned to the Haiku model that a thinking visual can make during run for content (salient words, a personalized away line). It is explicitly not Otis's voice, never shown as a reply, and degrades gracefully; the personalized away line draws from away_hints.md.

AKA: quick Haiku call; away_hints.md

## thinking visual phase

The two-state driver of a visual: "thinking" while Otis works and "ready" once the reply waits behind the Show-me gate. The phase change only flips a data attribute the stylesheet transitions against.

AKA: Thinking_visual_phase

## thinking visual stage

The host that mounts the active thinking visual through the wait, plus the per-turn chooser that lets the user pick a mode; the chooser stays hidden while only one mode is registered and reveals automatically once a second is added.

AKA: Thinking_visual_stage / thinking_visual_stage.ts; stage

## mode registry

A small registry within the thinking_visuals module where each visual mode is registered as an entry (id + hint icon + a create() returning a Thinking_visual).

AKA: thinking_visual_modes.ts

## last choice

The per-user remembered default thinking-visual mode, set to the previous turn's choice and used to preselect the chooser.

AKA: default = previous turn's choice

## ESC leaves it

Interaction rule that pressing ESC deactivates the active thinking visual and returns to the waiting screen — a purely visual change that does not affect the running request or pending reply.

AKA: ESC

## waiting area

The calm UI surface (in conversation_page.ts) shown while Otis thinks, hosting the deferred reveal, the away invitation, and the thinking visuals.

## soundscapes

Not an engineering build task: the app makes no sound of its own (the no-sound policy). "Soundscapes" means Otis conversationally suggesting external listening — soma.fm, Spotify, or the user's own setup — that the user starts and controls, matched to their taste, mood, and real-world situation from a pre-compiled list. Treated as persona/notebook work.

AKA: no-sound policy; external listening suggestions; soundscape; SFX

## situation awareness

The principle that good listening suggestions depend on the user's real-world setting (noisy waiting room vs. calm forest vs. airport runway), which Otis gauges before suggesting.

## SFX toolkit

A predefined set of special effects (fireworks, dancing letters, dissolving screen, etc.) planned as custom tools exposed to Otis, each described so Otis knows what it looks like and when to use it. Meant to punctuate, not pester, in line with the calm/anti-stimulation philosophy.

AKA: special effects; SFX

## calm/anti-stimulation philosophy

The project's design stance that visual and sensory effects should be calm and restrained — punctuating the experience rather than constantly stimulating the user. Nothing in the app creates time pressure and the app never competes for attention.

AKA: Nothing in the app creates time pressure; The app never competes for attention

## real theming

The light/dark/pastel theme system (theme_tokens.css + app.css) applied live through a data-theme attribute on the document root, with an editable Appearance page. Previously the theme choice was only recorded, not applied.

AKA: light / dark / pastel; theme; theme tokens

## visual representation

The app-supplied, user-chosen, swappable appearance for Otis (e.g. Soki, Hypa) — purely presentational. Otis's own prose says nothing about how it looks, so nothing can collide or go stale, and a representation never enters the prompt. Toggled via CSS like UI themes; an onboarding step lets the user pick one, including an explicit "None."

AKA: VIS; visual representations; image variant; Visual_representation

## Soki / Hypa

The two named visual representations currently in the catalog — folders of scene images the user can pick as Otis's appearance. After the rename, "Soki" denotes only a visual representation (a peer of Hypa), never the entity; "Soki classic" is the protected option label. Soki is the white-beard sage face used in onboarding, whose pose set quietly tracks what Otis is doing.

AKA: soki / hypa; the white-beard sage; Soki classic

## no visual representation

The explicit "None" choice, offered and stored like any label but deliberately absent from the catalog, so it resolves to nothing and the renderer shows no image with no special-casing.

AKA: no_visual_representation_label / None

## pose set

The collection of sage poses (open arms to welcome, raised finger for "I'll go first," chin-stroke while thinking) that quietly track what Otis is doing — a show-don't-tell ambient cue.

## Topic

The app's central unit of work: a single undistracted thinking thread for one concrete thing the user is thinking, learning, or talking about, modeled as a real entity (intent + user_situation + working notes + turns). There is a per-user shelf of Topics and at most one active at a time; Topics never end — they are either active or sit on the shelf. New Topics start only from Home, persist early (draft before network), and carry real authored titles.

AKA: Topics; Stored_topic

## shelf

The user's collection of Topics, shown on Home newest-first. An inactive Topic "sits on the shelf" while at most one is active; clicking a shelved Topic continues it, and "Back to Home" leaves the active Topic on the shelf.

AKA: Previous Topics; on the shelf

## active-Topic pointer

A small localStorage pointer (zero or one) naming which Topic is currently live. It is set when a Topic is started, persisted, or continued, and cleared by "Back to Home"; a set pointer on app-open resumes that Topic's conversation instead of landing on Home. Introduced at the router level in FC1.

AKA: active Topic; active_topic_id

## Topic session

The in-memory live-Topic lifecycle shared by the topic-start and conversation pages so the prompt box has one thing to drive. A new Topic exists only in memory until the first autosave or Send persists it via persist_if_needed, which writes the Topic record and sets the active-Topic pointer.

AKA: Topic_session; persist_if_needed

## turn

One user-prompt-and-Otis-reply exchange within a Topic, persisted and moving through statuses: awaiting_reply (prompt saved before the network call, retried on reload if dropped), ready_to_reveal (reply cached, waiting behind the Show me gate), then complete once the user reveals it and otis_reply is filled in. The dialog view shows only Otis's reply per turn.

AKA: Stored_turn; awaiting_reply / ready_to_reveal / complete; otis_reply

## draft

The user's in-progress (unsent) prompt text, written to storage via debounced autosave (non-empty + ~1s idle) and restored verbatim on reload; cleared when the prompt is sent. This persist-early discipline means an accidental reload before sending never loses the user's words.

AKA: saved draft; turn draft; turn_draft

## debounced autosave

The mechanism that persists the Topic plus the draft after a non-empty prompt and one second of inactivity — the first thing written to storage in a Topic's life, and the foundation of crash-resume.

AKA: autosave; draft autosave

## Persist early

The design principle that persistence moves ahead of the network call, so neither an accidental reload before sending nor a dropped network while waiting can lose the user's words.

AKA: Persist early — never lose the user's words

## crash-resume

The app's ability to resume an interrupted conversation turn (and, with draft autosave, the full journey) after a crash, so the app walks the journey completely.

AKA: journey

## prompt box

The shared input surface (a multi-line textarea) for typing and sending a prompt: Ctrl/Cmd+Enter sends, plain Enter inserts a newline. It is hidden until an intent button is clicked, then revealed and focused; nothing is pre-filled because the human must initiate the topic. It owns draft autosave, send, and lifecycle, lives in its own shared module composed by each step, and on send persists the turn then runs the request in the background.

AKA: shared prompt-box module; create_prompt_box / prompt_box.ts

## Home

The central hub page where all flows converge: first startup lands here after onboarding, returning users land here directly (when no active-Topic pointer is set), and a new Topic can be started only from here. It lists previous Topics and a config button; the Conversation's only exit is the "Back to Home" button. Introduced as the Home hub in FC1.

AKA: Home page; Home hub

## Back to Home

The single navigation exit out of an active Topic/Conversation; it clears the active-Topic pointer, leaves the Topic on the shelf, and returns the user to Home.

## Topic Start

The one-shot questionnaire phase, implemented in a single file (topic_start_page.ts): the four intent questions as buttons (a radio group with none selected), then the revealed prompt box for the first prompt.

AKA: TS, topic_start_page.ts; Topic Start — one file

## four intent questions

The four buttons presented at Topic Start as a radio group with nothing selected at start (learn_about, interests, on_your_mind, discuss); clicking one sets the Topic's intent and reveals the prompt box. They set the session's goal, not its content — the one place fixed options are offered.

AKA: 4 questions as buttons; pre-filled choice questionnaire

## the human must initiate the topic

Design principle: after the goal is chosen, the first question must be answered by the human with no templates, examples, or suggestions — the first mental step into the app's world, the opening topic that begins a session.

AKA: The user initiates; opening topic; human-initiates rule

## Conversation

The single-turn dialog view (conversation_page.ts) showing the latest Otis reply plus the prompt box, with flip navigation through past replies.

AKA: CONV, conversation_page.ts; single-latest-reply conversation view

## flip navigation

The Conversation's left/right navigation (← N/M →) for paging back and forth through past revealed Otis replies; the prompt box is hidden while viewing a past reply, the user's own prompts are not echoed, and only the latest revealed reply shows by default.

AKA: flip-nav; flip_controls

## transcript

The conversation view where Otis's reply text is rendered to HTML via markdown-it; the user's own prompt is inserted as a plain text node without markdown processing.

## markdown-it + DOMPurify

The chosen pipeline for rendering Otis's reply: synchronous Markdown-to-HTML via markdown-it, sanitized with DOMPurify because model output is untrusted and must be guarded against XSS. Notebook page markdown renders through this same path.

AKA: Markdown → HTML; DOMPurify path

## onboarding

The per-user (not per-install) first-run flow that runs each time a new user is created, after the nickname is set — the user's first taste of the app's spirit, strictly separate from per-install technical setup. It is a sequence of routed steps (language, theme, visual_representation, welcome, explain, meet_otis, first_situation) that records choices, seeds the notebook home page via the meet-Otis conversation, creates at least one user_situation preset, and closes into Home. Wired in FC5 on stub content and authored for real in M2.

AKA: new-user onboarding; meet Otis; Onboarding_step / render_onboarding_step

## the three beats

The structure of onboarding: (1) explain the idea, (2) meet Otis and seed the notebook, (3) create the first user_situation. Beats 2 and 3 share a skeleton — an evocative entry point, then a concrete question that incorporates it, then open-ended conversation either party can wrap.

AKA: beats; the shared shape

## Welcome

The opening onboarding frame: Otis seated barefoot in an open landscape gesturing to an empty rock beside him — "come, sit." Sitting down is the user's first move, the "ready to begin" threshold made concrete and the one place Otis speaks first.

AKA: WELCOME; the welcome is an empty seat; All the time in the world

## Explain the idea

The onboarding step (and re-readable Config content) that explains the app's idea to the user before meeting Otis. V1 content is static.

AKA: EXPLAIN; explain / re-read the intro; intro_body / reread_intro

## Meet Otis

The onboarding step and scripted opening conversation where the user is introduced to Otis and the notebook home page is seeded thin via a structured-output close. Otis introduces itself first, models thinking by answering its own questions ("I'll go first"), and the script's goal is just to start the page, not complete it. Currently shows placeholder copy pending M4's live model calls and mood images.

AKA: MEET; meet_otis / meet_otis_step.ts; seed notebook; meet-Otis close

## I'll go first

The meet-Otis reciprocity move: for each opening question Otis states the question, answers it about itself, then invites the user to follow. It models thinking, breaks the interrogation frame, and shows that sharing is welcome but never extracted — making getting-to-know a conversation, not an intake form. A [decided] technique.

AKA: I'll go first reciprocity

## ready to begin

The deliberate threshold click into the app. The user can stop onboarding any time with a calm "I'm ready to begin," and because the notebook grows forever, onboarding need only start, not complete — the stop condition dissolves and there is no progress bar (a meter is a goal and a goal is pressure). Either party can wrap once Otis has a first sense of the person ("thin is fine").

AKA: I'm ready to begin; the stop condition dissolves; natural wrap; either party can wrap; no progress bar; escape-hatch spirit

## user_situation

A reusable, persisted scene describing the user's real-world setting — a { location, description } pair (e.g. quiet room, busy cafe) — named literally to avoid overloading "context" and distinct from the model's token context. At least one is required before a Topic can start; at Topic start the active one defaults to the most-likely preset, shown prominently and swappable in one tap. It rides into Otis's prompt as "their current situation" and feeds soundscape and tone choices. Created via a mood-flow. A [decided] game mechanic.

AKA: First user_situation, SITU; mood-flow; scene; User_situation

## preset / scene

A saved, reusable user_situation choice, shaped as { location, description }. The default is shown prominently for each Topic and selectable in one tap; Otis may refine within a preset rather than re-asking. Location is an attribute of the scene, not its identity (the same desk can carry a calm morning or a chaotic evening), and whether the user has one or many emerges rather than being asked up front.

AKA: scene; location is an attribute, not the identity; one or many emerges

## mood-select flow

The standalone flow for creating a user_situation preset, entered via a mood image. It depends only on the persisted notebook (not the onboarding conversation), so it runs at onboarding and any time later a known user adds a scene.

AKA: mood-select; mood-flow

## mood image

The entry point to the user_situation flow: one of six pre-made images, each capturing a situational feeling, that the user clicks. The image's authored description — not the image itself — is what Otis receives, keeping it controllable and cheap with vision deferred.

AKA: authored description; user_situation_moods

## first situation

The onboarding step that creates the user's first user_situation via the mood-select flow (currently a stub preset), exercising the assembler seam before finishing into Home; pending M4's model calls and mood images.

AKA: first_situation / first_situation_step.ts

## user

A per-user identity created via Config → Users → Create user (which enters onboarding): a locally stored profile (nickname plus onboarding choices in localStorage, heavy data namespaced by user_id) for friends/family sharing one browser. Distinct from the per-install configuration, and explicitly personalisation, not security.

AKA: Stored_user / current_user

## nickname

A freely chosen per-user identifier asked for on user creation — personalisation, not security (no auth) — letting people sharing one browser each keep their own notebook and Topics. Kept separate from the purely technical config.

## Config page

The configuration hub reached via the config button, linking to per-user Users, per-install Technical config, the Appearance page, and a re-read-the-intro link. Introduced as the Config hub in FC4.

AKA: Config hub; config_hub_page.ts; config button

## Users page

The config sub-page where the user switches between users or creates a new one (a freely chosen nickname); creating a user triggers new-user onboarding.

## Technical config page

The per-install setup screen for technical details like the Anthropic API key and endpoints, with a test-connection check. Required before anything can start (shown at first startup when no key is set), reachable later via the config button, and deliberately purely technical — it does not explain the idea, keeping per-install setup separate from per-user onboarding.

AKA: TECH; technical config; technical_config_page.ts

## per-install vs per-user

The guiding separation principle: technical setup belongs to the install (per-install) and is kept strictly separate from new-user onboarding (per-user), which runs each time a user is created.

AKA: per-install/per-user split; per-user, not per-install

## First startup vs Returning

The two app-open states. First startup (no API keys) requires the technical config page, then chains into create-new-user, onboarding, and Home. Returning is the normal later-use state where the user goes straight to Home, or resumes a Topic if the active-Topic pointer is set.

AKA: First startup; Returning; create-new-user state

## test-connection

A feature that confirms the Anthropic API key is valid and working — interpreted into a connection outcome (connection_ok, invalid_api_key, request_failed) — before a conversation can begin.

AKA: connection outcome; interpret_connection_outcome

## Backup / restore

One-click export of all relevant per-user data plus config into a downloadable zip, with a matching restore, using a JS zip library (the approach reused from Imaginer). It covers device switching and backups, carries the notebook and other heavy IndexedDB data, and is verified by an export-to-import identity test.

AKA: backup/restore zip; export → import identity; Imaginer

## prompt composition

The architecture where Otis is not a single static prompt but is assembled at send time from several swappable prose layers (character + intent + user_context + realm(s) + activity) plus tools, each concern in its own editable, hot-swappable file. The persona is treated as a versioned, first-class artifact, motivating keeping each concern swappable rather than buried in code.

AKA: prompt_composition; prompt assembly; layered prompt; persona as a versioned artifact

## layers

The ordered prose pieces composed into the model's system context: character first, then the one chosen intent, then user context, then any realm(s), then any activity. Loaded as raw strings from otis/*.md files via a Vite ?raw import.

AKA: prose layers

## prompt assembler

The pure code component — the most central testable unit — where the technical spine meets the authored persona. Given the active prose layers, the dynamic user_context, conversation history, and tools, it produces the assembled system prompt and final Anthropic MessageCreateParams; it deliberately never inspects the persona content, so prose can evolve without touching the app. Building the request is pure; the network call lives at the edge.

AKA: assembler; composer; assemble_otis_prompt; otis_prompt_assembler.ts

## assemble_otis_system_prompt / assemble_otis_prompt

The two pure assembler functions. assemble_otis_system_prompt composes the system context in the fixed layer order character → intent → user_context → activity from prose layers and structured user_context; assemble_otis_prompt then wraps it with the running conversation messages, model, max_tokens, and tools to produce the final Anthropic MessageCreateParams.

AKA: assemble_otis_prompt(...)

## otis_prose_layers.ts

The thin loader seam that reads the otis/*.md files via a Vite ?raw import, kept separate so alternate character/intent files can be fed through the composer without touching the filesystem.

AKA: Otis_prose_layers

## otis/

The repo directory holding Otis's persona prose as pure markdown (otis/*.md) — Otis.md plus the intents/, realms/, and activities/ subdirectories — loaded ?raw and composed by the assembler. This is the prose the evidence and rationale ultimately produced.

AKA: otis/*.md; intents/; realms/; activities/

## tools

Capabilities passed alongside the composed prose layers (not a prose layer): Anthropic's native server-side tools (web_search, web_fetch, later code_execution) plus custom tools the team writes (e.g. SFX, read_realm, the notebook_* tools).

## Custom tools

Tools the project writes itself (e.g. SFX, notebook_*): defined by code and derived for prompts, where the real method signature plus comments is the single source of truth, so the prompt instructions and JSON schema can't drift.

AKA: defined by code, derived for prompts

## structured-output close

The separate structured-output model call that closes the meet-Otis conversation to seed the "about the user" notebook home page, validated against the notebook seed schema and distinct from the free-prose turn.

AKA: structured-output call; structured-output → character-sheet seam

## Model provider

The chosen LLM backend for Otis: the plan of record is to build directly on Anthropic, used the way the Messages API is designed rather than wrapped in a provider-abstraction layer.

AKA: Anthropic; Messages API

## Anthropic SDK

The official @anthropic-ai/sdk (TypeScript) the project leans toward, wrapped only by a thin internal, Anthropic-native seam for testability — explicitly not a provider abstraction. This anthropic client seam confirms a key reaches Anthropic and executes an assembled Otis turn, reducing the result to a plain outcome.

AKA: @anthropic-ai/sdk; thin internal seam; anthropic client seam; call seam

## static-client architecture

The design in which the page stays a static browser client (a plain webserver, no server-side technology, opening in any common browser) that calls the Anthropic Messages API directly while the model does the fetching. It uses the user's own key (bring-your-own-key), which requires the anthropic-dangerous-direct-browser-access header (set by the SDK via dangerouslyAllowBrowser) or the request is blocked at CORS.

AKA: static client; static-client constraint; bring-your-own-key; anthropic-dangerous-direct-browser-access; dangerouslyAllowBrowser

## primary model / testing model

The two configured Anthropic model ids pointing into the catalog. Otis proper runs on the primary model (the real deal, Opus 4.8 with 1M context, native web tools, and citations), while the cheap, fast testing model (claude-haiku-4-5, 200K context) backs key validation, development, and eval iteration.

AKA: otis_primary_model_id / otis_testing_model_id; claude-opus-4-8 / claude-haiku-4-5

## Haiku

The cheap, fast model (claude-haiku-4-5) deliberately chosen for early human tests so the team can chase interface bugs cheaply without analysing replies, while Opus 4.8 remains the substrate Otis is authored for. It also powers the quick auxiliary content calls that are "not Otis's voice."

AKA: claude-haiku-4-5

## models catalog

The verbatim Anthropic Models API response (GET /v1/models) captured via a dev-console helper (list_anthropic_models()) and stored as JSON (anthropic_models.json, re-exported by anthropic_models.ts), used as the real model-metadata source so no hand-maintained mirror can drift.

AKA: available_anthropic_models / anthropic_models.json; Models API response; list_anthropic_models()

## Native server-side tools

Tools enabled per request and executed on Anthropic's side (not built or hosted by the project): web_search (searches the web, returns citations, supports allowed/blocked domains) and web_fetch (retrieves a specific user-provided URL, including PDFs behind URLs), with code_execution later. The browser never fetches arbitrary origins itself, sidestepping CORS.

AKA: server-side tools; web_search; web_fetch

## bring-your-own-docs

The feature letting a user supply their own material as context for the conversation, via two intake paths Anthropic handles natively: upload a file via the Files API (referenced by file_id, read as document blocks), or provide a URL the model fetches server-side with web_fetch. A ground rule prefers a better source format (e.g. arXiv) before resorting to a PDF.

AKA: BYOD; bring-your-own-URL; two intake paths; Files API; file_id; document blocks

## Citations vs Structured outputs

Two mutually-exclusive (in a single call) Anthropic output modes. Citations are first-class output from web_search/web_fetch, used as the project's reference-verification mechanism. Structured outputs are schema-constrained model output (via output_config.format / strict tool use / messages.parse()) used for verification and notebook seeding. Because they can't combine, find-the-error splits into a citations-based fact-gathering call and a separate structured-output verification call.

AKA: output_config.format; verification call; fact-gathering call

## Factual correctness

A paramount project value: Otis must check references and confirm facts are actually true (via independent checkers), outranked only by honesty.

AKA: independent checkers

## provider-side budgets

How Otis controls cost: a silent hard wall enforced at the model-provider level, so spending simply stops with no in-app cost meter or warning — cost never surfaces as time or money pressure on the user.

AKA: a hard wall; silent hard wall

## server-side compaction

Anthropic's native (beta) trimming of a conversation when it eventually exceeds the context window, leaned on instead of a project-built trimmer.

## 1BFC

"One big-fat context" — the default context-window strategy that replays the whole conversation into Opus 4.8's 1M-token window on each turn, large enough that conversations rarely need trimming.

AKA: one big-fat context; 1M window

## localStorage / IndexedDB split

The data-storage division. localStorage holds small synchronous config (nickname, language, provider settings, current visual mode, active-Topic pointer, in-progress draft). IndexedDB — the single "Thinking Machines database" with topics and user_profiles stores — holds everything heavy and per-user: conversation/Topic history, the notebook, uploaded documents, cached resources, and citations.

AKA: localStorage; IndexedDB; browser DB; Thinking Machines database; Structured store

## Navigate / Route

The in-memory single-page router: one Route is live at a time and navigate swaps the page into #app (the mount point), with no URLs or history stack. A tiny router swaps each step's render_* function into the mount; pages depend on this module only for the Route and Navigate types.

AKA: app_router.ts; router; mount; render_* function

## one file per step

The separation-of-concerns rule that each flow step ("page" or view state) gets its own file with one render_* function, swapped into the mount by the tiny router, and shared behavior (the prompt box) factored into its own module — avoiding one growing tangled "code-monster."

AKA: separation of concerns, one file per step; no code-monster; render_*

## submit shortcuts

The app-wide keyboard-submit policy installed once: single-line inputs submit on Enter, multi-line textareas only on Ctrl/Cmd+Enter; pages mark their primary button declaratively with data-submit-shortcut.

AKA: install_submit_shortcuts / input_shortcuts.ts

## appearance options

The shared single source of truth for theme and visual-representation choices, used by both onboarding and the per-user Appearance settings so buttons and images never drift.

AKA: appearance_options.ts

## Appearance page

An editable page inside Configuration where the user adjusts theming/appearance, drawing on the shared appearance options.

AKA: Appearance; Configuration

## language hint

The user's chosen language passed into the prompt as a soft, mixed-mode-friendly preference rather than a hard rule, nudging the default reply language while allowing Otis to switch or mix (e.g. when exploring a foreign language or culture).

AKA: language_hint; mixed-mode

## context note

A brief note attached to each language-dependent string in the single strings file, explaining where and how it is used so translators have what they need without digging through code; required for every key as part of language-string testing.

AKA: interface strings; Language strings

## Vitest

The project's test runner for everything with a single correct answer: fast, offline, no API key, repeatable, fitting the Vite + TypeScript stack. Tests reference source via the @src import alias.

AKA: @src alias

## no guardrails against the user

A core stance flowing from "trust is foundational": the app builds no guardrails against the user. Tests exist only to give the team confidence the code works, not to constrain the person.

## Human tests

Real humans actually using the app — the only way the project judges whether Otis's persona, realms, and intents land, since persona quality has no single correct answer and is not unit-, eval-, or transcript-testable. Driven by Human_tests_driver.md.

AKA: Human_tests_driver.md; first human test; build for the first human test

## Two foundations

The decided framing that the app rests on two foundations needing different treatment: the technical spine (the ordinary engineering layer — static client, call seam, prompt assembler, storage, structured outputs, experience layer — whose unknowns get settled by building and verifying) and the authored persona (Otis's character, realms, and intents, treated as untestable craft written by hand).

AKA: technical spine; authored persona; settle the unknowns by building

## experience layer

The polish/UX foundation ("the soul," milestone M3) that makes the app feel calm and finished: the deferred reveal, thinking visuals, the ambient readiness cue, soundscapes/SFX, and real theming. Reframed as the most pressing work because the first human test depends on it.

AKA: M3; the soul

## build for the first human test

The inverted build priority: make the app polished enough that a tester reacts to Otis itself, not to bugs or half-baked UI — abandoning the earlier "de-risk the persona first" plan of reading transcripts, since the persona is untestable.

AKA: de-risk the persona first (abandoned)

## persona authoring

The hand-refined writing of Otis.md, the realms, and the intents — user-led, threaded through all milestones, and never a milestone of its own. Built first on placeholder stubs before real prose is filled in.

AKA: user-led persona prose; stub; placeholder

## the cascade

The interlinked set of small, cross-referencing planning documents under planning/ that is the source of truth for the project's thinking; you start at AGENTS.md and follow the links, keeping them consistent. Also used for the shifting set of work-in-progress files Status.md points into, expected to change as the user implements in parallel.

AKA: cascade; planning folder; planning/; planning cascade

## AGENTS.md

The planning folder's index/router file — the "map of the idea" and source-of-truth entry point, read by a fresh session after CLAUDE.md and before Status.md. It must not be edited without explicit user approval and is exempt from the naming standard.

AKA: planning/AGENTS.md

## philosophy and spine vs persona

The settled core of the project's thinking (philosophy and spine) contrasted with the open frontier still being worked out (the persona, Otis's character).

AKA: spine; persona

## Notes on a Quiet Universe

The essay collection (peopleoftheprompt.org) that is the project's philosophical spring, supplying its values (but not Otis's voice): be bored, who gets to think, anti-slop, trust the user, "there is no beyond — only the next star." Thinking Machines is the constructive/prescriptive arm to the essays' diagnosis.

AKA: the shorts; People of the Prompt; constructive arm; they diagnose, the app prescribes

## status tags

Inline tags that travel with each claim through the cascade to mark its confidence level: [decided] (settled, the plan of record), [leaning] (a current preference, not yet locked), [open] (genuinely undecided, needs discussion or experimentation), and [verified DATE] (confirmed by an experiment/spike, with date).

AKA: [decided]; [leaning]; [open]; [verified ...]; Plan of record

## spike

A small verification experiment kept under anthropic_experiments/ that proves a load-bearing risk clears — e.g. browser_direct_call/, which verified a static browser page can call the Anthropic Messages API directly. A structured-output reliability spike (confirming schema-valid JSON for the seed call) is a prerequisite for M4 and M5.

AKA: anthropic_experiments/browser_direct_call/; browser_direct_call; structured-output reliability spike

## milestones

The build arc. M0 "Skeleton stands up" (Vite + TypeScript + Vitest, repo layout, the API-key-validating technical-config page). M1 "Walking skeleton" (the thinnest end-to-end path: pick intent, type, assemble, call seam, persist turn, reveal, survive reload). M2 "No placeholders" (real intent layers, welcome/explain/intro copy, real Topic titles). M3 "The experience layer (the soul)." M4 "Real personalization & robustness" (structured-output spike, notebook seeding, notebook_* tools, user_situation mood-flow, backup/restore zip, i18n). M5 "find-the-error." Each has a concrete done-when criterion. M0–M3 are complete; M4 is upcoming.

AKA: M0; M1; M2; M3; M4; M5; done-when; M2 sweep

## Flow correction

A set of five corrective steps (FC1–FC5) that gave the M1 skeleton its bones, completed and verified alongside M0 and M1: FC1 the router + Home hub + active-Topic pointer; FC2 the single-latest-reply conversation view with flip-nav and DOMPurify; FC3 the persist-early Topic/draft lifecycle; FC4 the Config hub, Users, and per-user namespacing; FC5 the full onboarding sequence wired as routed steps on stub content.

AKA: FC1-FC5

## Beyond V1 — parked

The section of features noted but not scheduled, kept out of the milestone order so they don't drift but still shape architecture. Includes voice input mode (a speech-to-text model feeding text to Otis, flagged as auto-transcribed so artefacts are forgiven), an image generation tool (an isolated gpt-image-2 call for infographics/posters), deeper PDF tooling, image input (an invited co-thinker look, since V1 coaches blind), and proposed realms like "How do we know?" (scientific method) and ars rationalis (logic).

AKA: V1; voice input mode; image generation tool; image input; coaches blind; PDF tooling

## HandOver Protocol

The project's session-to-session knowledge-continuity mechanism, documented in the stable HandOver_protocol.md, which explains how the Status.md baton is used and updated across sessions. The protocol file itself is stable; the moving part it describes (Status.md) lives separately. A durable structured record beats a lossy summary.

AKA: HandOver_protocol.md; HOP

## Status.md

The lean hand-over "baton" file at the repo root that captures exactly the present moment — where the project is right now and the single next step — and points into the cascade. Kept short, lean, and disposable, read at the start of each fresh session (after CLAUDE.md and AGENTS.md), and updated only at milestones or on explicit user request rather than continuously.

AKA: the baton

## three altitudes

The project's layered structure for design knowledge: evidence (foundations/, the research and primary sources the design rests on) → rationale (what_is_Otis.md, what the team concluded and why) → prose (otis/, the actual persona writing). The same shape repeats elsewhere as a why-doc guarding the what.

AKA: evidence → rationale → prose; evidence; rationale; prose

## foundations/

The evidence-base folder (planning/foundations/) holding the research brief, the findings, and Anthropic primary sources, styled with "Asimovian charm." It is the lowest of the three altitudes — the research the Otis design rests on, as opposed to the synthesis or the prose.

AKA: planning/foundations/; the evidence base

## agent_design_research_brief.md

The literature-reality-check brief: the exact research question the team commissioned, including the lettered design claims A–J, where to look, and the instruction to hunt disconfirming evidence rather than confirmation. Kept so the question stays legible.

AKA: the brief; literature-reality-check

## agent_design_research_findings.md

The deep-research literature review (the findings): it reports that most of the design is well-trodden prior art, names the thin-ground bits, and metabolises disconfirming evidence — each finding shaping a design decision. Citation-verification is deferred to a separate session.

AKA: the findings; citation-verification

## design claims A-J

The set of named design claims (lettered A through J) posed in the research brief and checked against the literature: A the value is the user's own thinking; B a questioner that asks but does not herd; C genuine persuadability distinguished from sycophancy; D self defined by salience, not traits; E latency/waiting as a feature; F boredom as a precondition for thought; G trust over alignment, peer not tool; H substrate-agnostic "thinking machine" framing; I minimal additive prompting plus self-similarity; J persona delivered as on-demand behavioral modules.

AKA: claims A-J

## always-on core

The tiny persona/behavior core that is always present (Otis.md), on top of which context-specific realms are loaded on demand by the model itself or by an orchestrator.

AKA: core; character core

## Claude's Character

Anthropic's "Claude's Character" blog post (claude_character.md), kept as a primary source for the character method Otis rides — nudges-not-rules, broad-traits, and honest-about-being-AI — read to confirm the base model already carries good-friend-not-yes-man traits, shrinking the build task. The Amanda Askell interview (claude_character_interview.md) restates the method in her own words, including the character-vs-personality line the team leans on.

AKA: claude_character.md; claude_character_interview.md; Amanda Askell; nudges-not-rules

## Original Session Essence

The director's-commentary keepsake (planning/Original_Session_Essence.md) of the original design session, preserving the why/how/who that git history can't hold. Frozen as history of how the entity was originally named (Soki), with only a one-line retention/path-translation note added rather than editing the body.

AKA: Original_Session_Essence.md; Essence file

## Tulpas

The old lineage name for these thought-form companions; the word was dropped but the concept kept.

AKA: thought-forms

## allergic to 'agent'

The user's strong aversion to the word "agent" (the instrument word), reflected in naming and framing choices throughout the project.

AKA: the instrument word

## sketch-and-draw

A planned nudge encouraging the user to sketch on paper — anti-offloading made physical, the one surface Otis cannot touch; the full technique catalog comes later.

AKA: sketching on paper is anti-offloading made physical

## Otis rename

The project-wide rename of the entity from Soki to Otis everywhere except the Essence file (planning/Otis_rename.md). Its governing principle is "reclassify, don't replace": each "Soki" is classified by meaning (entity vs visual representation) before editing, because a blind find-replace can't tell them apart. The entity becomes Otis; Soki and Hypa remain visual representations.

AKA: Otis_rename.md; reclassify, don't replace; entity; the entity/visual-representation relationship

## no stated appearance

A load-bearing canon decision that the entity has no fixed look: the why-doc stays appearance-agnostic and names no visual representation, so nothing can collide or go stale. The name "Otis" is a bare identificator carrying no required meaning — it could be a UUID — which pre-authorised swapping Soki for Otis (humans just prefer a name to a hash).

AKA: appearance-agnostic; identificator; bare identificator; canon

## protect-list

The allowlist of things that stay "Soki"/"Hypa" and are excluded from the rename — e.g. assets/Soki|Hypa/**, "Soki classic," the onboarding asset path, the Essence file, archive/**, the rename plan itself, and git history. The verification method is "verify by exhaustion": build and tests green, then a case-insensitive "soki" sweep where every survivor must be on the protect-list.

AKA: allowlist; verify by exhaustion

## loose_snake_case

The project's naming convention for files, variables, properties, methods, and most identifiers, reflecting intense care about names: full English words preferred, standard abbreviations (DB, SQL, JSON, UI, API) kept normally cased. Classes (and files containing them) use Loose_snake_head_case (capitalized first word, snake_case otherwise).

AKA: Loose_snake_head_case

## Explicit over brief

The naming principle that names should never be artificially shortened: prefer the longer, semantically stronger name. Single-word names are almost always too weak and a good name usually has three or more words — a strong preference, not a hard rule. The full detail lives in technology.md.

AKA: Explicitness over brevity

## No line numbers in any plan

Project convention: refer to sections, functions, or concepts by name rather than line numbers, because line numbers rot.

## npm run launch

A one-command convenience (and VS Code default build task, backed by scripts/build_and_launch.sh) that builds, restarts the dev server on a fixed port, and opens a dedicated, not-installed Chrome with its own profile folder (chrome_user_profile/) rather than the user's installed browser.

AKA: scripts/build_and_launch.sh; dedicated, not-installed Chrome

## dev-only browser helpers

Helper functions installed on window behind import.meta.env.DEV (e.g. list_anthropic_models()) that exist only during development and never ship in a production build.

AKA: list_anthropic_models()

## Human Tests Driver

The stable protocol document (Human_tests_driver.md) explaining how manual, human-run tests are scripted and checked off; it describes the moving part (What_to_test.md) without containing the tests themselves. The "tests driver" is the human user — a driver made of carbon, not code, since there is no automated runner.

AKA: Human_tests_driver.md; tests driver

## What_to_test.md

The dynamic, separately-stored script at repo root holding the ordered, executable tests and checks the user runs by hand. The agent writes entries as it builds features; the user marks outcomes. Each entry follows a fixed template (numbered name, what to do, an Expected line, and both PASS and FAIL lines).

## Test vs Check

The two kinds of script entry. A Test requires an action (e.g. click a button) and then verifying an expected result. A Check requires only reading/observing with no interaction (e.g. confirming the prompt box is empty).

## open test vs stale test

The two script-lifecycle states. An open test still carries both PASS and FAIL — not yet run by a human — and must be surfaced when the script is read. A stale test is an entry from a previous milestone whose section is all PASS; having served its purpose, it is pruned to keep the script focused.

## PASS / FAIL

The two outcome markers on each test entry; the user deletes whichever does not apply, leaving the actual result, and typically adds free-text notes under a FAIL explaining what went wrong.

AKA: PASS, FAIL
