# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M7. Onboarding → meet-Otis → Home → Topic → deferred reveal, with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, the soundscape topic and its listening-suggestion visual, the ruse_generator activity, and transparent failure turns. The built milestones and their design pointers are the roadmap's `## Done`.

The conversation-history-and-caching overhaul (`planning/Conversation_History_and_Caching_implementation_plan.md`) is complete, all twelve steps built and green. The conversation is now the verbatim `MessageParam[]` transcript exchanged with the model — captured once at write time, replayed by direct concatenation, nothing reconstructed or re-rendered. A standing note (person information plus notebook page titles) rides as its own message, rendered fresh from the stores each request and never stored. Caching (`cache_control` markers) rides every request, now user-configurable rather than fixed — see below. The planning cascade has been re-written against this — see `platform/data_and_storage.md`, `platform/model_providers.md`, `otis/prompt_composition.md`, `otis/notebook.md`, `otis/resolve_and_assemble.md`.

M6 (the ruse_generator) and M7 (the transparency rollout) each carry one open thread, both the user's: the authored Otis-facing wording is provisional (`otis/activities/ruse_generator.activity.md`, `otis/system_notices.md`). Live testing is a continuing background effort and looks good so far; the rarer failure states stay opportunistic to verify (offline forces `request_unreachable`).

Token usage tracking is complete: every response's `usage` block is recorded verbatim and printed as a one-line console verdict, with `otis.usage_report()` / `otis.usage_export()` / `otis.usage_reset()` for per-topic analysis (`platform/model_providers.md`, Token usage tracking).

Prompt caching is now user-configurable: `cache_enabled` and `cache_TTL` (independent localStorage entries, `src/storage/technical_config_storage.ts`) drive a three-way dropdown on the technical config page — 5 minutes / 1 hour / No caching — read fresh per turn and defaulting to the app's prior always-on, 1h behaviour. User-tested and confirmed working (`platform/model_providers.md`, Caching).

## Next step

M8 — Backup / Restore, per `planning/roadmap_and_milestones.md`. It was deliberately deferred until the persistence schema stopped moving; the overhaul above was the thing moving it, so M8 is now unblocked.

## Pointers

- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- The map of the cascade — `planning/INDEX.md`
- The completed overhaul (reference, no longer the active work) — `planning/Conversation_History_and_Caching_implementation_plan.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
