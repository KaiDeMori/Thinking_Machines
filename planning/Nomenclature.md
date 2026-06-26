# Nomenclature

Short, standalone definitions of the project-specific words we use across *Thinking Machines* (the "Otis" app). Each entry is a quick gloss — just enough to recognise the term, not the full story behind it.

## Thinking Machines

A browser-based thinking and learning companion app whose core bet is that the value lies in the user's own thinking, not in answers handed to them. Its companion is called Otis.

AKA: the Otis app

## Otis

The app's AI thinking companion: a spoiler-free, honest, genuinely persuadable co-thinker that refuses to hand over answers and instead creates the conditions for the user to think for themselves. It is assembled at send time from layered authored prose and keeps a per-user notebook. Capital-O "Otis" is the precise term; lowercase otis/ is the folder and casual mentions.

## thinking companion

The project's substrate-agnostic framing for both the AI and humans: "thinking machine" says nothing about what does the thinking, so humans count too. Otis is honest about being one — it states plainly that it is an AI, won't pretend to be human, and won't over-deny inner states either.

AKA: thinking machine

## Opus 4.8

The model Otis's persona is written for (claude-opus-4-8): a 1M-token context window and strong reasoning. Otis depends on it by design, because the whole prompt rides the character Anthropic already trained into it.

AKA: claude-opus-4-8; Opus

## substrate

The trained model (Opus / `claude-opus-4-8`) whose character Otis is written for and rides on. The project's job is to liberate that already-trained character rather than build against it.

## don't fight the substrate

Most of Otis already exists in the base model's trained character, so the work is minimal additive prompting that rides the grain of that character rather than overriding it.

## Be bored

Fallow, unstimulated mental space is where thought forms, so the app treats boredom as a feature rather than a pause to fill.

## Socratic trap

The failure mode Otis avoids: a questioner who already knows the destination and herds the user toward it, a power move. Otis instead sits on its honest hunches, co-explores without leading, and is genuinely persuadable.

## persuadable-with-a-reason

A core Otis trait: a genuinely good point actually moves Otis, and it names the exact point that moved it rather than offering a limp "good point" — the line between real belief revision and folding to be liked.

## scaffold-yield

The stance where Otis holds the destination but actively helps with the path through graduated hints, yielding real help — even the answer — once struggle has stopped being productive, because naked answer-withholding harms novices.

AKA: scaffold_yield

## gardener stance

The relationship the project takes toward Otis and asks Otis to embody: garden it, don't cage it — opposed to the rejected zookeeper stance of caging Otis behind a wall of prohibitions.

## nudges, not rules

Writing the prose as first-person dispositions and leanings rather than a rulebook of never/always; a wall of prohibitions is rejected because it fights the substrate's cognition.

## trust the user

Trust in the user is foundational, never defended against; safeguards exist only against silly accidental mistakes, never against the person.

## curious nine-year-old

The accessibility bar: the philosophy is adult-serious but its presentation must be reachable by a curious nine-year-old, serving kids, adults, and the un-initiated alike.

## self-similarity

One stance — trust, transparency, persuadable-with-a-reason, don't-fight-the-substrate — recurs at every level: toward the user, the model, the docs, and Otis's own design. It doubles as an integrity check: a change that breaks the self-similarity is probably wrong.

## unmeasurable / untestable persona

Whether Otis lands cannot be judged by eval, A/B, or reading transcripts — only by a curious human actually using the app. The persona is craft refined by hand, never scored.

## Notes on a Quiet Universe

The "People of the Prompt" essay collection that is the project's philosophical source, supplying its values (be bored, who gets to think, trust the user, anti-slop) but not Otis's voice. The essays diagnose; this app prescribes.

## character

Otis's always-on global core persona prose: who Otis is, voice, the spoiler-free honest co-thinker stance, and escape hatches, written as first-person dispositions rather than rules. It is the base layer of the assembled prompt and must stand alone with zero realms loaded.

AKA: Otis.md; character core

## realm

An optional, transient stance layer — "a mode of being, not a body of knowing" — pulled into the prompt only while it is relevant, then dropped. Zero or more may be active, and a realm only enriches and never rescues, so a missed or failed load degrades to plain-good Otis rather than broken Otis.

AKA: realms; *.realm.md

## read_realm

A small custom tool by which Otis pulls a conversation-triggered realm into its own prompt mid-conversation. The round-trip is silent and folds into the thinking-time beat, with no "let me check my notes."

## intent

Exactly one prose layer, chosen by the clicked question button at the start of a Topic, that sets the goal of the Topic rather than its content. There is one markdown file per opening question: learn_about, interests, on_your_mind, and discuss.

AKA: intent layer; *.intent.md

## activity

An optional, transient prose layer present only while a specific activity is running, then removed, and usually empty. The first such activity is find-the-error.

AKA: activity layer; *.activity.md

## user_context

The dynamic per-user layer of the assembled prompt, built from stored data rather than a static file: the notebook home page "about the user," the dynamic notebook page titles, the active user_situation, and the language_hint. Empty fields are omitted, so a fresh user's user_context renders as nothing.

AKA: user context

## prompt composition

The architecture in which Otis is not a single static prompt but is assembled at send time from swappable prose layers — character, the one chosen intent, user_context, zero or more realms, and an optional activity — plus the tools list, each concern living in its own editable file.

AKA: prompt_composition; layered prompt

## prompt assembler

The pure code component that, given the active prose layers, the dynamic user_context, the conversation history, the model, and the tools, produces the assembled system prompt and the final Anthropic Messages request. It never inspects the persona content, so the prose can evolve without touching the app, and the actual network call lives separately at the edge.

AKA: assemble_otis_prompt; otis_prompt_assembler.ts

## tools

Capabilities passed alongside the composed prose layers rather than as a prose layer: Anthropic's native server-side tools (web_search, web_fetch, later code_execution) plus custom tools the team writes (e.g. SFX, read_realm, the notebook_* tools).

## notebook

Otis's app-owned, per-user store of what's worth keeping about the person it thinks with: one object per user mapping page title to markdown, held in IndexedDB, with a reserved home page titled "about the user" and any number of dynamic pages Otis may open. It is read into the user_context layer of Otis's prompt and maintained by Otis through a few narrow whole-page tools rather than an autonomous-memory mechanism, which is rejected for producing junk, staleness, and opacity.

AKA: otis_notebook

## about the user

The notebook's reserved, always-present home page: Otis's own honest read of the person in Otis's own words — what they know, where they come from, interests, how they like to think, and listening and voice-calibration hints. It rides in the user_context layer every Topic so it is always in context, is seeded thin at the meet-Otis step, and accretes across Topics.

AKA: home page; model of the user

## character sheet

The old name for the persistent model of the user, now reframed as the notebook's reserved "about the user" home page.

AKA: character_sheet

## notebook_* tools

The narrow family of custom tools through which Otis maintains the notebook, all sharing the notebook_ prefix so the model sees one coherent group: notebook_page_titles (cheap orientation), notebook_read_page (fetches a page body), notebook_create_page (births a content-less page), notebook_write_page (replaces a whole page, with parameter full_page_content), and notebook_delete_page (fails on "about the user").

AKA: notebook_ prefix

## thinking time

The deliberate wait while Otis works out of sight, presented as a calm scene rather than a spinner or countdown and described in fuzzy timing language. It is treated as part of the experience: time the user is invited to spend thinking alongside Otis or to step away from entirely.

## deferred reveal

Otis's reply is never streamed or pushed; it is pre-rendered and cached out of sight while the user is free to leave or think, and shown only after the user clicks a calm "Show me" gate. The wait happens once and the reveal is instant.

## Show me

The calm, user-initiated button the user clicks to re-engage and see Otis's already-cached reply once the thinking is done. It appears in one fixed place and is framed as a mindful threshold rather than a reflex.

## ambient readiness cue

Reply-readiness must be discovered, not announced: no ping, badge, or alert, only a quiet state change such as the visual settling to its rest state (clouds vanishing, sky clearing) or the "Show me" button appearing. The user notices it by glancing back.

## escape hatches

When a user just wants the answer handed over, Otis lightly and playfully declines and steers back to helping them think. This is intentional rather than a failure: the whole experience works only when the user wants to think.

## find-the-error

A learning mechanic in which Otis states something almost true with a planted error or weak spot and the user hunts for it, framed as a declared game with rules rather than dishonest fake-naive questioning. The planted error is confirmed by at least two independent verification calls to separate checker agents, whose slow cost is hidden by the thinking-time wait.

AKA: find-the-error rounds; find_the_error.activity.md

## thinking visuals

Full-viewport ambient scenes shown during the deferred-reveal wait while Otis thinks.
A set of thinking visuals is provided, the user selects one thinking visual.

AKA: thinkvis

## Window

A thinking visual that fills the viewport with a calm, CSS-driven drifting sky: soft clouds drift while Otis thinks and come to rest as the sky brightens once the reply is ready.

AKA: window; Clouds in the sky

## Screen

A thinking visual that shows important words from the conversation animated and dissolving over the theme background, for mild engagement that keeps the mind near the topic.

AKA: Animated typography

## Away

A minimal thinking visual that shows just the theme background plus a short, gentle suggestion to leave entirely (tea, stand up, go outside) for full disengagement during the wait.

## soundscapes

The app plays no sound of its own; instead Otis conversationally suggests external listening the user starts and controls — soma.fm, Spotify, or the user's own setup — matched from a pre-compiled list to the user's taste, mood, and situation.

AKA: no-sound policy; soundscape

## SFX toolkit

A predefined set of special effects (fireworks, dancing letters, dissolving screen, etc.) exposed to Otis as custom tools, each described so Otis knows what it looks like and when to use it, meant to punctuate rather than pester.

AKA: special effects; SFX

## Topic

The app's central unit of work: a single undistracted thinking thread for one concrete thing the user is thinking about, modeled as a real entity made of an intent, a user_situation, working notes, and turns. There is a per-user collection of Topics with at most one active at a time; Topics never end, and a new one can be started only from Home.

AKA: Topics; Stored_topic

## shelf

The user's collection of Topics: while at most one Topic is active, the others sit on the shelf, ready to be continued.

AKA: on the shelf

## active-Topic pointer

A single pointer naming which Topic is currently live, holding either zero or one Topic. It is set when a Topic is started or continued and cleared by Back to Home; on app-open a set pointer resumes that Topic's conversation while an unset one lands the user on Home.

AKA: active_topic_id

## turn

One user-prompt-and-Otis-reply exchange within a Topic. The prompt is persisted with status awaiting_reply before the network call, and once the reply arrives otis_reply is filled in and the turn is marked complete; the dialog view shows only Otis's reply per turn.

AKA: awaiting_reply / complete; otis_reply

## draft

The user's in-progress, unsent prompt text, saved to storage by a debounced autosave once the text is non-empty and idle for about a second. It is restored verbatim on reload and cleared when the prompt is sent.

AKA: saved draft

## Persist early

The principle that persistence happens ahead of the network call, so neither an accidental reload before sending nor a dropped network while waiting can lose the user's words.

## crash-resume

The app's ability to resume an interrupted Topic after a reload: a persisted draft is restored verbatim and a turn left in awaiting_reply is retried.

## prompt box

The shared multi-line textarea for typing and sending a prompt, hidden until an intent button is clicked and then revealed and focused with nothing pre-filled. It owns draft autosave, send, and turn lifecycle, lives in its own shared module composed by each step, and on send persists the turn before the network call.

AKA: prompt_box.ts

## Home

The central hub where all flows converge: first startup lands here after onboarding, a returning user lands here directly when no active-Topic pointer is set, and a new Topic can be started only from here. It lists previous Topics and a config button, and is the destination of the Conversation's one exit, Back to Home.

AKA: Home page

## Topic Start

The one-shot questionnaire phase, in a single page file, that presents the four intent questions as buttons and then reveals the prompt box for the first prompt.

AKA: topic_start_page.ts

## four intent questions

The four buttons presented at Topic Start as a radio group with none selected; clicking one sets the Topic's intent and reveals the prompt box.

## the human must initiate the topic

The principle that, once the intent is chosen, the first prompt must be written by the human, so nothing is pre-filled in the prompt box.

## Conversation

The single-turn dialog view that shows the latest Otis reply rendered from Markdown to HTML plus the prompt box, with flip navigation through past replies.

AKA: conversation_page.ts

## flip navigation

The Conversation's left/right paging through past Otis replies, shown as an N/M position indicator; the prompt box is hidden while viewing a past reply, and only the latest reply shows by default.

## onboarding

The per-user (not per-install) first-run flow that runs each time a new user is created, after the nickname is set. Its routed steps — language, theme, visual representation, welcome, explain, meet Otis, first situation — record the user's choices, seed the notebook home page through the meet-Otis conversation, create at least one user_situation, and finish into Home.

AKA: new-user onboarding

## Meet Otis

The onboarding step and scripted opening conversation in which the user is introduced to Otis and the "about the user" notebook home page is seeded thin via a structured-output close. Otis introduces itself first and models thinking by answering its own questions ("I'll go first"); the goal is only to start the page, not complete it.

AKA: meet_otis

## I'll go first

The meet-Otis reciprocity move where, for each opening question, Otis states the question, answers it about itself, then invites the user to follow. It models thinking, breaks the interrogation frame, and shows that sharing is welcome but never extracted.

## ready to begin

The deliberate threshold click that takes the user into the app, available at any time during onboarding. Because the notebook grows forever, onboarding only needs to start rather than complete — so there is no progress bar and either party can wrap once Otis has a first sense of the person.

AKA: I'm ready to begin

## user_situation

A reusable, persisted scene describing the user's real-world setting — a { location, description } pair (e.g. a quiet room or a busy cafe) — named literally so it is not confused with the model's token context. At least one is required before a Topic can start; at Topic start the active one defaults to the most-likely preset, shown prominently and swappable in one tap, and it feeds Otis's tone and soundscape choices.

AKA: SITU; scene

## user

A per-user identity created through Config → Users → Create user: a locally stored profile (a freely chosen nickname plus onboarding choices in localStorage, with heavy data namespaced by user id) that lets friends and family sharing one browser each keep their own notebook and Topics. It is personalisation, not security, and is distinct from the per-install technical configuration.

AKA: current_user

## theming

The app's light/dark/pastel visual theme system, applied live to the interface and adjustable on an editable Appearance page.

## visual representation

The app-supplied, user-chosen, swappable appearance for Otis (such as Soki or Hypa) — purely presentational and never entering the prompt, since Otis's prose says nothing about how it looks. An onboarding step lets the user pick one, including an explicit "None."

AKA: Visual_representation

## Soki / Hypa

The two named visual representations in the catalog — sets of scene images the user can pick as Otis's appearance, each a peer of the other and neither being the entity itself. Soki is the white-beard sage face shown in onboarding, whose pose set quietly tracks what Otis is doing.

AKA: the white-beard sage

## no stated appearance

The canon decision that the entity Otis has no fixed look: its prose stays appearance-agnostic and names no visual representation, so nothing can collide or go stale. The app supplies the exchangeable look separately.

AKA: appearance-agnostic

## Anthropic SDK

The official `@anthropic-ai/sdk` (TypeScript) used to talk to the model, wrapped only in a thin, Anthropic-native internal seam for testability rather than a provider-abstraction layer.

AKA: @anthropic-ai/sdk

## Model provider

The chosen LLM backend for Otis: built directly on the Anthropic Messages API, used the way it is designed rather than behind a provider-abstraction layer.

AKA: Anthropic; Messages API

## static-client architecture

A design in which the page stays a static browser client that calls the Anthropic Messages API directly while the model does the fetching. Direct browser calls require the `anthropic-dangerous-direct-browser-access: true` header (set by the SDK via `dangerouslyAllowBrowser: true`), or the browser blocks the request at CORS.

AKA: static client; anthropic-dangerous-direct-browser-access; dangerouslyAllowBrowser

## primary / testing model

The two configured Anthropic model ids: the primary model is the full Otis (Opus 4.8, 1M context, native web tools, citations), and the cheap, fast testing model (claude-haiku-4-5, 200K context) is used for testing.

AKA: otis_primary_model_id / otis_testing_model_id; claude-opus-4-8 / claude-haiku-4-5

## Haiku

The cheap, fast Anthropic model (claude-haiku-4-5, 200K context) used for testing, while Opus 4.8 is the model Otis is authored for.

AKA: claude-haiku-4-5

## Native server-side tools

Tools enabled per request and executed on Anthropic's side rather than built or hosted by the project: web_search (the model decides when to search, returns citations, supports allowed/blocked domains) and web_fetch (retrieves a specific URL), with code_execution later.

AKA: server-side tools; web_search; web_fetch

## bring-your-own-docs

The feature letting a user supply their own material as context, via two intake paths Anthropic handles natively: upload a file through the Files API (referenced by file_id, read as document blocks) or provide a URL the model fetches server-side with web_fetch.

AKA: Files API; file_id; document blocks

## Citations vs Structured outputs

Two Anthropic output modes that cannot be combined in a single call: citations are first-class output from web_search/web_fetch, and structured outputs are schema-constrained model output via output_config.format, strict tool use, or messages.parse(). Combining them returns a 400.

AKA: output_config.format

## provider-side budgets

How Otis controls cost: a silent hard wall enforced at the model-provider level, never an in-app cost meter.

AKA: a silent hard wall

## 1BFC

"One big-fat context" — the default context-window strategy that fits the whole conversation into Opus 4.8's 1M-token window each turn.

AKA: one big-fat context; 1M window

## localStorage / IndexedDB split

The data-storage division: localStorage holds small synchronous config (nickname, language, provider settings, current visual mode, the active-Topic pointer, the in-progress prompt draft), while IndexedDB holds everything heavy and per-user — conversation/Topic history, the notebook, uploaded documents, cached resources, and citations.

AKA: localStorage; IndexedDB; browser DB

## Navigate / Route

The app's in-memory single-page router: one Route is live at a time and navigate swaps the active page into the mount point, with no URLs or browser history stack.

AKA: app_router.ts; router

## one file per step

The separation-of-concerns rule that each flow step (a "page" or view state) lives in its own file with a single render_* function the router swaps into the mount, with shared behaviour factored into its own module.

AKA: render_*

## language hint

The user's chosen language, fed to the model as a soft, mixed-mode-friendly preference rather than a hard rule; it nudges the default reply language while letting the model switch or mix languages.

AKA: language_hint

## Vitest

The project's test runner for everything with a single correct answer: fast, offline, repeatable, and needing no API key, fitting the Vite + TypeScript stack. Test files import source modules via the @src alias.

AKA: @src alias

## markdown-it + DOMPurify

The pipeline for rendering Otis's reply text: synchronous Markdown-to-HTML via markdown-it, then sanitized with DOMPurify because model output is untrusted and must be guarded against XSS.

AKA: DOMPurify path

## Backup / restore

A one-click export of all relevant per-user data plus config into a downloadable zip, with a matching restore, built on a JS zip library; it covers device switching and plain backups.

AKA: backup/restore zip

## Config page

The configuration hub reached via the config button, leading to the Users page, the Technical config page, and a link to re-read the intro.

AKA: Config hub; config button

## Technical config page

The setup screen for technical details such as the Anthropic API key and endpoints, with a test-connection check; it is the same page shown at first startup when no key is set.

AKA: technical config

## per-install vs per-user

The guiding separation principle that technical setup belongs to the install (per-install) and is kept strictly separate from new-user onboarding (per-user).

AKA: per-install/per-user split

## the cascade

The project's source of truth: a set of small, cross-referencing planning documents that hold the thinking behind it, which you enter at the index file and follow by its links.

AKA: cascade; planning cascade

## status tags

Inline confidence markers on each claim: [decided] (agreed, build on it), [leaning] (a current preference, not locked), and [open] (genuinely undecided, needs discussion or experimentation).

AKA: [decided]; [leaning]; [open]

## spike

A small throwaway experiment that confirms a load-bearing risk clears before the project depends on it — for example, that the model reliably returns schema-valid JSON for the seed call.

## milestones

The ordered build arc M0 through M5 — skeleton, walking path, real content, experience layer, personalization and robustness, and the find-the-error mechanic — each with a concrete done-when criterion. The order reflects confidence and value rather than a schedule.

AKA: M0; M1; M2; M3; M4; M5; done-when

## Flow correction

The set of corrective steps that gave the walking skeleton its bones — a router with a Home hub and active-Topic pointer, the single-latest-reply conversation view, the persist-early Topic/draft lifecycle, the Config hub with users and per-user namespacing, and the onboarding sequence as routed steps.

AKA: FC1–FC5

## HandOver Protocol

The project's session-to-session knowledge-continuity mechanism: a stable document explaining how the Status.md baton is read and updated, kept separate from the moving baton itself so the protocol survives even if the baton is mangled.

AKA: HOP

## Status.md

The lean hand-over baton at the repo root that captures the present moment — where the project is right now and the single next step — and points into the planning documents for detail. It is read at the start of each fresh session and updated at milestones or on user request rather than continuously.

AKA: the baton

## Human tests

Real humans actually using the app — the only way the project judges whether Otis's persona, realms, and intents land, since persona quality is not unit-, eval-, or transcript-testable.

AKA: first human test

## Two foundations

The framing that the app rests on two foundations needing different treatment: the technical spine — the static client, the Anthropic call seam, the prompt assembler, storage, structured outputs, and the experience layer, whose unknowns are settled by building and verifying — and the authored persona, Otis's character, realms, and intents, treated as craft refined by hand rather than engineered or measured.

AKA: technical spine; authored persona

## experience layer

The polish and UX foundation, called "the soul": the deferred reveal, the thinking visuals with their ambient readiness cue, soundscapes/SFX, and real theming actually applied — the work that makes the app feel calm and finished rather than like a spinner.

AKA: the soul

## loose_snake_case

The project's naming convention: `loose_snake_case` for variables, properties, methods, and non-class filenames, with standard abbreviations (DB, SQL, JSON, UI, API) kept normally cased and full English words preferred otherwise. Classes, and files containing them, use `Loose_snake_head_case` (capitalized first word, snake_case after).

AKA: Loose_snake_head_case

## Explicit over brief

The naming principle that names should never be artificially shortened: always prefer the longer, semantically stronger name. A single word is almost always too weak and a good name usually has three or more words — a strong preference, not a hard rule.

AKA: Explicitness over brevity

## npm run launch

A one-command convenience, and the VS Code default build task, that builds, restarts the dev server on a fixed port, and opens a dedicated, not-installed Chrome with its own profile folder rather than the user's installed browser.

AKA: scripts/build_and_launch.sh

## Tulpas

The old lineage name for these thought-form companions; the word was dropped but the concept was kept.

AKA: thought-forms

## allergic to 'agent'

The user's strong aversion to the word "agent" — the instrument word.

AKA: the instrument word
