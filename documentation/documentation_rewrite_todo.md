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

- The description of `person_information_write` passes the refusal classifier on Fable with the two adjectives of its first sentence; a plainer tail for that sentence would move it further from the threshold, checked with the probe's candidate form. The description and the probe stay out of a Fable session, so the item waits for the user or an Opus session. Direction: the description states the call's effect on storage and its one error, and nothing about the content or how it reaches Otis, since the recall message and `otis/notebook_stance.md` carry both in system text; the probe runs on the full request.
- The failure sections of `otis/activities/ruse_generator.activity.md` tell Otis what happened in plain words: `audit_delta_failed` carries `{{reason}}`, which the dispatch fills with the model's notes, and `retries_exhausted` and `refused`, whose states carry no payload, say that the cause is not known. The sentences are Otis prose; the user writes them or reshapes a draft.
- The marker `<shown_in_chat>` and its helpers, `wrap_shown_in_chat` and `escape_shown_in_chat_markers` in `src/otis/shown_in_chat.ts`, are renamed to `on_screen`, the word the renderer and `documentation/otis/ruse_generator.md` already use, because the fragment is on the person's screen at the reveal and "shown" is false at the moment Otis reads the result. The reach is nine code files, four documents, and `otis/chat_legend.md`; the chat legend is Otis prose and the user's edit.

## Root

- [x] `INDEX.md`
- [x] `Otis_Manual.md`
- [x] `Otis_Manual_writing_guidelines.md`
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
- [x] `otis/ruse_generator.md`
- [x] `otis/string_templating.md`

## platform/

- [x] `platform/data_and_storage.md`
- [x] `platform/internationalisation.md`
- [x] `platform/model_providers.md`
- [x] `platform/technology.md`

## soundscapes/

- [x] `soundscapes/Soundscapes.md`
