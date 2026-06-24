# Human Tests Driver

How manual, human-run tests are scripted and checked off in this project. This file is **stable** — it explains the mechanism. The moving part it describes, `What_to_test.md`, is **dynamic** and lives separately, so that if it ever gets mangled the protocol itself is never lost.

There is no Selenium here: the **user is the test driver**. `What_to_test.md` is the script they execute by hand — a `tests driver` made of carbon, not code.

## The script: `What_to_test.md`

`What_to_test.md` (repo root) holds the tests and checks the user should perform. It is an **ordered, executable script**, not prose: each entry is precise, brief, and tells the human exactly what to do and what to expect. The agent writes entries as it builds features; the user runs them and marks the outcome.

## Test vs. Check

- **Test** — needs an **action**. *Click the button → expect "foobar" page is shown.*
- **Check** — needs only **reading/observing**, no interaction. *Is the prompt box empty?*

## Entry template

```
N. Test: <short name>     (or "Check: <short name>")
<what to do — to the point, no prose>
Expected: <result or value>
PASS
FAIL
```

The user **deletes the line that does not apply** (so a passed entry keeps only `PASS`). On a `FAIL`, the user usually adds free-text notes underneath explaining what went wrong.

Keep entries numbered and in the order they should be run. State that must be set up by an earlier entry comes first.

## When the script is read

At the **end of a milestone** or **on explicit user request** — not continuously. When read, the agent:

1. **Reports open tests** — any entry still carrying both `PASS` and `FAIL` (i.e. not yet run) must be surfaced to the user; they are pending and need a human run.
2. **Prunes stale tests** — a section from a *previous* milestone whose entries are **all `PASS`** has served its purpose and is removed, keeping the script focused on what still matters.
3. A `FAIL` is never silently pruned — it stays until resolved.

## Keep it lean

`What_to_test.md` carries only what still needs human eyes. Anything explanatory or long-lived belongs elsewhere; this protocol stays safe here, the script stays small and disposable.
