# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into the roadmap milestone and leaves this list.

## Progressive asset loading outside onboarding

The onboarding pages wait for their scene image before the first paint. The thinking-visual shelf's thumbnails still load progressively. Revisit if the same pop-in shows up elsewhere.

## Soundscape moderation

One soundscape turn after a climate-change ruse hit the provider's moderation: the model declined to produce misinformation and offered a plain sound suggestion instead. Sporadic, believed fixed, not yet confirmed by repeated testing.

## sitting notes

`standing_note` is a confusing name. Code entities that use it:

- `src/otis/standing_note.ts` — the module; exports `render_standing_note` and `place_standing_note`.
- `src/otis/run_otis_turn.ts` — calls `place_standing_note`; carries a `standing_note` input field.
- `src/otis/topic_turn.ts` — calls `render_standing_note`; passes `standing_note`.
- `src/pages/onboarding/meet_otis_step.ts` — calls `render_standing_note`; passes `standing_note`.
- The documentation uses the term "standing note", foremost in `otis/prompt_composition.md`.

Rename in a dedicated refactoring session.

## Syntax highlighting

Investigate the option of syntax highlighting for fenced code blocks, once the code block overflow defect is settled.
