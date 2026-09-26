# Commit Message Instructions

Write short, literal commit messages.

The commit message should say what changed. It should not say why it changed, how it changed, or what benefit the change is expected to have.

Before writing the commit message, classify the diff by the changed files and visible content. The category is decided before the topic and message.

## `Status.md`

`Status.md` names the current milestone and step. It describes the project, not the commit.

- Never take the message from the text of `Status.md`. Describe what the diff of the other files changes.
- When `Status.md` changes together with other files, the current step name may serve as the topic.
- A commit that changes only `Status.md` is `plan`, and its message names the new step: `plan: Status — Set current step to <step name>`.

## Required Category Decision

Decide the category by these rules, in this order:

1. `minor`: only typos, punctuation, whitespace, numbering, or formatting changed, in any file. A changed value, name, string, or line of logic is never `minor`.
2. `code`: a file that is not markdown changed beyond its comments. This includes mixed commits of markdown and other files.
3. `plan`: every changed file is markdown, and a changed file or heading refers to planning work.
4. `docs`: every other change to documentation or to code comments only.

Planning work has priority over documentation. A markdown-only commit is not automatically `docs`. A markdown-only commit must be `minor`, `plan`, or `docs`, never `code`.

In a markdown-only commit, use `plan` when any changed file or changed heading clearly refers to planning work. Strong signals include filenames or paths containing:

- `plan`
- `task`
- `tasks`
- `todo`
- `decision`
- `design`
- `milestone`

If the only changed file is a markdown file and its filename contains `plan`, the category must be `plan`.

If every changed file is markdown and the content is about planning, tasks, design, decisions, or future implementation work, the category must be `plan`.

Do not use `code` for a markdown-only planning commit.

Use exactly one of these formats:

```text
minor
```

```text
<category>: <topic> — <message>
```

```text
<category>: <topic> — <message>

- <topic>: <change>
- <topic>: <change>
```

Decide the format by these rules, in this order:

1. A `minor` commit uses the `minor` format.
2. A commit with four or more changed files uses the format without a body.
3. A commit that does more than one thing uses the format with a body (Body Rules).
4. Every other commit uses the format without a body.

## Categories

Use the required category decision above before applying these category details.

## minor

Use this only for tiny text, typo, punctuation, numbering, or formatting changes with no meaningful behavior, documentation, or planning change.

The full commit message must be exactly:

```text
minor
```

## plan

Use this for planning, task, design, or decision work.

This includes planning markdown, task lists, design notes, implementation plans, refactoring plans, and planning updates for already implemented code.

## docs

Use this when only documentation or code comments changed.

This includes manuals, guides, API documentation, notes, reference material, external documentation, and explanatory comments.

Do not use `docs` for planning, task, design, or decision work. Use `plan` instead.

## code

Use this only when the commit changes implementation files, runtime behavior, tests, generated assets, wiring, refactoring, fixes, features, file moves, or file deletions.

Do not use `code` just because the markdown mentions code, implementation, architecture, fixes, features, or future work. Markdown that plans implementation work is `plan`. Markdown that explains existing implementation is `docs`.

Use `code` for mixed commits that include any non-documentation implementation change.

## Subject Rules

- Write exactly one subject line, with one category and one topic. Never join several subjects into one line.
- When the commit does more than one thing, the subject names only the largest change.
- Use `plan` before `docs`.
- Make `topic` one to three words.
- Prefer a literal plan title, feature name, system name, document topic, or local project term.
- Never use filenames in the subject. The changed files are already visible in Git.
- Make `message` very short and concrete.
- Describe only visible changes from the diff.
- Do not include motivation, intent, expected impact, or implementation details.
- Do not use a trailing period in the subject.

## Wording Rules

Avoid vague benefit words unless the diff directly contains a concrete measurement, named rule, explicit UI state, or exact changed term that makes the word factual.

Banned filler includes:

- `enhance`
- `improve`
- `improved`
- `for improved`
- `better`
- `clarity`
- `consistency`
- `readability`
- `maintainability`
- `comprehensive`
- `detailed`
- `streamline`
- `user experience`
- `user interaction`
- `visual feedback`
- `user feedback`
- `optimize`
- `flexible`
- `cleanup`
- `misc`
- `to clarify`
- `details`
- `related`
- `various`
- `functionality`

`Update` needs a concrete object and says what the new state is. Prefer a precise verb: add, remove, rename, move, replace, set.

## Body Rules

Add a body when the commit does more than one thing and has at most three changed files. The body lists every change the subject does not name, one line each:

```text
- <topic>: <change>
```

When the commit has a body, always list these in it, however small they look:

- a changed constant, flag, or setting value, with the old and the new value
- an added, removed, or renamed field of stored data
- a changed dependency version
- an added, deleted, or moved file

Body lines follow the wording rules of the subject and may name identifiers. Keep them factual and grounded in observable edits. Do not use the body to explain motivation, expected benefit, or speculation.

## Good Examples

```text
minor
```

```text
plan: Export — Update task list
```

```text
docs: Naming — Rename Alphabet to ABC
```

```text
code: Export — Handle empty zip files
```

```text
code: Report — Add accelerometer summary
```

```text
code: Files — Move image tools
```

```text
plan: Status — Set current step to Export polish
```

```text
code: Export — Add zip download

- Settings: add optional export_format field to stored settings
- Debug: export_debug_mode false → true
```

## Bad Examples

```text
code: Users — Implement user deletion
```

The diff changes only `Status.md`. Describe the diff, never the work `Status.md` reports. Use `plan: Status — Set current step to <step name>`.

```text
code: Store — Export key constant code: Tests — Add restore tests
```

Write one subject line only. With at most three changed files, list further changes in the body.

```text
code: Backup — Add restore from zip

- Settings: add last_backup_date field to stored settings
- Import: add zip reader
- Menu: add restore entry
- Tests: add restore tests
```

The diff changes five files. With four or more changed files, use the format without a body: `code: Backup — Add restore from zip`.

```text
plan: Export — Update handling details
```

Name what changed. `details`, `handling`, and `related` say nothing on their own.

```text
code: Planning — Update implementation plan
```

Use `plan` for markdown-only planning work.

```text
code: Tasks — Update task list
```

Use `plan` for task lists and planning markdown.

```text
docs: Export — Update task list
```

Use `plan` for planning or task work.

```text
fix: Export — Handle empty zip files to avoid crashes
```

Use only the allowed categories and do not include expected impact.

```text
code: Report — Improve report generation
```

Name the concrete changed behavior or artifact instead of using benefit language.

```text
code: Misc — Various changes
```

Use a concrete topic and message.