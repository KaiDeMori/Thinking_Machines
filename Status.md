# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The application is deployed, publicly reachable, and in daily use. The conversations in those browsers are real data that no one can reconstruct, which governs every change to a stored shape (`prompts/Project_constraints.md`).

What exists is documented in `documentation/`, starting at `documentation/INDEX.md`. What does not exist yet is in `documentation/roadmap_and_milestones.md`, the only place `[OPEN]` items live. The code is the ground truth for both.

The milestone "Unsent prompts and atomic turns" is closed: built, tested, and browser-checked — `documentation/platform/data_and_storage.md`, Unsent prompts and atomic turns. Within the current milestone, these are built:

- `meeting_without_resume` — `documentation/onboarding/meet_otis.md`.
- The atomic meeting turn, under which a failed turn leaves no trace — `documentation/platform/data_and_storage.md`, The atomic meeting turn.
- Send disabled on whitespace alone, in the meeting and in the prompt box; the rather-not-say offer spent at the first Send; and the Home gate with the meeting note — `documentation/onboarding/meet_otis.md`, The meeting and The close. The plan is `Tasks/meeting_send_and_rather_not_say.md`.

Each of these brought its own tests; the rest of the milestone's tests are reconciled in its closing step.

## Current Milestone

"Meeting polish — the meet-Otis step"

## Next step

"A confirmed-invalid API key is removed"

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
