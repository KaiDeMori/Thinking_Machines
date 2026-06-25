# Terminology — the state of talk

A glossary of the project's load-bearing terms, so the vocabulary we use in design talk sits in one place. This is a **reference/index**, not a decision record — each term's full reasoning and firmness lives in the linked source doc; start the deeper reading at [AGENTS.md](AGENTS.md). Firmness tags ([decided] / [leaning] / [open]) are shown only where the term itself is still moving.

## The app & its thesis

- **Thinking Machines** — the project: a browser-based thinking/learning companion, the *constructive arm* of the "People of the Prompt" essays (they diagnose; this prescribes). → [philosophy.md](philosophy.md)
- **Soki** — the app's in-world character (the model, given a persona). Appearance deliberately left unstated. → [soki_persona.md](soki_persona.md)
- **"People of the Prompt" / the shorts** — the essays the app builds on; source of the *values*, not the *voice*. → [philosophy.md](philosophy.md)
- **"The value is the thinking, not the answer"** — the core bet: Soki never hands over answers, it creates the conditions for the user to think. → [philosophy.md](philosophy.md)
- **"Be bored"** — fallow mental space is where thought forms; boredom is a feature, not a bug. → [philosophy.md](philosophy.md)
- **Trust the user** — foundational; safeguards exist only against silly mistakes (an accidental huge file), never against the person. → [philosophy.md](philosophy.md)
- **Anti-slop** — output for output's sake is the enemy. → [philosophy.md](philosophy.md)

## The experience — thinking time

- **Thinking time** — the celebrated wait; latency reframed as a feature. The app's single most important inversion. → [thinking_time.md](thinking_time.md)
- **Deferred reveal** — Soki shows nothing while thinking *and* when done; the response is pre-rendered + cached and surfaced only on request. → [thinking_time.md](thinking_time.md)
- **"Show me"** — the calm, user-initiated gate that re-engages attention and reveals the cached response. → [thinking_time.md](thinking_time.md)
- **Ambient readiness cue** — the thinking visual quietly changes state when Soki is done; no badges, pings, or alerts. → [thinking_time.md](thinking_time.md)
- **Thinking visuals** — what's shown during the wait, in three *internal* categories (not labelled to the user): **Window** (clouds/skies — pulls attention away), **Screen** (animated words from the conversation — mild engagement), **Away** (Soki suggests leaving entirely — full disengagement). → [thinking_time.md](thinking_time.md)

## Soki's persona & voice

- **Spoiler-free honest co-thinker** — Soki's core stance. → [soki_persona.md](soki_persona.md)
- **The Socratic trap** — the failure to avoid: a questioner who already knows the destination and herds the user there. → [soki_persona.md](soki_persona.md)
- **Genuinely persuadable** — the tell of a co-thinker vs a disguised examiner: Soki actually updates its view on a good point. → [soki_persona.md](soki_persona.md)
- **The empty seat / side-by-side** — the welcome geometry: the user is seated *beside* Soki, not across; the visual form of persuadability. → [new_user_onboarding.md](new_user_onboarding.md)
- **"I'll go first"** — meet-Soki reciprocity: Soki answers each opening question about itself before inviting the user to follow. → [new_user_onboarding.md](new_user_onboarding.md)
- **Escape hatches** — playful refusals when the user just wants the answer ("ask ChatGPT 🤣"); features, not failures. → [soki_persona.md](soki_persona.md)
- **Judged by humans, not transcripts** — persona quality is **untestable** (no eval, no A/B, no transcript-judging); we author the prose as well as we can and learn from real human use. → [../CLAUDE.md](../CLAUDE.md), [soki_persona.md](soki_persona.md)
- **Persona as a swappable artifact** — the system prompt is versioned, hot-swappable config (not buried in code), so the prose evolves by hand. → [soki_persona.md](soki_persona.md)

## Prompt composition & architecture

- **The assembler** (`assemble_soki_prompt`) — composes the system prompt from layers at send time; pure and Anthropic-native. → [prompt_composition.md](prompt_composition.md)
- **Prose layers** [leaning] — the layered system prompt, in order: **character → intent → user_context → realm → activity**. → [prompt_composition.md](prompt_composition.md)
- **Character (`Soki.md`)** — the always-on core: who Soki is, voice, the co-thinker stance. → [prompt_composition.md](prompt_composition.md)
- **Intent** — the layer chosen by the clicked question button; one active per call; shapes how that kind of Topic runs. → [interaction_loop.md](interaction_loop.md)
- **Realm** ("a mode of being, not a body of knowing") [leaning] — a transient *stance* layer pulled in only while relevant; **enriches, never rescues** (the core stands alone with zero realms). First realms: **tender**, **scaffold_yield**. → [prompt_composition.md](prompt_composition.md), [../soki/realms/README.md](../soki/realms/README.md)
- **`read_realm`** — the custom tool Soki uses to pull a realm itself, mid-conversation, silently. → [prompt_composition.md](prompt_composition.md)
- **Realm code seam** — the not-yet-built wiring that gives the assembler a realm slot (deterministic realms) + the `read_realm` tool (conversation-driven). → [prompt_composition.md](prompt_composition.md)
- **Activity** — an optional, transient layer active only during an activity (V1: find-the-error). → [prompt_composition.md](prompt_composition.md)
- **user_context** — the dynamic per-user data rendered into the prompt: the notebook home page + page titles, the active `user_situation`, the `language_hint`. → [prompt_composition.md](prompt_composition.md)
- **Tools** — passed *alongside* the prose: native server-side (`web_search`, `web_fetch`, later `code_execution`) + custom (`read_realm`, `notebook_*`, SFX). → [prompt_composition.md](prompt_composition.md), [model_providers.md](model_providers.md)

## The session — interaction loop

- **The four questions** — the one fixed-choice surface (*learn about / interests / on your mind / discuss*); sets the goal, not the content. → [interaction_loop.md](interaction_loop.md)
- **The human initiates** — the first Topic prompt has nothing pre-filled: no templates, examples, or suggestions. → [interaction_loop.md](interaction_loop.md)
- **Topic** — per-discourse working notes for one thing the user is thinking about; lives on a shelf. → [data_and_storage.md](data_and_storage.md)
- **Active-Topic pointer** — names the one live Topic (zero or one); set on start/continue, cleared by *Back to Home*. → [data_and_storage.md](data_and_storage.md), [application_flow.md](application_flow.md)
- **Back to Home** — the single exit from a Topic; a Topic is never "ended", only active or on the shelf. → [application_flow.md](application_flow.md)
- **Persist-early** — persistence moves *ahead of* the network call so words are never lost (debounced draft autosave; the turn is persisted `awaiting_reply` before the call). → [application_flow.md](application_flow.md)

## Data & storage

- **Notebook** [decided] — the app-owned, per-user page map (page title → markdown) that holds Soki's honest read of the person. **Supersedes the old "character sheet."** → [soki_notebook.md](soki_notebook.md), [data_and_storage.md](data_and_storage.md)
- **`about the user`** — the notebook's reserved **home page**: the persistent model-of-the-user (the former character sheet). Rides in `user_context` every Topic. → [soki_notebook.md](soki_notebook.md)
- **`notebook_*` tools** — `notebook_page_titles` / `read_page` / `create_page` / `write_page` / `delete_page`. → [soki_notebook.md](soki_notebook.md)
- **Whole-page write / create-before-write** — notebook discipline: a write *replaces* a page (integrate, don't accumulate); a page must be created before it can be written. → [soki_notebook.md](soki_notebook.md)
- **Spam vs drift** — the notebook's two failure axes (too many pages / a page eroding over rewrites), each with its own fix. → [soki_notebook.md](soki_notebook.md)
- **Character sheet** *(superseded)* — the old flat model-of-the-user; now the notebook's `about the user` page. Still the **code** field name (`character_sheet`) until the notebook store lands (an M4 task). → [soki_notebook.md](soki_notebook.md)
- **`user_situation`** — the user's *real-world* setting (named literally to avoid overloading "context"); stored as reusable **presets / "scenes"** of `{ location, description }`. → [data_and_storage.md](data_and_storage.md)
- **Mood-select flow** — the standalone flow that creates a `user_situation` from one of six authored mood images (the image's authored description is what Soki receives). → [new_user_onboarding.md](new_user_onboarding.md)
- **`language_hint`** — a soft, mixed-mode-friendly language preference passed into the prompt. → [technology.md](technology.md)
- **Structured store** — citations + cached online resources, kept for reuse and fact-checking. → [data_and_storage.md](data_and_storage.md)
- **Backup/restore zip** — one-click export of all data + config, and a matching restore. → [data_and_storage.md](data_and_storage.md)
- **Storage split** — small config → localStorage; everything heavy → IndexedDB. → [data_and_storage.md](data_and_storage.md)
- **1BFC ("one big-fat context")** — replay the whole conversation to the model each turn; relies on Opus's 1M window. → [data_and_storage.md](data_and_storage.md)

## The find-the-error mechanic

- **Find-the-error** [decided] — the learning mechanic: Soki states something *almost*-true and the user hunts the error; framed as a **declared game with rules** (so it is not the dishonest fake-naïve questioning the persona avoids). → [interaction_loop.md](interaction_loop.md)
- **Ruse** — the almost-true statement with one planted error; it must actually hold up. → [interaction_loop.md](interaction_loop.md)
- **Two independent verifier calls** — separate checker calls (a citations checker + a structured-output checker) confirm the planted error is real and the rest is sound. → [interaction_loop.md](interaction_loop.md)

## Tech & models

- **Static client / bring-your-own-key** — no backend; the Anthropic API key lives in the browser; cost is capped by provider-side budgets. → [technology.md](technology.md), [model_providers.md](model_providers.md)
- **Anthropic seam** — a thin, Anthropic-native wrapper around the SDK call (deliberately *not* a provider abstraction). → [model_providers.md](model_providers.md)
- **`dangerouslyAllowBrowser`** — the SDK flag (+ the dangerous-direct-browser-access header) that makes browser-direct calls work; verified in the experiments. → [model_providers.md](model_providers.md)
- **Structured outputs** — schema-conforming JSON from the model (`output_config.format` / strict tool use / `messages.parse`). **Mutually exclusive with citations** — so fact-gathering and verification must be separate calls. → [model_providers.md](model_providers.md)
- **Opus is a design dependency** (`claude-opus-4-8`) — the substrate Soki is *written* for. → [model_providers.md](model_providers.md)
- **Haiku for the first tests** (`claude-haiku-4-5`) — deliberately the runtime model during the polish-and-human-test phase (cheap, fast, good enough on content). → [roadmap_and_milestones.md](roadmap_and_milestones.md)
- **Realms vs Anthropic "skills"** — we roll our own realm loader because native skills are code-bearing (wrong fit for pure prose). → [prompt_composition.md](prompt_composition.md)

## Process & conventions

- **Status tags** — every claim carries firmness: **[decided]** (build on it) / **[leaning]** (current preference) / **[open]** (genuinely undecided). → [AGENTS.md](AGENTS.md)
- **Milestones** — **M0, M1, FC1–FC5** (done) → **M2** no-placeholders → **M3** experience layer (the soul) → **M4** personalization & robustness → **M5** find-the-error. An ordering of confidence/value, re-orderable. → [roadmap_and_milestones.md](roadmap_and_milestones.md)
- **Build principle** — the persona is unmeasurable; build for the **first human test** (polish/experience first, so a tester reacts to Soki, not to bugs). → [roadmap_and_milestones.md](roadmap_and_milestones.md)
- **HandOver Protocol / the baton** — session-to-session continuity via `Status.md`. → [../HandOver_protocol.md](../HandOver_protocol.md)
- **Human tests** — the **user is the test driver**; `What_to_test.md` is the by-hand script; the mechanism is in `Human_tests_driver.md`. → [../Human_tests_driver.md](../Human_tests_driver.md)
- **loose_snake_case / Loose_snake_head_case** — the naming standard (snake for most names/files; head-case for classes and class-files; keep DB/SQL/JSON/UI/API cased; prefer full words). → [technology.md](technology.md)
