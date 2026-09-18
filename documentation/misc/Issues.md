# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into the roadmap milestone and leaves this list.


## sitting notes

`standing_note` is a confusing name. Code entities that use it:

- `src/otis/standing_note.ts` — the module; exports `render_standing_note` and `place_standing_note`.
- `src/otis/run_otis_turn.ts` — calls `place_standing_note`; carries a `standing_note` input field.
- `src/otis/topic_turn.ts` — calls `render_standing_note`; passes `standing_note`.
- `src/pages/onboarding/meet_otis_step.ts` — calls `render_standing_note`; passes `standing_note`.
- The documentation uses the term "standing note", foremost in `otis/prompt_composition.md`.

Rename in a dedicated refactoring session.
