# De-Commentification plan

## The task

Go through the codebase's comments folder by folder ("Areas", lettered below) and bring every comment in line with the project's comment rules. For each comment found, classify it as **Delete**, **Rewrite**, **Rename**, or **Keep** (see the classification below), and act on that classification. Renaming identifiers is explicitly out of scope for this pass — a bad name gets its comment replaced with `// RENAME_NEEDED` and is left for a dedicated future session.

Scope : `.ts` files only.

Hard rules for this task (from `prompts/De-Commentification_Time.md`):
- No type checking.
- No test running.
- No research runs — if something about a comment's context is unclear, ask the user; never dig through the codebase or online to reconstruct intent.

## Rules — verbatim from `prompts/De-Commentification_Time.md`

Remember: NO morbid or flowery metahphors!
Never use: "kill", "survive", "die", etc.
Use precise technical terms instead: "delete", "remove", "keep", etc.

### Per-file process

For every comment found clasify first:
- **Delete** — restates the code, decorative XML/JSDoc that only repeats the function name, or otherwise adds nothing.
- **Rewrite** — worth keeping but violates a rule as stated (a stray date, a project name, a concrete value that isn't needed, a "what" instead of a "why").
- **Rename** — the name (method, property, etc.) is bad. This is a code change and not part of this task. Resolution: Remove the bad comment and replace with `// RENAME_NEEDED`. Reason: We do a targeted sparate session to find better names (which is really hard btw and therefore out-of-scope here).
- **Keep** — already compliant, leave it.

### Comments — the checklist

* Say why/how. Never what.
* No dates, no versions, no history ("previously", "used to").
* No project/feature names unless truly needed.
* No concrete values unless truly needed to understand the code.
* Delete anything that just restates the code, or a doc block that just * restates the function name.
* Prefer a longer name over a comment at all.

### The golden questions

#### What code change would be needed to make this comment wrong?

Only very little -> bad comment
Massive structural change -> might be ok

#### Does the comment contain information that clearly is in the documentation (API, npm, online, etc)?

Yes -> bad comment

#### Does the comment contain the word "not" or a negation?

It contains negative pharsing without necessity -> bad comment
It contains legitimate warngings that are neither clear from common knowledge, the documentation or the code directly -> might be ok

#### If you completely delete the comment, are we lost?

No -> delete

### Is the content of the comment already contained in the following code and the name?

Yes -> delete

## Does the comment contain links to other files?

Yes -> remove the links

## Line-breaks (in comments)

* Never mechanically hard-wrap mid-sentence.
* Never strip an intentional break.
* Let the editor soft-wrap.

### Hard Rules

- NO TYPE CHECKING
- NO TEST RUNNING (this should be obvious)
- NO Research runs! If something is not clear, ask the user. Never try to understand the context by researching it in the codebase or online.

## Rules — Better Comments and naming (summary, from the global instruction files)

- Comments explain why/how, never what; timeless and general — no dates, versions, project names, or concrete values unless truly needed.
- Prefer a longer, self-explanatory name over a comment.
- Proper XML/doc comments for functions/classes/methods/modules where warranted; avoid inline comments unless necessary.
- No decorative doc block that just restates the function name.
- No history-keeping ("previously", "used to", references to earlier attempts).
- Naming (out of scope to change here, but informs the **Rename** classification): `Loose_snake_head_case` for classes and class-bearing files, `loose_snake_case` for everything else; full English words over abbreviations, except standard ones (`DB`, `SQL`, `JSON`, `UI`, `API`), which keep normal casing; never change preexisting naming outside an explicit renaming session.

## Areas

Each area is one (or a small group of directly related) folder. Work one area at a time: build a todo list of every in-scope file in the area, then work through it file by file, updating the todo list after each one.

- **A** — `src/anthropic/`, `tests/anthropic/` — done
- **B** — `src/otis/`, `tests/otis/` — in progress
  - Remaining in `src/otis/`: `shown_in_chat.ts`, `meeting_opening.ts`, `ruse_generator_tool.ts`, `ruse_generator_flow.ts`, `run_otis_turn.ts`, `realm_tools.ts`
  - Remaining in `tests/otis/`: `otis_user_context.test.ts`, `dynamic_topics.test.ts`, `otis_prose_layers.test.ts`, `ruse_generator_activity.test.ts`, `ruse_generator_templates.test.ts`, `shown_in_chat.test.ts`, `notebook_tools.test.ts`, `person_information_tool.test.ts`, `ruse_generator_flow.test.ts`, `tool_composition.test.ts`, `system_notices.test.ts`, `topic_turn.test.ts`, `topic_opening.test.ts`, `otis_prompt_assembler.test.ts`, `standing_note.test.ts`, `run_otis_turn.test.ts`, `meeting_opening.test.ts`, `soundscape_repertoire.test.ts`, `ruse_generator_tool.test.ts`, `realm_tools.test.ts`
- **C** — `src/pages/` (incl. `src/pages/onboarding/`)
- **D** — `src/thinking_visuals/` (incl. `panels/`, `prompts/`, `thumbnail/`, `visuals/`), `tests/thinking_visuals/`
- **E** — `src/storage/`, `tests/storage/`
- **F** — `src/localisation/`, `tests/localisation/`
- **G** — `src/fonts/`, `tests/fonts/`
- **H** — `src/theme/`, `tests/theme/`
- **I** — `src/visual_representation/`, `tests/visual_representation/`
- **J** — `src/markdown/`, `tests/markdown/`
- **K** — `src/diagnostics/`, `tests/diagnostics/`
- **L** — `src/dev/` (incl. `lab/` and its subfolders — code files only; the `.md`/`.txt` notes in `lab/` are prose, out of scope)
- **M** — `src/preload/`
- **N** — `src/ui/`
- **O** — `src/styles/`
- **P** — root app entry: `src/` root-level files (`app_router.ts`, `initial_route.ts`, `input_shortcuts.ts`, `main.ts`, `inline_css_modules.d.ts`), `tests/` root-level files (`initial_route.test.ts`, `input_shortcuts.test.ts`, `setup.ts`)
- **Q** — `scripts/`
- **R** — `anthropic_experiments/` (the `index.html` / demo files only; the `README.md` files are prose, out of scope)
- **S** — root config: `index.html`, `vite.config.ts`, `tsconfig.json`

Not in scope (static assets / third-party / no code comments): `assets/`, `public/`, `mermaids/`, `external_libs/`, `otis/` (root — Otis persona prose), `.github/`, `.vscode/`, `.claude/`, `dist/`, `node_modules/`, `chrome_user_profile/`, `archive/`.
