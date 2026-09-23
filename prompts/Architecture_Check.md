# Architecture Check

Capture the current architecture, judge whether it is healthy, and decide what should change. Work in three phases: observe, judge, plan.

The check runs at the close of a milestone (`Milestones/milestone.blueprint.md`). Its scope is the code, `documentation/`, and the current milestone file that `Status.md` names.

## 1. Observe — what is the architecture right now

Structure extraction is mechanical and exact, so it does not need a model — a model here is only slower and can quietly miss or invent a method. Use the deterministic tooling.

- Use `list_symbols` for the structure of a file, and `blast_radius` for every exported symbol plus its callers split into test and non-test. This is ground truth.
- Use `explore` / `find_references` to map who depends on what and in which direction.

Agents earn their place only where judgment is needed — for example, "read this module and summarize its responsibility in one sentence." That is the right job for a cheap tier (haiku); the moment an agent's task is "list the methods," it is the wrong tool.

The output of this phase is a plain description: modules, their responsibilities, and the dependency edges between them.

## 2. Judge — is it healthy

Lead with drift: does the actual code still match `documentation/` and the decisions of the current milestone file? Where they have diverged, decide whether the code drifted or the documentation did.

Then judge against explicit criteria:

- Coupling and cohesion — are related things together and unrelated things apart?
- Dependency direction — do dependencies point the way the design intends, with no cycles?
- Duplication — the same idea implemented in more than one place.
- Dead code — exports with no non-test callers (this falls straight out of `blast_radius`).
- Testability — can the important paths be exercised without heavy setup?
- Naming consistency — does the code hold to the project's conventions, and is diverging naming pre-existing or newly introduced?

## 3. Plan — what should change

Turn the judgment into decisions:

- What should change now, and what is deliberately deferred?
- Where does the code contradict a decision of the current milestone file or a statement in `documentation/`?

Keep must-change-now separate from nice-to-have-later.

Never name, plan, or prepare for another milestone. The user alone decides what comes next.

## 4. Output

Write two files, and keep chat to an absolute minimum — no summaries, no recaps, no narration of what the files contain.

- `Architecture_Check_important_decisions.md` — the decisions that genuinely need to be made: real forks where a human has to choose. Leave out obvious choices. The file carries no `[OPEN]` markers: `[OPEN]` items live only in milestone files, and the user decides which decision enters one.
- `Architecture_Check_results.md` — very brief notes on what was done.

## 5. Revise output

Check the output for any pseudo-decisions that slipped in.
You can spot them by thinking about the "other option". if it's not a valid option or obviously a bad choice, your "recommendation" is really a determined choice. we need the real and tricky decision only.
