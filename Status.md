# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — the current milestone and the current step only; everything else lives in the milestone file and the documentation and is reached **by reference**, never re-cited here.

## Where we are

The code in this repository is Otis 2.

What exists is documented in `documentation/`, starting at `documentation/INDEX.md`. The current milestone file specifies what is planned: its steps with their states, and its `[OPEN]` items. The code is the ground truth for both.

## Current milestone

`Milestones/one_install_one_person.milestone.md`

## Current step

Test reconciliation — reopened on 2026-09-27. The code no longer reads stored shapes that nothing writes (`Tasks/Notes/persisted_shape_check.md`, Shapes that nothing writes), and 52 test files are deleted and are written again from scratch. The open questions are in the milestone file, Open decisions.

The last full-suite run was green, before the final changes to `src/anthropic/anthropic_client_seam.ts`, `src/conversation_history/`, and `otis/system_notices.md`; the run on the final state was skipped by decision. `tsc` is clean on the final state.

## Release of Otis 2

[NONE] Note: this means there is no Otis 2 installation in existence at this point in time and all "preserver currently existing user data" considerations are mute until this line gets an actual value.

## Pointers

- The map of the documentation — `documentation/INDEX.md`
- The format of a milestone file — `Milestones/milestone.blueprint.md`
