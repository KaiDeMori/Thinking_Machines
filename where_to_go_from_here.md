# Technical tasks

*The real engineering. This is the program's actual work. (Prose/persona authoring is tracked in [planning/roadmap_and_milestones.md](planning/roadmap_and_milestones.md), not here.) Ordering lives in the roadmap; this file is the flat task list.*

## Realm layer

- **Realm code seam (app-state realms).** Give the pure assembler a realm slot so deterministically-triggered realms (which intent is active, find-the-error running) compose into the system context.
  `where:` planning/prompt_composition.md · soki/realms/README.md

- **`read_realm` tool (conversation-driven realms).** A custom tool that lets Soki pull a realm itself, mid-conversation, silently (a sliver of model agency over its own context).
  `where:` planning/prompt_composition.md (loading split) · soki/realms/README.md — `deps:` *Realm code seam*; tool-call plumbing (cf. *Native web tools wiring*)

## Experience layer (the soul — top technical priority)

- **Deferred reveal.** Show nothing while thinking; re-engage via a calm "Show me" gate; pre-render/cache the response so the reveal is instant. (Rebuilds today's synchronous send loop.)
  `where:` planning/thinking_time.md (deferred reveal)

- **Thinking visuals (window / screen / away).** The three internal categories; per-turn choice with the previous turn as default.
  `where:` planning/thinking_time.md

- **Ambient readiness cue.** The thinking visual quietly changes state when Soki is done — no badges, pings, or alerts.
  `where:` planning/thinking_time.md — `deps:` *Deferred reveal*; *Thinking visuals*

- **Theme.** Make the theming system real — actually *apply* light / dark / pastel (today the choice is only recorded; FC5 theme stub → real).
  `where:` planning/technology.md

- **Real Topic titles.** Replace the hardcoded `"example description"` in `topic_store.ts` with a real per-Topic title so the Home shelf is meaningful.
  `where:` src/storage/topic_store.ts

- **Multi-language strings.** i18n of the interface strings (FC5 language stub → real).
  `where:` planning/technology.md

## Structured outputs (cross-cutting de-risk)

- **Structured-output reliability spike.** Confirm Anthropic structured outputs are dependable enough for notebook seeding and the find-the-error checker, before building on them.
  `where:` planning/model_providers.md — *underpins Two independent verifier calls, Notebook seeding*

## Data & onboarding

- **Notebook seeding (`about the user`).** The structured-output call that closes *meet-Soki* and writes the initial home page, replacing the placeholder stub in `meet_soki_step.ts`.
  `where:` planning/soki_notebook.md · planning/new_user_onboarding.md (beat 2 close) · planning/data_and_storage.md — `deps:` *Structured-output reliability spike*; *Meet-Soki opening copy + onboarding script*

- **Notebook store + `notebook_*` tools.** The app-owned page map and the narrow create/read/write/delete tools, so the home page accumulates across turns/sessions (it "grows forever") and Soki can keep extra pages.
  `where:` planning/soki_notebook.md · planning/data_and_storage.md — `deps:` *Notebook seeding*

- **`user_situation` mood-flow.** The standalone mood-select → `{ location, description }` flow with the one-or-many loop; runnable anytime, depends only on the persisted notebook. Replaces the hardcoded "example situation".
  `where:` planning/new_user_onboarding.md (beat 3) · planning/data_and_storage.md — `deps:` *Mood-image set + authored descriptions*

- **Backup/restore zip.** One-click export of all data + config to a downloadable zip, and a matching restore (reuse the "Imaginer" approach).
  `where:` planning/data_and_storage.md (backup/restore)

## Find-the-error mechanic

- **Ruse generator.** Produce an *almost*-true statement on a topic (the planted error), to be framed by the activity prose as a declared game.
  `where:` planning/interaction_loop.md

- **Two independent verifier calls.** Separate checker agents confirm the planted error is real and the rest is sound (e.g. a citations checker vs. a structured-output checker).
  `where:` planning/interaction_loop.md — `deps:` *Structured-output reliability spike*; *Native web tools wiring* (citations)

- **Find-the-error activity wiring.** Activation/teardown of the transient `activity` layer in the loop (consumes the activity prose).
  `where:` planning/prompt_composition.md (activity layer) — `deps:` *Find-the-error activity prose*; *Ruse generator*; *Two independent verifier calls*

- **Human spot-check of ruses.** Confirm the mechanic provably holds up — a factual-correctness check on the planted error (the find-the-error done-when).
  `where:` planning/interaction_loop.md — `deps:` the three find-the-error build items above

## Tools & infrastructure

- **Native web tools wiring.** Pass Anthropic's server-side `web_search` / `web_fetch` (later `code_execution`) alongside the prose.
  `where:` planning/prompt_composition.md (tools) · planning/model_providers.md — *feeds Two independent verifier calls*

- **Soundscapes / SFX tool.** The custom SFX tool plus soundscape selection driven by `user_situation`.
  `where:` planning/soundscapes.md · planning/prompt_composition.md (custom tools)

---

## Priority

The organizing goal is **ready for the first human test** — a complete, polished, placeholder-free app (see `../CLAUDE.md`). Full ordering and milestone arc in [planning/roadmap_and_milestones.md](planning/roadmap_and_milestones.md). The order of attack, top-down:

1. **De-placeholder the journey** — author the four intents + real onboarding copy (prose, tracked in the roadmap) and the **real Topic titles** item above. Kill every "placeholder"/"example" a tester would see.
2. **The experience layer** — deferred reveal, thinking visuals, SFX, real theming (the *soul*; today's synchronous reveal is a temporary skeleton).
3. **Real personalization** — notebook seeding + mood-flow (needs the *structured-output reliability spike* first).
4. **find-the-error** — a delightful learning mechanic, added once the core experience is solid.

Persona/realm authoring is **continuous craft**, never a gate; the realm code seam is a small wiring task, not blocking the first test. Tell me where in this order to start, and I'll go.
