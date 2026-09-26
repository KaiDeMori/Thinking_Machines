# Milestone blueprint

A milestone file holds one milestone: its specification and its steps. Each step runs through the standard sequence (`prompts/Workflows_and_reviews.md`, The standard sequence), and its plan is the plan file `Tasks/<step_name>.md`. `Status.md` names the current milestone file and the current step in it.

A milestone is self-contained. It never names, orders, or anticipates another milestone.

A milestone is small and coherent. Its last step is "Test reconciliation", which restores green and re-asserts the intended behaviour. An architecture check (`prompts/Architecture_Check.md`) runs at the close of a milestone. Tests are never a gate during restructuring; `tsc` and the build are the safety net meanwhile. Persona authoring and translation run continuously beside every milestone and are never a step.

Writing rules: `documentation/INDEX.md`, section "Conventions".

## Filename

A milestone file is `Milestones/<milestone_name>.milestone.md`.

- `<milestone_name>` is the milestone name in `loose_snake_case`, in full English words. Example: the milestone "Meeting polish" is `Milestones/meeting_polish.milestone.md`.
- `.milestone.md` names the kind of file, in the pattern the repository uses for authored markdown (`meet_otis.script.md`, `ruse_generator.activity.md`). `Milestones/*.milestone.md` lists every milestone file and nothing else.
- This file is `milestone.blueprint.md`: the blueprint of the kind "milestone", not a milestone.

Only the user deletes a milestone file, whether the milestone is open or closed.

## Authors and phases

The phases and roles are those of `prompts/Workflows_and_reviews.md`. No agent edits a milestone file.

| Chapter | Written by | Phase |
|---|---|---|
| Title and goal | main model with the user | Discussion |
| Terminology | main model with the user | Discussion |
| Facts | main model | Discussion |
| Decisions | main model with the user | Discussion |
| Open decisions | main model with the user | Discussion |
| Out of scope | main model with the user | Discussion |
| Steps | main model with the user | Discussion; the main model sets `State` and `Plan` in Plan and in Close |

## Blueprint

```markdown
# <Milestone name>

<The goal: what is true when the milestone closes, first for the person using the app, then in the code.>

## Terminology

- <Term>, `<identifier>` — <definition in one sentence>.

## Facts

- <What the code does today> (`<file>`, `<symbol>`).

## Decisions

- <The rule the result follows>, because <reason>.
- Accepted: <a limitation the milestone keeps>.

## Open decisions

- [OPEN] <The question>. Blocks: <step name>. Options: <option>; <option>.

## Out of scope

- <Excluded item>: <where it touches this milestone, and what stays as it is>.

## Steps

### <Step name>

State: `open`. Plan: none.

<The goal of the step in one or two sentences.>

- <A decision that holds for this step only.>
- <The boundary where this step touches another step of this milestone.>

### Test reconciliation

State: `open`. Plan: none.

Restores green and re-asserts the intended behaviour of every step of this milestone.
```

## The chapters

### Title and goal

The title names the milestone. The paragraph under it states the goal: what is true when the milestone closes.

It contains:

- The title `# <Milestone name>`, spelled exactly as `Status.md` spells it.
- One to three sentences in present tense that describe the state after the close: first what the person using the app experiences, then what holds in the code.

It does not contain:

- A suffix on the title that names the kind of file, such as "— the plan". The filename carries the kind.
- The current state (Facts), reasons (Decisions), a status such as "planned" or "built", a reading list, or writing rules.

Example: "A conversation turn is binary: either Otis completes the whole turn and everything commits in one transaction, or nothing is stored and the text is still in the prompt box."

### Terminology

Fixes each term the milestone introduces or narrows, before any other chapter uses it.

It contains:

- One item per term: the term in plain English, its identifier in backticks where the code carries one, and a definition in one sentence.
- Existing terms the milestone narrows or renames.

It does not contain:

- Terms that `documentation/` already defines and the milestone uses unchanged.
- A second word for a concept that already has one.
- Behaviour. What a thing does is a decision.

Example: "- Unsent prompt, `unsent_prompt` — the text in a conversation's prompt box, stored per conversation until the turn that sends it has succeeded."

### Facts

The current state the decisions rest on, each fact verified and with its source. The difference between the Facts and the goal is the reason the milestone exists.

It contains:

- One item per fact, with its source: the file and the symbol for code, the experiment write-up for a measurement, the URL for provider documentation.
- The defects the milestone removes, stated as what the code does.

It does not contain:

- An unverified claim, including an agent's claim the main model has not checked against the code.
- A decision, a proposal, or an opinion.
- A reference to another milestone. What exists is cited from `documentation/` or from the code.
- Line numbers.

Example: "- `determine_initial_route` (`src/initial_route.ts`) routes to `technical_config` when `read_stored_api_key()` returns `null`."

### Decisions

Every choice closed with the user that holds for the whole milestone. No planner, reviewer, or implementer reopens a decision.

It contains:

- One item per decision, stated as the rule the result follows.
- The reason, where it is not obvious, joined with "because". A measured reason names its measurement.
- Accepted limitations, each starting with "Accepted:".
- H3 groups, when the milestone covers more than one concern.

It does not contain:

- A decision that holds for one step only. It belongs to that step in Steps.
- The discussion that led to a decision, or a history of changed decisions.
- An open decision. A closed decision is a plain item here, never an item marked "Decided:" inside an analysis.
- Design detail such as signatures, unless the decision is about exactly that detail.

Examples:

- "- The unsent prompt lives in localStorage, because the save on `pagehide` must be synchronous."
- "- Accepted: a failed first Send leaves the rather-not-say offer spent; only a reload brings it back."

### Open decisions

Every decision of the milestone that is not closed yet. This chapter is the only place for the milestone's `[OPEN]` items.

It contains:

- One item per decision, starting with `[OPEN]`.
- The step the decision blocks, where it blocks one, and the options known so far.

It does not contain:

- A closed decision. In the same edit, it moves to Decisions or to its step in Steps and leaves this chapter.
- A question the code or the documentation answers. The main model checks it and records a fact.

A step is planned only when no `[OPEN]` item blocks it. An `[OPEN]` item can stay open after the milestone closes.

Example: "- [OPEN] Whether the rather-not-say offer survives a failed first Send."

### Out of scope

The boundary of the milestone: what it deliberately does not do, so that no implementer builds it and no reviewer reports it as missing.

It contains:

- One item per excluded thing, with the point where it touches this milestone and what stays as it is there.

It does not contain:

- A reference to another milestone.
- An exclusion that concerns one step only. It belongs to that step in Steps.

Example: "- Anything reachable only with a second tab open. It does not count as a defect."

### Steps

The work of the milestone, one H3 per step. The last step is "Test reconciliation".

Each step contains:

- The step name as the H3 heading. `Status.md`, the plan file, and the human tests use exactly this name.
- The line `State: <state>. Plan: <plan>.` directly under the heading.
- The goal of the step in one or two sentences.
- The decisions that hold for this step only.
- The boundary where the step touches another step of this milestone.
- For a `built` step: the documentation section that describes it.

The states:

- `open` — no plan file exists. The step is in Discussion, or not started.
- `planned` — the plan file exists, and the step runs through the phases after Plan.
- `built` — the step is closed.

The main model sets `planned` and the plan path when the planner has written the plan file, and `built` at the Close. `Plan` is the path `Tasks/<step_name>.md`, or `none`. Several steps planned together name the same plan file.

It does not contain:

- The plan. Design, Implementation steps, Documentation, Asserted behaviours, and the plan's Out of scope are the plan file's sections (`prompts/Workflows_and_reviews.md`, The plan file).
- A rule without implementation. It is a decision.
- A term. It belongs to Terminology.
- Human tests. The main model decides at the Close whether a step needs one (`Tasks/the_human_tests/README.md`).

Example:

```markdown
### A failed turn leaves no trace

State: `built`. Plan: `Tasks/failed_turn_leaves_no_trace.md`.

A meeting turn is binary: either it ends in `reply_ready` and everything it wrote lands in one transaction, or nothing is stored. Documented in `documentation/platform/data_and_storage.md`, The atomic meeting turn.
```
