# Status

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — the current milestone and the current step only; everything else lives in the milestone file and the documentation and is reached **by reference**, never re-cited here.

## Where we are

The code in this repository is Otis 2.

What exists is documented in `documentation/`, starting at `documentation/INDEX.md`. The current milestone file specifies what is planned: its steps with their states, and its `[OPEN]` items. The code is the ground truth for both.

## Current milestone

`Milestones/tests_from_the_documentation.milestone.md`

## Current step

`documentation/experience/`: `open`. The first run's files are judged and the judging is written: the documents are edited, the findings that are the code's are items under Work for the code phase in `documentation/documentation_rewrite_todo.md`, and `tests/experience/thinking_time.test.ts` is built with one expected failure. The behaviours and test files of the edited documents were written anew by a second run; its files are on disk unjudged, `tsc` is clean, and three of its tests fail: in `tests/experience/application_flow.test.ts` the test of Escape with a visual opened by its hotkey, in `tests/experience/conversation_history.test.ts` the test of the `<on_screen>` escaping, in `tests/experience/thinking_visuals.test.ts` the test of the blank screen's swatch. The next session reads the second run's files against their documents, judges the three with the user, deletes the tests that assert the repository, and closes the step. The platform step is `built`: its four test files run green and `tsc` is clean.

## Release of Otis 2

Released on 2026-10-09 from the commit `ffbe30c`, tagged `otis_2`, at `https://peopleoftheprompt.org/Otis_Dio/`. From this line on, stored personal data exists outside the dev environment, and a change of a stored shape needs its upgrade path.

## Pointers

- The map of the documentation — `documentation/INDEX.md`
- The format of a milestone file — `Milestones/milestone.blueprint.md`
