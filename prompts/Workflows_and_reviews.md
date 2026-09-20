# Workflows and reviews

Read this when you are about to use a workflow, work with spawned agents, or run an adversarial review. Spawning any agent needs the user's permission first — that rule lives in `CLAUDE.md`.

## General workflow planning

The model must always be explicitly stated. Never call a Fable as an agent or in a workflow. Opus is great for making plans. An adversarial Sonnet run on a finished plan is often a good idea. Sonnet should also do the actual implementation work. The main model (ususally Fable or Opus) still has to check the important parts.

## House rules

Our rules about better comments, line breaks, etc must be explicitly written into the agents prompts or they will ignore them. Decide which rules apply for each agent and add the rules accordingly.

## Workflow agents must not be trusted

Workflows have their place, but every claim an agent makes must be verified against the code and the docs. Purely fictional statements from workflow agents, and missed details, have caused many issues in the past.

## Adversarial reviews

Use when needed. Running a review is a deliberate choice, not a default step.
Take the results with "a grain of salt". The agents can raise wrong positives. Judge for yourself (meaning the main model).
