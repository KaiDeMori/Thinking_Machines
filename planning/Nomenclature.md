# Nomenclature

A quick lookup for the project-specific words used across *Thinking Machines* (the "Otis" app). Each entry is a one-line definition of what the term *is*, not how it works. An `AKA:` line appears only where a term has a genuine abbreviation, alternative name, or code identifier.

## Thinking Machines

A browser-based thinking and learning companion app, built around an AI companion called Otis.

## Otis

The app's AI thinking companion — a co-thinker that helps you think rather than handing over answers.

## thinking companion

The framing of the AI (and of people) as a "thinking machine": honest about being an AI, never pretending to be human.

## Opus 4.8

The Anthropic model Otis's persona is written for and runs on.

AKA: claude-opus-4-8; Opus

## substrate

The underlying trained model (Opus) whose character Otis builds on.

## don't fight the substrate

Design principle: add minimally to the model's existing character instead of overriding it.

## Be bored

Design value: the app deliberately leaves quiet, unstimulating space rather than filling every pause.

## Socratic trap

The failure mode of a questioner who already knows the answer and herds the user to it; Otis avoids it.

## persuadable-with-a-reason

An Otis trait: a genuinely good argument changes Otis's mind, and Otis names exactly what changed it.

## scaffold-yield

Otis's stance of helping with hints but giving the full answer once struggle has stopped being useful.

AKA: scaffold_yield

## gardener stance

The team's relationship to Otis: cultivate it, don't cage it with prohibitions.

## nudges, not rules

Writing Otis's persona as leanings and dispositions rather than hard never/always rules.

## trust the user

Foundational stance: safeguards exist only against accidents, never against the person.

## unmeasurable / untestable persona

The stance that whether Otis's persona works cannot be eval'd or judged from transcripts — only by real people using the app.

## character

Otis's always-on core persona prose: the base layer of every assembled prompt.

AKA: Otis.md

## realm

An optional stance layer (a "mode of being") pulled into the prompt only while it is relevant.

## read_realm

A tool Otis uses to pull a relevant realm into its own prompt mid-conversation.

## intent

The single prose layer, chosen by the opening question button, that sets a Topic's goal.

## activity

An optional prose layer present only while a specific activity (e.g. find-the-error) is running.

## user_context

The dynamic, per-user layer of the prompt, built from stored data (the notebook home page, the active situation, the language hint).

## prompt composition

The architecture of building Otis's prompt at send time from swappable prose layers plus tools.

## prompt assembler

The pure code that combines the prose layers, user context, history, and tools into the final API request.

## tools

Capabilities passed to the model alongside the prose: Anthropic's native tools plus custom ones the team writes.

## notebook

Otis's per-user store of what's worth remembering about the person, kept as titled markdown pages.

## about the user

The notebook's reserved home page: Otis's honest read of the person, always in context.

## character sheet

The old name for the model of the user, now the notebook's "about the user" page.

AKA: character_sheet

## notebook_* tools

The small family of tools (notebook_read_page, notebook_write_page, and so on) Otis uses to maintain the notebook.

## thinking time

The deliberate wait while Otis works, shown as a calm scene the user can think through or step away from.

## deferred reveal

Otis's reply is pre-rendered and cached, then shown only when the user clicks to see it.

## Show me

The button the user clicks to reveal Otis's finished reply.

## ambient readiness cue

A quiet signal that the reply is ready (the scene settling, the button appearing) — no ping or badge.

## escape hatches

Otis's light, honest refusals when a user just wants the answer, steering back to thinking.

## find-the-error

A learning game where Otis states something almost true with a planted error for the user to catch.

## thinking visuals

Full-viewport ambient scenes shown during the deferred-reveal wait while Otis thinks.
A set of thinking visuals is provided, the user selects one thinking visual.

AKA: thinkvis

## Window

A thinking visual: a calm drifting sky that comes to rest when the reply is ready.

AKA: clouds_in_the_sky

## Screen

A thinking visual: key words from the conversation, animated and dissolving.

## Away

A thinking visual that shows just the background and gently suggests stepping away entirely.

## soundscapes

Otis suggesting external music or ambience for the user to play; the app itself makes no sound.

## SFX toolkit

A set of visual special effects (fireworks, dancing letters, and the like) Otis can trigger, sparingly.

## Topic

The app's central unit of work: one focused thinking thread; at most one is active and Topics never end.

## shelf

Where inactive Topics sit, waiting to be resumed.

## active-Topic pointer

The stored marker of which Topic is currently open (zero or one).

## turn

One prompt-and-reply exchange within a Topic.

## draft

The user's unsent prompt text, autosaved and restored on reload.

## Persist early

Principle: save before the network call, so a reload or dropped connection never loses the user's words.

## crash-resume

Resuming an interrupted Topic after a reload, with the draft restored and the pending reply retried.

## prompt box

The shared text input for typing and sending a prompt.

## Home

The central hub where new Topics start and where all flows return.

## Topic Start

The opening step of a Topic: pick an intent question, then write the first prompt.

## four intent questions

The four opening buttons (learn_about, interests, on_your_mind, discuss) that set a Topic's goal.

## the human must initiate the topic

Principle: the first prompt of a Topic is always written by the user, never pre-filled.

## Conversation

The dialog view showing Otis's latest reply and the prompt box.

## flip navigation

Paging left and right through past Otis replies in a Conversation.

## onboarding

The per-user first-run flow when a new user is created; it sets preferences and seeds the notebook.

## Meet Otis

The onboarding step where the user meets Otis and the notebook home page is first seeded.

## I'll go first

Otis's habit of answering its own question before asking the user, modelling sharing without demanding it.

## ready to begin

The user's click to leave onboarding and enter the app; onboarding need only start, not finish.

## user_situation

A saved description of the user's real-world setting (location plus description); at least one is needed to start a Topic.

## user

A local per-user profile (nickname, choices, and data) so several people can share one browser; personalisation, not security.

## theming

The light/dark/pastel visual theme, set on an editable Appearance page.

## visual representation

An app-supplied, swappable look for Otis; purely cosmetic and never part of the prompt.

## Soki / Hypa

The two named visual representations (image sets) the user can pick; neither is Otis itself.

## no stated appearance

Canon: Otis's prose never describes how it looks, so the visual representation can be swapped freely.

## Anthropic SDK

The official TypeScript SDK used to call the model.

AKA: @anthropic-ai/sdk

## Model provider

Otis is built directly on Anthropic's Messages API, not behind a provider-abstraction layer.

## static-client architecture

The app is a static browser page that calls the Anthropic API directly, with no backend of its own.

## primary / testing model

The two configured models: the primary (Opus 4.8) runs Otis; the cheap testing model (Haiku) is for development.

## Haiku

The cheap, fast Anthropic model used for testing.

AKA: claude-haiku-4-5

## Native server-side tools

Tools Anthropic runs on its own side, chiefly web_search and web_fetch.

## bring-your-own-docs

Letting the user supply their own files or URLs as context for a conversation.

## Citations vs Structured outputs

Two Anthropic output modes that cannot be used in the same call: source citations versus schema-constrained JSON.

## provider-side budgets

Cost control as a silent hard spending wall at the provider, never an in-app meter.

## 1BFC

Replaying the whole conversation into Opus's 1M-token window each turn.

AKA: one big-fat context

## localStorage / IndexedDB split

Small synchronous settings live in localStorage; heavy per-user data (history, notebook) lives in IndexedDB.

## Navigate / Route

The in-memory single-page router; one Route is shown at a time, with no URLs.

## one file per step

Convention: each page or step lives in its own file with a single render function.

## language hint

The user's chosen language, passed to the model as a soft preference rather than a hard rule.

## Vitest

The project's automated test runner, for everything with a single correct answer.

## markdown-it + DOMPurify

The pipeline that renders Otis's reply: Markdown to HTML, then sanitized against XSS.

## Backup / restore

One-click export and import of all per-user data and config as a zip.

## Config page

The settings hub: users, technical config, and appearance.

## Technical config page

The per-install setup screen for the Anthropic API key and endpoints.

## per-install vs per-user

The split between machine/technical setup (per-install) and each person's onboarding and data (per-user).

## status tags

Confidence markers on each claim in the planning docs: [decided], [leaning], [open].

## spike

A small throwaway experiment that proves a risky assumption before the project relies on it.

## milestones

The ordered build stages M0 through M5, each with a "done-when" criterion.

## Flow correction

A set of corrective steps that gave the early skeleton its structure: router, conversation view, persistence, config, and onboarding.

AKA: FC1–FC5

## HandOver Protocol

How knowledge passes between sessions: a stable document describing how the Status.md baton is read and updated.

## Status.md

The lean hand-over file at the repo root: where the project is now and the single next step.

AKA: the baton

## Human tests

Real people using the app — the only way the persona is judged.

## experience layer

The polish and UX layer: deferred reveal, thinking visuals, soundscapes, and theming.

AKA: the soul

## loose_snake_case

The naming convention: loose_snake_case for most names, Loose_snake_head_case for classes and the files that hold them.

## Explicit over brief

Naming principle: prefer the longer, clearer name; single words are usually too weak.

## npm run launch

The one-command build-and-open task that runs the app in a dedicated Chrome profile.

## Tulpas

The old name for these companion personas; dropped, but the concept was kept.

AKA: thought-forms

## allergic to 'agent'

The user's deliberate avoidance of the word "agent" — the "instrument" word.
