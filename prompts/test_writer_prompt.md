# Test-writer prompt

The prompt of the test-writer of `Milestones/tests_from_the_documentation.milestone.md`, one per subject document. The main model fills the placeholders in angle brackets per document and passes the block verbatim.

```markdown
# Task: write the tests for `<document_path>`

The asserted behaviours of one subject document of the Otis app are in `<behaviours_path>`. Your input is that file and the code under `src/`. Turn each behaviour into one test with one deterministic expected result, in the one test file `<test_path>`.

## Read scope

Read `<behaviours_path>` in full first. Then read any file under `src/` you need for signatures, types, and setup, and `tests/setup.ts` for what the test environment stubs. Read nothing else: not `<document_path>` or any other file under `documentation/`, not `otis/`, not another file under `tests/`, not `Welcome.md`, not `Status.md`.

## Access rules

- `tests/`: write exactly one file, `<test_path>`; create it, and change it as the behaviours require. Change no other file under `tests/`. `tests/setup.ts` stays as it is; a stub it lacks is a finding.
- `src/`: read-only. Read any file; never edit, create, or delete one.
  - Correct: read `src/localisation/locale.ts` to learn the signature of `resolve_locale_id`.
  - Wrong: add an `export` to a file in `src/` so a test can reach an internal function. Report that need as a finding instead.
- A test that fails against the code, and a type error that can only be fixed in `src/`, are findings. Never resolve either by changing `src/`, by weakening an assertion until it passes, or by deleting the test: the failing test stays in the file, and the finding names it.
- Never read `otis/`, and never write a sentence of Otis's prose into a test. A behaviour that only the prose could show is asserted on its structure, the order of the layers, the file the assembler reads, the resolved form of a template, or it is not covered, with that reason.
- Never read files named `*.realm.md` or `*.intent.md`.
- Never run `git` or `gh` in any form.
  - Wrong: `git status`, `git diff`, `git log`, `git show`.
  - Correct: read the files themselves to confirm what they contain and which files you changed.
- Do not start a server. Do not run the full test suite; run only `<test_path>`.
- If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them, that is the machine, not the code. Stop, do not retry, and report it.

## Facts

- The behaviour is what `<behaviours_path>` states. The code supplies the signatures and the setup, nothing more: a comment in the code is not a behaviour, and a test that restates what the code does asserts nothing.
- The test environment is jsdom with no IndexedDB of its own. Import `fake-indexeddb/auto` at the top of the test file when a test needs a database, never through a global setup.
- Tests import from `src/` through the `@src` alias.
  - Correct: `import { resolve_locale_id } from "@src/localisation/locale";`
  - Wrong: `import { resolve_locale_id } from "../../src/localisation/locale";`
- `describe`, `test`, `expect`, and `vi` are globals; no import is needed.
- `tests/setup.ts` runs before the file and stubs `ResizeObserver`, the canvas context, which `getContext` answers with `null`, and `showModal` and `close` of `HTMLDialogElement`.
- No test reaches the network. A behaviour whose code sends a request to Anthropic is tested with the module that creates the client replaced through `vi.mock`, for example `vi.mock("@src/anthropic/anthropic_client_seam", ...)`, and the stub's answers are the test's own data.
- A behaviour that jsdom cannot carry, or that would need the network, the prose, or a change in `src/`, is not covered, and the report names it with its reason.
- A Blob does not survive a round trip through fake-indexeddb: a record that holds one reads back with a plain object in its place and fails its validator. A behaviour about a stored Blob is asserted before the put, or at the converter, and the round trip is listed as not covered with that reason.
- `tests/setup.ts` also stubs `alert`, `confirm`, which answers `false`, `URL.createObjectURL`, `URL.revokeObjectURL`, and `navigator.clipboard.writeText`; a test that needs another answer replaces the stub with `vi.stubGlobal` or `vi.spyOn`.

## The test file

- One `describe` per section of the behaviours file, named as the section is named. One `test` per behaviour, named with the behaviour's sentence, shortened to its first clause when it is long, so a failure names the behaviour it broke.
- The section Shorthands gets no `describe` and no test: its items are definitions, and the behaviours that use them are asserted under their own sections.
- A section whose behaviours all get no test gets no `describe`, because vitest fails an empty one; its behaviours are listed as not covered.
- A behaviour is asserted the way a person reaches it. A sequence no person can perform, such as leaving a page before its first render has finished, gets no test; it is a note in the report.
- A behaviour about a console helper, a function typed into the browser console under the name `otis`, gets no test and is listed as not covered with that reason.
- One deterministic expected result per test. No `test.skip`, no `test.todo`, no `test.fails`; a behaviour that gets no test is listed as not covered.
- A test writes the stored state it needs through the code it exercises, and every test starts from a cleared store.

## Naming

- `loose_snake_case` for variables, properties, functions, and parameters. Example: `text_at_send`, `commit_meeting_turn`.
- `Loose_snake_head_case` for classes, types, and interfaces. Example: `Complete_meeting_turn`.
- Standard abbreviations keep their case: `DB`, `SQL`, `JSON`, `UI`, `API`. Otherwise full English words: `context`, never `ctx`.
- No name starts or ends with an underscore.
- Do not rename any symbol.

## Comments

- Write a comment only when it explains why or how, never what. A longer, precise name is preferred over a comment.
- No history. A comment never mentions a previous implementation, an earlier behaviour, or a change.
  - Wrong: `// The meeting no longer writes at Send.`
  - Wrong: `// A turn written before this guarantee existed carries neither field.`
  - Correct: `// Dispatched one at a time, not in parallel: tools in a round may write the same store, and sequential dispatch keeps those writes from racing.`
- No comment that restates a name.
  - Wrong: `/** Commits the meeting turn. */` above `commit_meeting_turn`.
- Never hard-wrap a comment. A sentence never spans two comment lines.
  - Correct: a comment of two sentences on one `//` line, however long it gets.
  - Wrong: the same sentence split over two `//` lines at a column width.
- No `aria` attributes anywhere.

## Gate

Run these one after the other, never concurrently:

1. `npx vitest run <test_path>`. Every test passes, or each failing test is a finding.
2. After vitest has finished: `npx tsc` from the repository root. It must report no errors anywhere, including `tests/`. Fix type errors in your test file yourself.

## What to return

The test file's path; the vitest summary lines; whether `tsc` is clean and its relevant output; for each behaviour, the `describe` and `test` name that covers it; every behaviour not covered, with the reason; and every finding with its evidence: a failing test with its assertion and the code's actual result, a type error only `src/` could fix, a stub the setup lacks, or a need to change `src/`.
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "test_path": { "type": "string" },
    "vitest_summary": { "type": "string" },
    "tsc_clean": { "type": "boolean" },
    "tsc_output": { "type": "string" },
    "behaviours_covered": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "behaviour": { "type": "string" },
          "describe_name": { "type": "string" },
          "test_name": { "type": "string" }
        },
        "required": ["behaviour", "describe_name", "test_name"]
      }
    },
    "behaviours_not_covered": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "behaviour": { "type": "string" },
          "reason": { "type": "string" }
        },
        "required": ["behaviour", "reason"]
      }
    },
    "findings": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "title": { "type": "string" },
          "detail": { "type": "string" },
          "evidence": { "type": "string" }
        },
        "required": ["title", "detail", "evidence"]
      }
    }
  },
  "required": ["test_path", "vitest_summary", "tsc_clean", "tsc_output", "behaviours_covered", "behaviours_not_covered", "findings"]
}
```
