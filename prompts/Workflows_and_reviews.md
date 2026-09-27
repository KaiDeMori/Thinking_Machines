# Workflows and reviews

Read this when you are about to use a workflow, work with spawned agents, or run an adversarial review. Spawning any agent needs the user's permission first — that rule lives in `CLAUDE.md`.

The main model is the model of the chat session. Every other model in a run is an agent.

## The standard sequence

One step of a milestone runs through this sequence of phases. The step lives in its milestone file, whose format `Milestones/milestone.blueprint.md` defines, and `Status.md` names the current milestone file and the current step.

1. Discussion — the main model and the user close every decision of the step in chat, one at a time. The main model then writes the decisions into the step in the milestone file, in one piece, and removes the `[OPEN]` items they close. From here on the step, together with the milestone's Terminology, Facts, Decisions, and Out of scope, is the specification. A step is planned only when no `[OPEN]` item blocks it.
2. Plan — one Opus planner writes the plan file `Tasks/<step_name>.md`. The main model then sets the step's state to `planned` and records the plan path.
3. Review — Sonnet reviewers check the plan against the code, one reviewer per area.
4. Judging — the main model reads the plan and the findings, judges each finding against the code, and amends the plan.
5. Implementation — Sonnet implementers, one per implementation step, in order.
6. Tests — one Sonnet test-writer.
7. Verification — the main model runs the full test suite, then `tsc`, then reviews the result.
8. Documentation — the main model writes every statement the plan's section Documentation names, against the code as built. The documentation describes what works, so it is written once the tests pass.
9. Close — the main model decides whether the step needs a human test and, if it does, writes it (`Tasks/the_human_tests/README.md`). It sets the step's state to `built` and updates `Status.md`.

The main model does not read the plan between phases 2 and 3, and does not look at the code between phases 5 and 6. What it has not seen, it cannot steer. Two workflows enforce this: the first runs phases 2 and 3, the second runs phases 5 and 6, and each returns only what its script returns.

Delegating the work does not remove the main model's own checks. The sequence places them at phases 4 and 7.

The user approves the run before the first workflow starts. That approval covers the access to `tests/` and the full-suite run this sequence describes.

## Roles

Source and tests are never one agent. An agent that owns both makes an old assertion pass by bending the code.

### Main model

- Closes the decisions with the user and writes them into the step in the milestone file.
- Gives the planner the milestone file, the step name, and the facts it established against the code for this step.
- Writes every agent prompt, in the strict register. The user reads the prompts and the transcripts.
- Judges the findings. A finding is an unverified claim, and false positives occur. Judging a finding means reading the code the finding points at. An empty review is a claim as well; check it against a search of your own.
- Amends the plan.
- In Verification: runs the full suite, then `tsc`; reviews the source against the plan's design, the documentation, and the tests; fixes small defects itself; after its own test edits, runs the changed test files, then `tsc`.
- In Documentation: writes every statement the plan's section Documentation names, following `documentation/INDEX.md`, section "Conventions".
- In Close: decides on a human test, sets the step's state, and updates `Status.md`.
- Owns the milestone file, `Status.md`, and `documentation/`. No agent edits any of them.

### Planner — Opus

- Reads the milestone file, the documentation, and the code. Never reads `tests/`: planning reasons from the code only.
- Writes only the plan file.
- Returns only the plan path and the number of implementation steps.

### Reviewers — Sonnet

- One reviewer per area of the plan. A plan that spans several areas gets one reviewer per area, because each lens finds defects the others do not. Completeness and documentation is one of the areas.
- Read-only. Never read `tests/`.
- Every finding carries its code evidence. An empty list is a valid result.
- Mandatory after every plan. Beyond that, an adversarial review is a deliberate choice, not a default step.

### Implementers — Sonnet

- One implementer per implementation step, run in order. Each reads the whole plan and implements its own implementation step only.
- Never read `tests/`. Never edit `documentation/`.
- Gate: `tsc` reports no errors. In an implementation step whose removal breaks test files, the gate is `tsc` without errors in `src/`, and the errors in `tests/` are listed, not fixed.
- The workflow stops when a gate fails.

### Test-writer — Sonnet

- Full read and write access to `tests/`, and `src/` read-only. One boundary at a folder edge is easier to hold than a partial boundary inside the agent's own working folder, and the capacity it frees goes into the tests.
- Writes the tests from the plan's asserted behaviours and from the code. The existing tests are replaceable.
- A test that fails against the code, and a type error that can only be fixed in `src/`, are findings for the main model.
- Gate: the targeted vitest run, then `tsc`, one after the other. Vitest does not typecheck, and `tsconfig.json` includes `tests/`, so a test file can fail `tsc` while every case passes. The prompt writes the `tsc` step out: an agent told only that its gate is "tests plus typecheck" skipped `tsc` and handed back type errors.
- A test in doubt is deleted and written from scratch; that is the default. The main model deletes the test and spawns one Sonnet agent through the Agent tool, model `sonnet`, under the test-writer prompt below. The Agent tool takes no effort setting.
- That agent takes the expected results from the intended behaviour: the plan's section Asserted behaviours and the milestone file. The current code supplies the signatures and the setup. A test that restates what the code does passes by construction and asserts nothing.

## The plan file

The plan of one step is the plan file `Tasks/<step_name>.md`. The planner prompt below fixes its sections: the title, Design, Implementation steps, Documentation, Asserted behaviours, Out of scope.

### Title

`# <step name>`, then one paragraph naming the step in the milestone file as the specification.

### Design

The complete specification of the code change. An implementer who was not in the Discussion carries out every implementation step without asking a question.

It contains:

- One H3 per unit: a module, a function, a page, or a store.
- New and changed identifiers in backticks, spelled as the code spells them, with their signatures. Code blocks for signatures and short bodies.
- The behaviour per case, including every failure path.
- Every comment text the code receives, verbatim.
- An H3 "What does not change" for the adjacent code that stays as it is.

It does not contain:

- The order of work, documentation wording, or tests.
- Reasons the milestone file already states. Design names the decision instead.
- Anything learned from `tests/`. The planner reasons from the code only.
- Line numbers.

### Implementation steps

The order of work. One implementer carries out one implementation step.

It contains:

- A numbered list, because the order matters.
- Per implementation step: a title, each file it changes with what changes there by reference to Design, and the gate with the reason it holds.
- The gate: `tsc` reports no errors. For a removal that breaks test files: no errors in `src/`, and the broken test files listed. For a markdown-only implementation step: `tsc` is not run.

It does not contain:

- Design detail that Design does not hold.
- Tests. The test-writer works after the last implementation step, from Asserted behaviours.
- Documentation. The main model writes it after Verification.
- A removal ahead of the implementation step that rewrites its callers. Every implementation step ends with a tree for which `tsc` reports no errors.

### Documentation

Every file and section in `documentation/` whose statement the step changes. The main model writes the statements in the phase Documentation, against the code as built.

It contains:

- One list item per file, its path in backticks.
- Per file: the names of the sections it changes, as sub-items.

It does not contain:

- Statement text. A statement written before the tests pass describes a design, not what works, and is written twice when the code changes on the way.
- The milestone file and `Status.md`. The main model updates both in Close.

### Asserted behaviours

The test-writer's input. The test-writer has not seen the Discussion.

It contains:

- One H3 per unit under test.
- One observable behaviour per item, each with one deterministic expected result.
- The definition of every shorthand the items use, ahead of the first item.
- Behaviours a later step changes, named as not to be asserted.

It does not contain:

- Test file names or test code. The test-writer owns `tests/`, and the planner never reads it.
- A vague result such as "works" or "is handled".

### Out of scope

The milestone's Out of scope items and the other steps of the milestone, each with the boundary where it touches this step.

## Writing agent prompts

- Use the prompt blocks below verbatim, and fill the placeholders in angle brackets per step. The concrete examples inside the blocks stay as they are, even when they name code from another step: a concrete example holds an agent better than a placeholder does.
- Every house rule an agent must follow goes into its prompt with a correct and a wrong example. A rule without an example is ignored: implementers hard-wrapped their comments against a plain rule, and none did once the example was there.
- Every agent returns structured output through a schema, and the schema carries only what the main model needs next.
- Every agent and every workflow stage states its model and its effort explicitly. Never Fable.

## Agent claims are unverified

Verify every claim an agent makes against the code and the documentation before relaying it. A report can omit a file it changed and still read as complete, and workflow agents have produced fictional statements and missed details.

A word such as "untracked" in a report comes from the repository status the harness shows every agent at start, not from a git command. Whether an agent ran git shows in its transcript. Search the tool calls, not the whole transcript: the harness's own tool descriptions mention git in every transcript.

## The two workflows

### Plan and review

1. The planner: model `opus`, effort `high`, the planner schema.
2. The reviewers, in parallel: model `sonnet`, effort `high`, the findings schema, one prompt per area.
3. The script returns the plan path, the number of implementation steps, and the findings per area.

### Implementation and tests

1. The implementers, in a loop over the implementation steps: model `sonnet`, effort `high`, the implementer schema. When `gate_passed` is false, the script stops and returns the reports so far.
2. The test-writer: model `sonnet`, effort `high`, the test-writer schema.
3. The script returns every implementer report and the test-writer report. The main model reads them only after the workflow has ended.

## Prompt blocks

The wording below produced a run without drift, without git use, and without hard-wrapped comments.

### Planner prompt

```markdown
# Task: plan the step "<step name>"

You are the planner for one step of a milestone of the Otis app. You write exactly one file, the plan file `<plan_path>`. You change no source file, no test file, and no other documentation file.

## What to read

1. `documentation/INDEX.md`.
2. `<milestone_path>`: the chapters Terminology, Facts, Decisions, and Out of scope, and in the chapter Steps the step "<step name>". Together they are the specification. Their decisions are closed; do not reopen them.
3. <the documentation files and sections the step touches>
4. The code: <the files the step touches>, and every further file the design touches.

## Access rules

- Write only `<plan_path>`.
- Never open, list, or search the `tests/` folder.
- Never read files named `*.realm.md` or `*.intent.md`.
- Never run `git` or `gh` in any form. Wrong: `git status`, `git diff`, `git log`. Correct: read the file itself to learn what it contains.
- Do not run the test suite, a build, or any server.

## Facts established against the code

<one list item per fact the main model verified in the code for this step and the milestone file does not state, naming the file and the symbol>

## Scope

In scope: the step "<step name>", including the list of documentation statements it changes.

Out of scope: the other steps of the same milestone. Do not plan them, and do not remove code they own.

<one list item per other step of the milestone, with the boundary where it touches this step>

## The plan file

Write the plan to `<plan_path>` with these sections:

1. `# <step name>`, then one paragraph naming the step in `<milestone_path>` as the specification.
2. `## Design`: <the design questions the plan answers>.
3. `## Implementation steps`: a numbered list, because the order matters. Each step names the files it changes and what changes in each. Every step ends with a tree for which `tsc` reports no errors. When a removal would break the build until a later step rewrites its callers, the removal belongs to that later step. Implementation steps never touch `tests/` or `documentation/`; a separate test-writer works after the last step, and the main model writes the documentation after the tests pass.
4. `## Documentation`: each file under `documentation/` and each section in it whose statement the step changes, as paths and section names only, without statement text. The main model writes the statements after the tests pass. `<milestone_path>` and `Status.md` are not part of this section; the main model updates both at the close.
5. `## Asserted behaviours`: the observable behaviours the test-writer turns into tests. One behaviour per list item, each with one deterministic expected result. The test-writer has not seen this discussion.
6. `## Out of scope`: the items listed above.

Write the plan so that an implementer who has not seen this discussion can carry out each step without asking a question.

## Writing rules for the plan

- Plain, precise engineering English. Short sentences. No metaphors.
- Refer to code by its identifier, in backticks, spelled exactly as the code spells it. Never paraphrase an identifier into an English word.
- No line numbers anywhere. Refer to functions, sections, and symbols by name.
- Never hard-wrap prose. A paragraph is one line in the file; a line break separates points, never a sentence.
  - Correct: "The commit appends the complete turn first. It then replays the staged writes." written on one line.
  - Wrong: the same two sentences broken across lines after a fixed column width.
- Headings for structure, unordered lists for items, numbered lists only where the order matters. No bold lead-in standing in for a heading.

## What to return

Return only the plan path and the number of implementation steps.
```

### Reviewer prompt

```markdown
# Task: adversarial review of a plan against the code

A planner wrote `<plan_path>` for the step "<step name>" in `<milestone_path>`. The step, together with the milestone's Terminology, Facts, Decisions, and Out of scope, is the specification. Your job is to find defects in the plan: statements about the code that are false, designs that break under the code's actual behaviour, missing cases, and implementation steps that leave the tree failing `tsc`.

You review one area. <number> other reviewers cover the other areas.

Read the milestone file, then the plan, then the code in your area. A finding counts only when you have read the code that shows it; name the file and the symbol. A finding may state that a decision in the milestone file conflicts with the code; say so explicitly in the defect. When the plan is correct in your area, return an empty list; an empty list is a valid result.

Out of scope for findings: <the milestone's out-of-scope items>; the other steps of the milestone.

The plan's section Documentation lists paths and section names without statement text; the main model writes the statements after the tests pass. That is not a defect.

## Access rules

- You change no file. You only read.
- Never open, list, or search the `tests/` folder.
- Never read files named `*.realm.md` or `*.intent.md`.
- Never run `git` or `gh` in any form. Wrong: `git status`, `git diff`, `git log`, `git show`. Correct: read the file itself to learn what it contains.
- Do not run the test suite, `tsc`, a build, or any server.

## Your area: <area name>

<the files of the area>. Check at least:

- <one item per property the reviewer checks>

Return the findings.
```

The area "completeness and documentation", filled in:

```markdown
## Your area: completeness and documentation

Check at least:

- Every reference in `src/` to a symbol the plan removes or replaces (<the symbols>, and any other the plan names) is handled by a step.
- Every implementation step ends with a tree for which `tsc` reports no errors, judged by reading the code each step changes and every caller of it.
- Code comments in `src/` that describe the replaced behaviour, for example in <files>.
- Every statement under `documentation/` that describes the replaced behaviour appears in the plan's section Documentation, as a path and a section name. Search the whole folder, including `documentation/Otis_Manual.md`.
- The plan's section Documentation names nothing about the console helpers under `src/dev/`, which never appear in `documentation/`.
- The plan stays inside its step and does not implement another step of the milestone.
- The asserted behaviours cover every behaviour the step specifies, each with one deterministic expected result.
```

### Implementer prompt

```markdown
# Task: implement step <n> of the plan "<step name>"

The plan is `<plan_path>`. Read the whole plan first; its section "Design" specifies the code, and its section "Implementation steps" lists the steps. You implement step <n>, "<step title>", and nothing else. Other implementers did the earlier steps and do the later ones; their work is already in the files or comes after you.

Change exactly what step <n> names. Do not implement another step, do not improve code the step does not name, and do not reformat untouched code. When the plan and the code disagree, follow the plan where it is unambiguous and report the disagreement; when the plan is ambiguous, choose the reading that matches the section "Design" and report it.

## Access rules

- Never open, list, or search the `tests/` folder.
- Never read files named `*.realm.md` or `*.intent.md`.
<the no-git block>
- Do not run vitest, a build, or any server.
<the out-of-memory block>

<the naming block>

<the comments block>

<one of the three gate blocks>

## What to return

The step number, every file you changed or created, whether the gate passed, the relevant `tsc` output (or "not run" for a markdown-only step), every expected error in a file under `tests/`, and every deviation from the plan with its reason.
```

### Test-writer prompt

```markdown
# Task: write the tests for the step "<step name>"

The step is implemented in `src/`. The plan is `<plan_path>`. Your input is its section "Asserted behaviours" and the code in `src/`. Turn each asserted behaviour into a test with one deterministic expected result.

## Access rules

- `tests/`: full read and write access. Create, change, and delete test files as the behaviours require. Treat the existing tests as replaceable.
- `src/`: read-only. Read any file; never edit, create, or delete one.
  - Correct: read `src/storage/meeting_turn_commit.ts` to learn the signature of `commit_meeting_turn`.
  - Wrong: add an `export` to a file in `src/` so a test can reach an internal function. Report that need as a finding instead.
- A test that fails against the code, and a type error that can only be fixed in `src/`, are findings for the main model. Never resolve either by changing `src/`, and never by weakening an assertion until it passes.
- Never read files named `*.realm.md` or `*.intent.md`.
<the no-git block>
- Do not start a server. Do not run the full test suite; run only the test files you created or changed.
<the out-of-memory block>

## Facts

<one list item per fact: the existing test files that use removed identifiers, the test files to create, an existing test that shows the pattern, and the module to mock to reach the code under test>
- The test environment is jsdom with no IndexedDB of its own. Import `fake-indexeddb/auto` at the top of each test file that needs a database, never through a global setup.
- Tests import from `src/` through the `@src` alias.
- <the behaviours a later step changes, which the tests do not assert>

## Existing tests

- Before you delete a test, name the behaviour it asserts and the test that asserts that behaviour afterwards. A behaviour that no test asserts afterwards is rewritten against the new code, not deleted.
- A test whose name describes a behaviour the step removes is renamed after the behaviour it asserts.
- A test that asserts that something did not happen checks after pending work has had a chance to run, never synchronously right after the triggering event.

<the naming block>

<the comments block>

## Gate

Run these one after the other, never concurrently:

1. `npx vitest run` with every test file you created or changed as arguments. Every test passes, or each failing test is a finding.
2. After vitest has finished: `npx tsc` from the repository root. It must report no errors anywhere, including `tests/`. Fix type errors in test files yourself.

## What to return

The files you created, changed, and deleted; the vitest summary lines; whether `tsc` is clean and its relevant output; for each asserted behaviour, the test file and test name that covers it; every asserted behaviour you did not cover, with the reason; and every finding.
```

### Shared blocks

The no-git block:

```markdown
- Never run `git` or `gh` in any form.
  - Wrong: `git status`, `git diff`, `git log`, `git show`.
  - Correct: read the files themselves to confirm what they contain and which files you changed.
```

The out-of-memory block:

```markdown
- If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them, that is the machine, not the code. Stop, do not retry, and report it.
```

The naming block:

```markdown
## Naming

- `loose_snake_case` for variables, properties, functions, and parameters. Example: `text_at_send`, `commit_meeting_turn`.
- `Loose_snake_head_case` for classes, types, and interfaces. Example: `Complete_meeting_turn`.
- Standard abbreviations keep their case: `DB`, `SQL`, `JSON`, `UI`, `API`. Otherwise full English words: `context`, never `ctx`.
- No name starts or ends with an underscore.
- Do not rename any symbol the step does not name.
```

The comments block:

```markdown
## Comments

- Write a comment only when it explains why or how, never what. A longer, precise name is preferred over a comment.
- Use every comment text the plan gives, verbatim.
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
```

The gate block for a code step:

```markdown
## Gate

Run `npx tsc` from the repository root when the step is done. It must report no errors. Fix every error your step causes in `src/`.
```

The gate block for a removal step that breaks test files:

```markdown
## Gate

Run `npx tsc` from the repository root when the step is done. It must report no errors in any file under `src/`. `tsconfig.json` includes `tests/`, so errors in files under `tests/` that import a removed identifier are expected: list each of them in your report and do not fix them. A test-writer handles them after you.
```

The gate block for a markdown-only step:

```markdown
## Gate

This step changes only markdown. Do not run `tsc`.
```

### Schemas

The planner:

```json
{
  "type": "object",
  "properties": {
    "plan_path": { "type": "string" },
    "implementation_step_count": { "type": "number" }
  },
  "required": ["plan_path", "implementation_step_count"]
}
```

The reviewers:

```json
{
  "type": "object",
  "properties": {
    "findings": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "title": { "type": "string" },
          "severity": { "type": "string", "enum": ["blocking", "significant", "minor"] },
          "plan_location": { "type": "string", "description": "The plan section and step the finding concerns." },
          "defect": { "type": "string", "description": "What is wrong or missing in the plan." },
          "code_evidence": { "type": "string", "description": "The files and symbols you read that show the defect, and what they do." },
          "consequence": { "type": "string", "description": "What goes wrong if the plan is implemented as written." },
          "proposed_change": { "type": "string", "description": "The change to the plan that removes the defect." }
        },
        "required": ["title", "severity", "plan_location", "defect", "code_evidence", "consequence", "proposed_change"]
      }
    }
  },
  "required": ["findings"]
}
```

The implementers:

```json
{
  "type": "object",
  "properties": {
    "step_number": { "type": "number" },
    "files_changed_or_created": { "type": "array", "items": { "type": "string" } },
    "gate_passed": { "type": "boolean" },
    "tsc_output": { "type": "string" },
    "expected_errors_in_tests": { "type": "array", "items": { "type": "string" } },
    "deviations_from_plan": { "type": "array", "items": { "type": "string" } }
  },
  "required": ["step_number", "files_changed_or_created", "gate_passed", "tsc_output", "expected_errors_in_tests", "deviations_from_plan"]
}
```

The test-writer:

```json
{
  "type": "object",
  "properties": {
    "files_created": { "type": "array", "items": { "type": "string" } },
    "files_changed": { "type": "array", "items": { "type": "string" } },
    "files_deleted": { "type": "array", "items": { "type": "string" } },
    "vitest_summary": { "type": "string" },
    "tsc_clean": { "type": "boolean" },
    "tsc_output": { "type": "string" },
    "behaviours_covered": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "behaviour": { "type": "string" },
          "test_file": { "type": "string" },
          "test_name": { "type": "string" }
        },
        "required": ["behaviour", "test_file", "test_name"]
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
  "required": ["files_created", "files_changed", "files_deleted", "vitest_summary", "tsc_clean", "tsc_output", "behaviours_covered", "behaviours_not_covered", "findings"]
}
```
