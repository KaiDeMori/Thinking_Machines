# Workflows and reviews

Read this when you are about to use a workflow, work with spawned agents, or run an adversarial review. Spawning any agent needs the user's permission first — that rule lives in `CLAUDE.md`.

## General workflow planning

Rules:

- Always state the model explicitly, for every agent and every workflow stage.
- Never call Fable as an agent or in a workflow.
- The main model (usually Fable or Opus) checks the important parts itself. Delegating the work does not remove that step.

Model choice:

- Opus — planning.
- Sonnet — implementation work, and adversarial runs on a finished plan.

## House rules

Our rules about better comments, line breaks, etc must be explicitly written into the agents' prompts or they will ignore them. Decide which rules apply for each agent and add the rules accordingly.

## Workflow agents must not be trusted

Workflows have their place, but every claim an agent makes must be verified against the code and the docs. Purely fictional statements from workflow agents, and missed details, have caused many issues in the past.

## Adversarial reviews

Use when needed. Running a review is a deliberate choice, not a default step.
Treat the results as unverified claims. The agents can raise false positives. Judge for yourself (meaning the main model).
