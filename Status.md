# Status

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — the current milestone and the current step only; everything else lives in the milestone file and the documentation and is reached **by reference**, never re-cited here.

## Where we are

The code in this repository is Otis 2.

What exists is documented in `documentation/`, starting at `documentation/INDEX.md`. The current milestone file specifies what is planned: its steps with their states, and its `[OPEN]` items. The code is the ground truth for both.

## Current milestone

`Milestones/tests_from_the_documentation.milestone.md`

## Current step

`documentation/platform/`: `open`. The code emits the marker `<on_screen>`, and `otis/chat_legend.md` still names it `<shown_in_chat>`; the legend is the user's edit. The one item under Work for the code phase in `documentation/documentation_rewrite_todo.md`, the description of `person_information_write`, waits for the user or an Opus session.

## Release of Otis 2

Released on 2026-10-09 from the commit `ffbe30c`, tagged `otis_2`, at `https://peopleoftheprompt.org/Otis_Dio/`. From this line on, stored personal data exists outside the dev environment, and a change of a stored shape needs its upgrade path.

## Pointers

- The map of the documentation — `documentation/INDEX.md`
- The format of a milestone file — `Milestones/milestone.blueprint.md`
