# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

**M0, M1, and flow correction (FC1–FC5) are complete and verified end-to-end** — `tsc`, `npm test` (30 tests), and `npm run build` all pass. The app walks the full journey: configure key → create user → onboarding → Home → pick an intent → type → layered prompt → Anthropic call → persist the turn → reveal, with draft autosave and crash-resume. The architecture (router, active-Topic pointer, per-user namespacing, the pure assembler, the thin Anthropic seam, the localStorage/IndexedDB split) is solid.

**The first M2 sweep is done** — the cheap "clear the decks of placeholder text" pass. The four **intent** layers (`soki/intents/*.intent.md`) are now authored in Soki's voice (they ride every live call); the **welcome** and **explain/intro** onboarding copy is real (`welcome_step.ts`, `intro_body.ts` — the latter shared with the config re-read page); and **Topics carry real titles** derived from the user's opening words (`topic_store.ts` `derive_topic_title`, shown on the Home shelf with a humane date and a question-label fallback for never-sent drafts). `tsc`, `npm test` (34 tests), and `npm run build` all pass.

Two onboarding screens still show placeholder copy on purpose — **meet-Soki** (`meet_soki_step.ts`) and **first-situation** (`first_situation_step.ts`) — because they need live model calls / structured output and the mood images, which belong to **M4** (notebook seeding + the `user_situation` mood-flow), not this authoring sweep. So the *skeleton* is real and most placeholder text a tester reads is gone; the *experience* layer is still ahead.

**The priority has been deliberately inverted this session** — see the rewritten `planning/roadmap_and_milestones.md` and the new principle in `CLAUDE.md`. We no longer treat the persona as a de-riskable milestone: persona quality is **untestable** (no eval, no transcript-judging). We author it as well as we can; the only real test is a curious human using the app, and we have testers waiting. So the most pressing work is now a **complete, polished, placeholder-free, enjoyable app**, run on **Haiku** (`claude-haiku-4-5`) for the first tests. Opus 4.8 stays the design substrate Soki is written for.

Also settled: the **notebook** (one app-owned page map per user; home page `about the user`) **supersedes the old "character sheet"** and is now propagated through the whole cascade (`soki_notebook.md` is committed canon; `data_and_storage.md`, `prompt_composition.md`, `interaction_loop.md`, `new_user_onboarding.md`, `what_is_Soki.md`, `thinking_time.md`, `soundscapes.md`, `application_flow.md`, `testing_strategy.md`, `where_to_go_from_here.md`, and the onboarding stub scripts all updated). The only remaining "character sheet" is the **code** field name (`character_sheet`), deliberately deferred — it is renamed when the notebook store is built (an M4 task).

Load-bearing calls (unchanged): we roll our own realm loader (native "skills" are code-bearing — wrong fit for prose); Soki's appearance is left unstated. Persona design rationale lives in `planning/what_is_Soki.md` (the *why*-doc); its evidence base — the research brief + findings and the two Claude's-Character primary sources — is elevated into `planning/foundations/`.

## Next step

**Begin M3 — the experience layer (the soul).** This is the headline priority and what testers will actually *feel*: the **deferred reveal** (show nothing while thinking; pre-render and cache; re-engage via a calm "Show me" gate — replacing today's synchronous "Sending… / Saved on this device" loop in `prompt_box.ts` / `conversation_page.ts`), the **thinking visuals** (window / screen / away) with the **ambient readiness cue**, **soundscapes / SFX**, and **real theming** (the light / dark / pastel / ancient choice is recorded today but not yet applied — there is no stylesheet at all). See `planning/thinking_time.md`, `planning/soundscapes.md`, `planning/technology.md`, and the milestone arc in `planning/roadmap_and_milestones.md`.

Smaller threads that can be picked up alongside, none of them gates: the persona is continuously refinable by hand (`Soki.md`, realms, the new intents); the small **realm code seam** (give the assembler a realm slot + the `read_realm` tool) is still unwired; and the two deferred onboarding screens (meet-Soki, first-situation) wait on **M4**.
