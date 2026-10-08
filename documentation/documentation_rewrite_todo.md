# Documentation rewrite

Tracks the rewrite of the files under `documentation/`, one file at a time, and holds the rules of the rewrite.

## How a file is rewritten

- The order of the work is documentation, then code, then tests: the code is nearly complete and the documentation is not, so the documentation is written first, and the code and the tests follow it.
- Claude reads the file in full and the code its claims rest on, makes the edits the rules decide, and reports in the chat what left the file. The user reads the diff.
- A question is asked only where the user has a real choice: what a file is for, whether a thing is built, what a planned thing is. Zero to two per file, each one sentence with its alternative.
- A statement says what the app does. A wrong or misleading statement is worse than none, and a statement about Otis's behaviour under the prose belongs to the prose. A chapter whose subject is not built says "Not implemented."
- A documentation file names a folder under `src/`, not a file.
- A term defined in `documentation/Terminology.md` or in a cleared file is used in the wording of its definition, so no file adds a second one.
- When the user calls a file cleared, its box below is checked.
- A difference between the documentation and the code that the rewrite settles in the documentation's favour, and a small defect found on the way, are written under Work for the code phase.

## Work for the code phase

- `fill_template` decides membership with `name in values`, which is true for inherited names as well, so a placeholder named like an Object prototype member would resolve to that member; `Object.hasOwn` closes it.
- The key check of the templates against their key lists is not implemented; `documentation/otis/string_templating.md`, The key check, states what exists.
- The description of `person_information_write` passes the refusal classifier on Fable with the two adjectives of its first sentence; a plainer tail for that sentence would move it further from the threshold, checked with the probe's candidate form.
- The comment on `Stored_tool_result` says `tool_name` is recoverable from the transcript and not stored; the row stores it, and `render_entries_to_person` reads it from the row.
- The ruse_generator dispatch ignores the `reason` of `audit_delta_failed`, the model's notes, and Otis reads a fixed sentence that says nothing of them. Each failure section of `otis/activities/ruse_generator.activity.md` tells Otis what happened in plain words: `audit_delta_failed` gets a `{{reason}}` slot, filled the way `input_statement_faulty` is, and `retries_exhausted` and `refused`, whose states carry no payload, say that the cause is not known. The sentences are Otis prose; the user writes them or reshapes a draft.

## For the manual round

- `Otis_Manual.md`, Technical Configuration, names the API key and prompt caching; the code also reads a selected model and a reasoning effort from the technical configuration storage, revealed on that page by a hotkey. Whether the manual states it is decided against `documentation/platform/model_providers.md`, Models, which excludes models from the manual.

## Root

- [x] `INDEX.md`
- [ ] `Otis_Manual.md`
- [ ] `Otis_Manual_writing_guidelines.md`
- [x] `Terminology.md`

## experience/

- [x] `experience/application_flow.md`
- [x] `experience/cloud_worlds.md`
- [x] `experience/conversation_history.md`
- [x] `experience/interaction_loop.md`
- [x] `experience/thinking_time.md`
- [x] `experience/thinking_visuals.md`

## onboarding/

- [x] `onboarding/meet_otis.md`
- [x] `onboarding/onboarding.md`

## otis/

- [x] `otis/notebook.md`
- [x] `otis/prompt_composition.md`
- [x] `otis/realms/realms.md`
- [x] `otis/resolve_and_assemble.md`
- [ ] `otis/ruse_generator.md`
- [x] `otis/string_templating.md`

## platform/

- [x] `platform/data_and_storage.md`
- [x] `platform/internationalisation.md`
- [x] `platform/model_providers.md`
- [x] `platform/technology.md`

## soundscapes/

- [x] `soundscapes/Soundscapes.md`
