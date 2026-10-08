# Status

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — the current milestone and the current step only; everything else lives in the milestone file and the documentation and is reached **by reference**, never re-cited here.

## Where we are

The code in this repository is Otis 2.

What exists is documented in `documentation/`, starting at `documentation/INDEX.md`. The current milestone file specifies what is planned: its steps with their states, and its `[OPEN]` items. The code is the ground truth for both.

## Current milestone

`Milestones/otis_1_backup_restore.milestone.md`

## Current step

Test reconciliation: `built`. `tsc` and the build pass, and the human test, `Tasks/the_human_tests/otis_1_backup_restore/the_restore_path/an_otis_1_backup_is_restored/test.md`, passed on 2026-10-09 with an Otis 1 Backup of two named users. The milestone is closed; the next milestone is the user's to name. The tests, written anew from `documentation/`, wait as a milestone of their own. Two items of the code phase are carried in `documentation/documentation_rewrite_todo.md`, Work for the code phase.

## Release of Otis 2

Released on 2026-10-09 from the commit `ffbe30c`, tagged `otis_2`, at `https://peopleoftheprompt.org/Otis_Dio/`. From this line on, stored personal data exists outside the dev environment, and a change of a stored shape needs its upgrade path.

## Pointers

- The map of the documentation — `documentation/INDEX.md`
- The format of a milestone file — `Milestones/milestone.blueprint.md`
