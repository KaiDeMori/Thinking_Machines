# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the planning cascade and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end through M7. Onboarding → meet-Otis → Home → Topic → deferred reveal, with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, the soundscape topic and its listening-suggestion visual, the ruse_generator activity, and transparent failure turns. The built milestones and their design pointers are the roadmap's `## Done`.

M6 (the ruse_generator) and M7 (the transparency rollout) are built and green. Each carries one open thread, both the user's: the authored Otis-facing wording is provisional (`otis/activities/ruse_generator.activity.md`, `otis/system_notices.md`). Live testing is a continuing background effort and looks good so far; the rarer failure states stay opportunistic to verify (offline forces `request_unreachable`).

## Next step

**The conversation-history and caching overhaul.** This is not a milestone and sits outside the roadmap. It replaces the reconstructed-at-replay conversation with the verbatim `MessageParam[]` exchanged with the model, persisted as the single source of truth, plus caching and server-side compaction on the same request path.

`planning/Conversation_History_and_Caching_implementation_plan.md` is the de-facto roadmap for the duration and is standalone — read it and continue from its step checklist.

The message-shape design was re-worked mid-overhaul (standing note, topic opening, cache markers); the plan states the corrected design. `planning/Conversation_History_course_correction.md` records where the as-built Steps 1–8 diverge from it and the code changes that restore the match — execute that document first, then continue from Step 9.

While the overhaul runs, the rest of the planning cascade describes the design being replaced and is not to be trusted. Its final step re-writes the cascade and returns this file to a normal milestone baton. M8 (Backup / Restore) waits until then, since it mirrors the very schema this overhaul is moving.

## Pointers

- **The overhaul (current work, supersedes the roadmap)** — `planning/Conversation_History_and_Caching_implementation_plan.md`
- **The course correction (execute before continuing the plan)** — `planning/Conversation_History_course_correction.md`
- Roadmap & milestones (build status + the `[OPEN]` items) — `planning/roadmap_and_milestones.md`
- The map of the cascade — `planning/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
