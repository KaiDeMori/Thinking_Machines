# Status

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — the current milestone and the current step only; everything else lives in the milestone file and the documentation and is reached **by reference**, never re-cited here.

## Where we are

The code in this repository is Otis 2.

What exists is documented in `documentation/`, starting at `documentation/INDEX.md`. The current milestone file specifies what is planned: its steps with their states, and its `[OPEN]` items. The code is the ground truth for both.

## Current milestone

`Milestones/tests_from_the_documentation.milestone.md`

## Current step

`documentation/experience/`: `built`. Every subject document of the folder has its behaviours file and test file under `tests/experience/`; the folder runs green and `tsc` is clean. On 2026-10-12 and 2026-10-13 the user cut the whole test base with a team of agents, under the rule that a test stays when it guards data the person cannot re-create or a bug that is plausible and silent. The cut deleted the expected failures, and the items under Work for the code phase in `documentation/documentation_rewrite_todo.md` say so; its findings for the builders are `Tasks/Notes/wrecking_crew_findings.md`. The platform step is `built`. The next step is the user's to name.

## Release of Otis 2

Released on 2026-10-09 from the commit `ffbe30c`, tagged `otis_2`, at `https://peopleoftheprompt.org/Otis_Dio/`. From this line on, stored personal data exists outside the dev environment, and a change of a stored shape needs its upgrade path.

## Pointers

- The map of the documentation — `documentation/INDEX.md`
- The format of a milestone file — `Milestones/milestone.blueprint.md`
