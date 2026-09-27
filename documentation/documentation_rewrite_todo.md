# Workflow description

The documentation is rewritten file by file. This file tracks the progress.

## Order

1. Documentation.
2. Code.
3. Tests.

The code is almost complete, and the documentation is not. So the documentation is written first, and the code and then the tests follow it.

## Rules

- The code is not read. Reading a file under `src/` needs the user's permission for that one file.
- A documentation file explains how something works, not how it is implemented.
- A documentation file may name a folder under `src/`, never a file. Most documentation files name their folders once, at the beginning.
- A documentation file states only correct behaviour. A wrong or misleading statement is worse than no statement.
- A statement that explains how something is not done is raised in the chat and discussed. Its wording is then adjusted, or it is deleted.

## Steps per file

1. Claude reads the file.
2. Claude sorts the file into one of three categories:
   - Direct rewrite — every concept is clear.
   - Salvageable — one or more concepts are unclear, and a few rounds of questions may be needed to clear them.
   - Unclear in general — not even the key concept is understandable. The file is written from scratch, starting with the user explaining the key idea and the concepts again.
3. Claude opens the discussion of the file in the chat with the filename as an H1 heading, written as a clickable link. Claude then presents the category. For a direct rewrite, Claude explains the key idea and every concept briefly. For the other two categories, Claude briefly names the key idea or the concepts that are unclear. Each key question or concept question gets its own H2 heading in the chat: a letter and a descriptive title, for example "B. Where the vaulted value is defined".
4. Claude and the user iterate over the file and edit it.
5. When the file is cleared, its box under Files is checked.

## Writing a file

The new text of a file is written in this order:

1. Sources. Only the user's answers in the chat and the files already cleared are sources. A statement from the old file is a claim: it enters the new file only when Claude names it in the chat for the user to check.
2. Frame. The user's answers to the key questions and concept questions decide the core of the file and what leaves it. A concept the user has not specified yet stays out.
3. One subject. The title names the file's subject. A sentence whose subject is another one leaves the file.
4. The words of the cleared files. A term defined in a cleared file is used in the exact wording of its definition, so the new file adds no second definition.
5. Effects, not mechanisms. The file states what happens, not how the code does it. A reason is stated as its effect, for example "so a value can only be written in a shape it can be read back in".
6. Positive statements. Every statement says what the app does.
7. Report. In the chat, Claude names every claim taken from the old file and everything left out.

The reading in steps 1 to 3 of Steps per file does most of the work: once everything wrong in the old file is sorted out, what is clearly true is the new file.

# Files

## Root

- [ ] `INDEX.md`
- [ ] `Otis_Manual.md`
- [ ] `Otis_Manual_writing_guidelines.md`
- [x] `Terminology.md`

## experience/

- [ ] `experience/application_flow.md`
- [ ] `experience/cloud_worlds_consolidation.md`
- [ ] `experience/conversation_history.md`
- [ ] `experience/custom_styles_plan.md`
- [ ] `experience/interaction_loop.md`
- [ ] `experience/thinking_time.md`
- [ ] `experience/thinking_visuals.md`
- [ ] `experience/visuals_nomenclature.md`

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

- [ ] `onboarding/meet_otis.md`
- [ ] `onboarding/onboarding.md`

## otis/

- [ ] `otis/notebook.md`
- [ ] `otis/prompt_composition.md`
- [ ] `otis/realms/realms.md`
- [ ] `otis/resolve_and_assemble.md`
- [ ] `otis/ruse_generator.md`
- [ ] `otis/string_templating.md`

## platform/

- [ ] `platform/API_thinking_handling.md`
- [x] `platform/data_and_storage.md`
- [ ] `platform/internationalisation.md`
- [ ] `platform/model_providers.md`
- [ ] `platform/model_refusals.md`
- [ ] `platform/technology.md`

## prose/

- [ ] `prose/Philosophy.md`
- [ ] `prose/Why_is_Otis.md`

## soundscapes/

- [ ] `soundscapes/Soundscapes.md`
- [ ] `soundscapes/authoring_notes/authoring_rules.md`
- [ ] `soundscapes/authoring_notes/choosing_instincts.md`
