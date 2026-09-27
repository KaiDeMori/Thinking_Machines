# Workflow description

The documentation is rewritten file by file. This file tracks the progress. The workflow is experimental: it changes whenever the rewrite shows a better way.

## Order

1. Documentation.
2. Code.
3. Tests.

The code is almost complete, and the documentation is not. So the documentation is written first, and the code and then the tests follow it.

## Rules

- Claude reads a file under `src/` only with the user's permission for that one file. An agent reads the code instead (Filling a TBD chapter).
- A documentation file may name a folder under `src/`, never a file.
- A documentation file states only correct behaviour. A wrong or misleading statement is worse than no statement.
- A statement that explains how something is not done is raised in the chat and discussed. Its wording is then adjusted, or it is deleted.
- A chapter whose subject is not implemented says "Not implemented."
- A list is introduced without its count: "these libraries", never "three libraries".

## Steps per file

1. Claude reads the file.
2. Claude sorts the file into one of three categories:
   - Direct rewrite — every concept is clear.
   - Salvageable — one or more concepts are unclear, and a few rounds of questions may be needed to clear them.
   - Unclear in general — not even the key concept is understandable. The file is emptied to its title and "TBD", and written anew from the user's answers.
3. Claude opens the discussion of the file in the chat with the filename as an H1 heading, written as a clickable link. Claude then presents the category. For a direct rewrite, Claude explains the key idea and every concept briefly. For the other two categories, Claude briefly names the key idea or the concepts that are unclear. Each key question or concept question gets its own H2 heading in the chat: a letter and a descriptive title, for example "B. Where the vaulted value is defined".
4. Claude and the user edit the file. An emptied file first gets its minimal new version (Writing a file), and its TBD chapters are then filled one at a time (Filling a TBD chapter).
5. When the file is cleared, its box under Files is checked.

The reading in steps 1 to 3 does most of the work: once everything wrong in the old file is sorted out, what is clearly true is the new file.

## Writing a file

The new text of a file is written in this order:

1. Sources. The user's answers in the chat, the files already cleared, and an agent's overview of the code are the sources. A statement from the old file is a claim: it enters the new file only when Claude names it in the chat for the user to check. Where the user's answers and the overview differ, the user's answers hold, because they are the specification and the code follows them. Claude names each difference in the chat, as work for the code phase.
2. Frame. The user's answers decide the core of the file and what leaves it. A subject that belongs to the file and is not known yet gets its chapter, marked "TBD".
3. One subject. The title names the file's subject, and each chapter heading names the chapter's subject. A sentence whose subject is another one leaves the file or the chapter. When an overview covers more than the chapter's subject, the chapter takes only its own part, and the rest waits for the chapter it belongs to. Example: the overview of the diagnostics log also described the console log stream, which belongs to Console helpers.
4. The words of the cleared files. A term defined in a cleared file is used in the exact wording of its definition, so the new file adds no second definition.
5. The reader test. The file answers what a reader who has not read the code wants to know, at the highest level. A reader who knows the code does not need the file. Detail that a small change in the code makes wrong stays out.
6. Positive statements. Every statement says what the app does.
7. Report. In the chat, Claude names every claim taken from the old file and everything left out.

## Writing a chapter

A chapter follows the path of a reader who arrives with the question "how does this work?":

1. The first line names the source folder, so the reader knows where to look. Example: "Source folder: `src/markdown/`."
2. One paragraph says roughly how it works.
3. The next question that reader asks follows, with its answer, and then the question after it. The chapter ends at the first question the reader would rather answer elsewhere: in the code, in the file that owns its subject, or in the running app itself. Examples: after the paragraph on markdown rendering, "which libraries does it use?" gets its answer, and "which options does the parser get?" is a question for the code, so the chapter ends there. In Console helpers, "which helpers are there?" is answered by typing `otis` in the console, so no list of helpers follows.

## Filling a TBD chapter

- One Sonnet agent reads the code and gives an overview. It runs as a one-agent workflow, because only a workflow sets the effort: model `sonnet`, effort `xhigh`.
- The prompt is short and open, and carries no concept from the old file. Only its topic changes per chapter:

  ```
  please give me a high-level overview, how Otis 2 app renders markdown. reason only from the code in `src` folder
  ```

- The overview is the source for the chapter, taken as it stands. This is a deliberate exception to the rule in the global `CLAUDE.md` that every agent claim is checked, and it holds for this workflow only.
- Claude writes the chapter from the overview (Writing a chapter) and names in the chat what it left out.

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
