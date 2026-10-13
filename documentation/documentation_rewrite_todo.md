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

- A turn that fails while the person is elsewhere never shows its failure: the Conversation page that was left keeps following the turn in `follow_registered_turn`, renders the failure into its detached elements and dismisses it, so the page the person returns to opens idle. `documentation/experience/thinking_time.md` states that the failure shows once, on return; its test went with the test cut of 2026-10-13, and no test asserts the sentence until the fix brings one.
- The frame line of `conversation_history_search` reads "Capped:" and lists its caps when nothing was cut, where `conversation_history_overview` and `conversation_history_read` read "Capped, but nothing was cut". `documentation/experience/conversation_history.md` states that the frame line says whether a cap cut anything; its test went with the test cut of 2026-10-13, and no test asserts the sentence until the fix brings one.
- A thinking visual opened by its shelf hotkey leaves Escape without a landing: nothing holds focus in the thinking state, the overlay records `document.body` as the element focused before the visual opened, and the page's `return_focus` finds the body connected and not hidden and focuses it instead of applying the state's element, so Escape after the reply is ready does not land on the page's Show me. `documentation/experience/application_flow.md` states that the page applies the state's element when the remembered element is not shown; its test went with the test cut of 2026-10-13, and no test asserts the sentence until the fix brings one.
- The error detail of a conversation history write tool goes to Otis as it is, where the ok statement is wrapped by `wrap_on_screen` and escaped on the way; the errors of `conversation_history_rename_category` put category names into the detail, so a category name that carries an `<on_screen>` marker reaches Otis unescaped. `documentation/experience/conversation_history.md` states that every foreign text in a result has its markers escaped, so a tool result can never claim something is on screen; its test went with the test cut of 2026-10-13, and no test asserts the sentence until the fix brings one.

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
