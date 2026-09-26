# The human tests

Browser checks performed by the user. A session model cannot load the app; the user runs it in the dev environment and reports back. This folder holds the instructions for those runs, one test per folder, with the console snippets next to the instructions.

## Why a test lives here and not in chat

A test written into chat has to be scrolled to, is copied piece by piece, and is gone with the session. A test written here is opened beside the browser, its snippets are copied from files, and a later session can run it again without re-deriving it.

A test here covers what the unit tests cannot show: the behaviour in the real browser, such as a halt notice replacing the page with a stored entry untouched behind it. Ordinary paths the unit tests already assert are not walked again in the browser after a change.

## Layout

One folder per test. Folders may nest by milestone and step; depth is not limited.

```
Tasks/the_human_tests/
  README.md
  <milestone>/
    <step>/
      <test_name>/
        test.md
        <snippet_name>.js
```

- `test.md` holds the instructions.
- Each `.js` file is one console snippet, named for what it does: `corrupt_first_turn_status.js`, `inspect.js`, `restore_first_turn_status.js`.
- Names follow the project standard: `loose_snake_case`, full English words.

## `test.md`

Sections, in this order:

- The purpose: which change the test verifies, with the plan or step it belongs to named by path.
- The preconditions: the environment (dev server, browser), the state (`tabula rasa` or a named backup), and whatever the app must show before step 1.
- The steps: a numbered list, since order matters. Each step names the action and the expected result. Where a snippet is used, the step names the file.
- What to report: which lines the user pastes back, and what the session model expects in them.
- The clean-up: how the state is restored, so the browser is usable afterwards.

A step states the expected result as a fact. A step that cannot state one is not a step.

## Snippets

Every snippet is pasted into the browser console as one block and follows these rules:

- Self-contained: one `async` IIFE, no dependency on another snippet or on a variable left in the console.
- Scoped: it names the store, the key, and the field it touches, resolves them from the current user and the active conversation, and touches nothing else.
- Reversible: a corruption renames a field inside the record instead of deleting it, so the original value stays in the record and no other storage is used as a stash. The restore snippet renames it back and refuses when the record is not in the corrupted state.
- Read-only where possible: an `inspect` snippet reads and reports, and writes nothing.
- One line of output: `console.log` of one line starting with a fixed prefix, `<TEST>_PROBE <action> <JSON>`, so the user pastes one line back and the session model reads structured data. The JSON carries the ids resolved, the action taken, and whatever the session model needs to judge the step, such as `Object.keys` of a record or whether the storage failure notice is on screen.
- A snippet adds no key under the `thinking_machines.` prefix in localStorage, because the backup sweep picks up every key with that prefix. A corruption of an entry that lives under the prefix edits that one entry in place and nothing else.

## Results

The outcome is not recorded in this folder. The session model folds the user's report into `Status.md` at the close of the step, and a defect found by a test becomes a task the ordinary way.
