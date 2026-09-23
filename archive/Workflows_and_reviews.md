# Workflows and reviews

Read this when you are about to use a workflow, work with spawned agents, or run an adversarial review. Spawning any agent needs the user's permission first — that rule lives in `CLAUDE.md`.

## General workflow planning

Rules:

- Always state the model explicitly, for every agent and every workflow stage.
- Never call Fable as an agent or in a workflow.
- The main model (usually Fable or Opus) checks the important parts itself. Delegating the work does not remove that step.
- Exception — a finished plan. The main model does not check the plan against the code; the mandatory adversarial Sonnet run does that. The main model judges the findings of that run (see "Adversarial reviews").

Model choice:

- Opus — planning.
- Sonnet — implementation work, and adversarial runs on a finished plan.

## Implementation and tests are separate agents

One agent that owns both the source and the tests makes an old assertion pass by bending the code, so the two are never one agent:

- The implementer changes the source only, never opens `tests/`, and its gate is `tsc` clean.
- The test agent runs after the main model has verified the source. It writes and updates the tests from the plan's list of asserted behaviours and from the new code, treats the existing tests as replaceable, and runs the targeted files. A test that fails against the code is reported to the main model as a finding, never resolved by touching the source.

The planner never reads `tests/` either; the main model feeds it the facts about which test files a change touches.

The test agent's gate is the targeted vitest runs **and** a clean `tsc`, run one after the other, never concurrently. Vitest does not typecheck, and `tsconfig.json` includes `tests/`, so a test file can fail `tsc` while every case passes. The agent fixes those type errors in the test files itself — the source stays off limits, so a type error that can only be fixed in the source is a finding for the main model.

Write the `tsc` step into the test agent's prompt explicitly. An agent told only that its gate is "tests plus typecheck" has skipped `tsc` and handed back a set of type errors.

## House rules

Our rules about better comments, line breaks, etc must be explicitly written into the agents' prompts or they will ignore them. Decide which rules apply for each agent and add the rules accordingly.

State the no-git rule with its examples: `git status` and `git diff` included, and the file list confirmed by reading the files instead. An implementer given the rule in general terms has run `git status` to confirm its file list.

## Workflow agents must not be trusted

Workflows have their place, but every claim an agent makes must be verified against the code and the docs. Purely fictional statements from workflow agents, and missed details, have caused many issues in the past.

## Adversarial reviews

Use when needed. Running a review is a deliberate choice, not a default step.

One exception — after a planning agent has finished a plan, an adversarial Sonnet run against the code is mandatory. It replaces the main model's own plan-vs-code check.

Treat the results as unverified claims. The agents can raise false positives. Judge for yourself (meaning the main model). Judging a finding means reading the code the finding points at.
