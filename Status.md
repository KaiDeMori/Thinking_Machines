# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M7. Onboarding → meet-Otis → Home → Topic → deferred reveal, with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, the soundscape topic and its listening-suggestion visual, the ruse_generator activity, and transparent failure turns. The built milestones and their design pointers are the roadmap's `## Done`.

M6 (the ruse_generator) and M7 (the transparency rollout) are built and green. Each carries one open thread, both the user's: the authored Otis-facing wording is provisional (`otis/activities/ruse_generator.activity.md`, `otis/system_notices.md`). Live testing is a continuing background effort and looks good so far; the rarer failure states stay opportunistic to verify (offline forces `request_unreachable`).

## Next step

**M8 — Backup / Restore**, the roadmap's next and deliberately last of V1: gather persistence → zip → parse back, mirroring the whole per-user IndexedDB schema plus the per-install key, built once the schema has stopped moving. Open it the usual way — a milestone-opening architecture check first, then a throwaway spike if the API surface needs one. Design pointer: `planning/platform/data_and_storage.md` (§ backup/restore) and the roadmap's M8 entry.

## Pointers

- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- The map of the cascade — `planning/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
