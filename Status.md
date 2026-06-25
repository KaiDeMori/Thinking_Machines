# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

**M0, M1, and flow correction (FC1–FC5) are complete and verified end-to-end** — `tsc`, `npm test` (30 tests), and `npm run build` all pass. The app walks the full journey: configure key → create user → onboarding → Home → pick an intent → type → layered prompt → Anthropic call → persist the turn → reveal, with draft autosave and crash-resume. The architecture (router, active-Topic pointer, per-user namespacing, the pure assembler, the thin Anthropic seam, the localStorage/IndexedDB split) is solid.

But it runs on **stub** intent markdown, **placeholder** onboarding copy, and hardcoded "example" notebook/situation data. So the *skeleton* is real; the *experience* is not built yet. (`Soki.md` and two realms — `tender`, `scaffold_yield` — are drafted; the four intents and onboarding scripts are still stubs.)

**The priority has been deliberately inverted this session** — see the rewritten `planning/roadmap_and_milestones.md` and the new principle in `CLAUDE.md`. We no longer treat the persona as a de-riskable milestone: persona quality is **untestable** (no eval, no transcript-judging). We author it as well as we can; the only real test is a curious human using the app, and we have testers waiting. So the most pressing work is now a **complete, polished, placeholder-free, enjoyable app**, run on **Haiku** (`claude-haiku-4-5`) for the first tests. Opus 4.8 stays the design substrate Soki is written for.

Also settled: the **notebook** (one app-owned page map per user; home page `about the user`) **supersedes the old "character sheet"** and is now propagated through the whole cascade (`soki_notebook.md` is committed canon; `data_and_storage.md`, `prompt_composition.md`, `interaction_loop.md`, `new_user_onboarding.md`, `what_is_Soki.md`, `thinking_time.md`, `soundscapes.md`, `application_flow.md`, `testing_strategy.md`, `where_to_go_from_here.md`, and the onboarding stub scripts all updated). The only remaining "character sheet" is the **code** field name (`character_sheet`), deliberately deferred — it is renamed when the notebook store is built (an M4 task).

Load-bearing calls (unchanged): we roll our own realm loader (native "skills" are code-bearing — wrong fit for prose); Soki's appearance is left unstated. Persona design rationale lives in `planning/what_is_Soki.md` (the *why*-doc); its evidence base — the research brief + findings and the two Claude's-Character primary sources — is elevated into `planning/foundations/`.

## Next step

**Start M2 — "no placeholders".** Author the four intent layers (`soki/intents/*.intent.md` — 4-line stubs today, yet they ride *every* live call) and the real welcome / explain / intro copy, and give Topics real titles in `topic_store.ts` (today every Topic shows "example description"). Pure authoring + tiny wiring, runs on Haiku, and clears the most glaring half-baked text a tester hits.

The headline of the new priority is **M3 — the experience layer** (deferred reveal, thinking visuals, SFX, real theming): the *soul* of the app and what the testers will actually feel. M2 is the cheap clear-the-decks pass before it. Full re-ordered backlog in `where_to_go_from_here.md`; milestone arc in `planning/roadmap_and_milestones.md`.
