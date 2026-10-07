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

## misc/

- [ ] `misc/Issues.md`
- [ ] `misc/V2_features.md`
- [ ] `misc/Warning_Icon.md`
- [ ] `misc/claude_code_appreciation_note.md`
- [ ] `misc/first_feature_requests.md`
- [ ] `misc/misc_ideas.md`
- [ ] `misc/otis_update_ideas.md`
- [ ] `misc/polish.md`
- [ ] `misc/the_first_sunday.md`

## onboarding/

- [x] `onboarding/meet_otis.md`
- [x] `onboarding/onboarding.md`

## otis/

- [x] `otis/notebook.md`
- [x] `otis/prompt_composition.md`
- [x] `otis/realms/realms.md`
- [x] `otis/resolve_and_assemble.md`
- [ ] `otis/ruse_generator.md`
- [ ] `otis/string_templating.md`

## platform/

- [ ] `platform/API_thinking_handling.md`
- [x] `platform/data_and_storage.md`
- [x] `platform/internationalisation.md`
- [x] `platform/model_providers.md`
- [ ] `platform/model_refusals.md`
- [x] `platform/technology.md`

## prose/

- [ ] `prose/Philosophy.md`
- [ ] `prose/Why_is_Otis.md`

## soundscapes/

- [ ] `soundscapes/Soundscapes.md`
- [ ] `soundscapes/authoring_notes/authoring_rules.md`
- [ ] `soundscapes/authoring_notes/choosing_instincts.md`
