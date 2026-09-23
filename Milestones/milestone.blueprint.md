# Milestone blueprint

A milestone file holds one milestone: its specification and its plan. One milestone is one file, one plan, and one run of the standard sequence (`prompts/Workflows_and_reviews.md`, The standard sequence). A milestone too large for one plan is split into smaller milestones.

The roadmap orders the milestones and points to each milestone file. The milestone file holds everything else about the milestone. After the close, the file is not updated: `documentation/` describes what exists.

Writing rules: `documentation/INDEX.md`, section "Conventions".

## Filename

A milestone file is `Tasks/<milestone_name>.milestone.md`.

- `<milestone_name>` is the milestone name in `loose_snake_case`, in full English words. Example: the milestone "Unsent prompts and atomic turns" is `Tasks/unsent_prompts_and_atomic_turns.milestone.md`.
- `.milestone.md` names the kind of file, in the pattern the repository uses for authored markdown (`meet_otis.script.md`, `ruse_generator.activity.md`). `Tasks/*.milestone.md` lists every milestone file and nothing else.
- This file is `milestone.blueprint.md`: the blueprint of the kind "milestone", not a milestone.

## Authors and phases

The phases and roles are those of `prompts/Workflows_and_reviews.md`.

| Chapter | Written by | Phase |
|---|---|---|
| Title and goal | main model with the user | Discussion |
| Vocabulary | main model with the user | Discussion |
| Facts | main model | Discussion |
| Decisions | main model with the user | Discussion |
| Open questions | main model with the user | Discussion; removed before Plan |
| Out of scope | main model with the user | Discussion |
| Design | planner; amended by the main model | Plan; Judging |
| Implementation steps | planner; amended by the main model | Plan; Judging |
| Documentation | planner; amended by the main model | Plan; Judging |
| Asserted behaviours | planner; amended by the main model | Plan; Judging |
| Browser check | main model with the user | Judging |

The chapters from the title to Out of scope are the specification. The planner reads them and changes none of them.

## Blueprint

```markdown
# <Milestone name>

<The goal: what is true when the milestone closes, first for the person using the app, then in the code.>

## Vocabulary

- <Term>, `<identifier>` — <definition in one sentence>.

## Facts

- <What the code does today> (`<file>`, `<symbol>`).

## Decisions

- <The rule the result follows>, because <reason>.
- Accepted: <a limitation the milestone keeps>.

## Open questions

- The user: <a choice>. Options: <option>; <option>.
- Research: <a question>, answered from <source>.

## Out of scope

- <Excluded item>: <where it touches this milestone, and what stays as it is>.

## Design

### <Unit>

<Identifiers, signatures, and behaviour per case.>

### What does not change

- <Adjacent code that stays as it is.>

## Implementation steps

1. <Step title>.
   - `<file>`: <what changes, by reference to Design>.
   - `tsc` reports no errors: <why the gate holds>.

## Documentation

### `<documentation file>`

Section "<section>": replace the sentence "<old sentence>" with "<new sentence>".

## Asserted behaviours

### <Unit under test>

- <Precondition and action>: <one deterministic expected result>.

## Browser check

- <Action in the running app>: <expected observation>.
```

## The chapters

### Title and goal

The title names the milestone. The paragraph under it states the goal: what is true when the milestone closes.

It contains:

- The title `# <Milestone name>`, spelled exactly as in the roadmap and in `Status.md`.
- One to three sentences in present tense that describe the state after the close: first what the person using the app experiences, then what holds in the code.

It does not contain:

- A suffix on the title that names the kind of file, such as "— the plan". The filename carries the kind.
- The current state (Facts), reasons (Decisions), a status such as "planned" or "built", a reading list, or writing rules.

Example: "A conversation turn is binary: either Otis completes the whole turn and everything commits in one transaction, or nothing is stored and the text is still in the prompt box."

### Vocabulary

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

- An unverified claim, including an agent's claim the main model has not checked against the code. It stays an open question until it is checked.
- A decision, a proposal, or an opinion.
- A reference to an earlier milestone file. What an earlier milestone built is cited from `documentation/` or from the code.
- Line numbers.

Example: "- `determine_initial_route` (`src/initial_route.ts`) routes to `technical_config` when `read_stored_api_key()` returns `null`."

### Decisions

Every choice closed with the user. No planner, reviewer, or implementer reopens a decision.

It contains:

- One item per decision, stated as the rule the result follows.
- The reason, where it is not obvious, joined with "because". A measured reason names its measurement.
- Accepted limitations, each starting with "Accepted:".
- H3 groups, when the milestone covers more than one concern.

It does not contain:

- The discussion that led to a decision, or a history of changed decisions.
- An open question. A closed question is a plain decision here, never an item marked "Decided:" inside an analysis.
- Design detail such as signatures, unless the decision is about exactly that detail.

Examples:

- "- The unsent prompt lives in localStorage, because the save on `pagehide` must be synchronous."
- "- Accepted: a failed first Send leaves the rather-not-say offer spent; only a reload brings it back."

### Open questions

The questions the Discussion has not closed. The chapter exists only during the Discussion.

It contains:

- One item per question, starting with who answers it. "The user:" marks a choice, which becomes a decision. "Research:" marks a question the code, the documentation, or an experiment answers, which becomes a fact.
- The options known so far.

It does not contain:

- An answered question. It moves to Decisions or Facts in the same edit.
- The `[OPEN]` marker, which lives only in the roadmap.

The chapter is empty and removed before the Plan starts. A question the milestone leaves unanswered becomes an Out of scope item, and an `[OPEN]` item in the roadmap when it is future work.

Examples:

- "- The user: whether the meeting falls back to the fallback model too, or only the conversation turn."
- "- Research: whether the API offers a server-side fallback for refusals, answered from Anthropic's documentation."

### Out of scope

The boundary of the milestone: what it deliberately does not do, so that no implementer builds it and no reviewer reports it as missing.

It contains:

- One item per excluded thing, with the point where it touches this milestone and what stays as it is there.
- Neighbouring milestones by name, where they touch the same code.

It does not contain:

- Future work without a boundary to this milestone. Future work belongs in the roadmap.

Example: "- The unload guard covering the whole meeting: the `begin_unload_guard` and `end_unload_guard` calls in `set_in_flight` keep their place and their conditions."

### Design

The complete specification of the code change. An implementer who was not in the Discussion carries out every step without asking a question.

It contains:

- One H3 per unit: a module, a function, a page, or a store.
- New and changed identifiers in backticks, spelled as the code spells them, with their signatures. Code blocks for signatures and short bodies.
- The behaviour per case, including every failure path.
- Every comment text the code receives, verbatim.
- An H3 "What does not change" for the adjacent code that stays as it is.

It does not contain:

- The order of work (Implementation steps), documentation wording (Documentation), or tests (Asserted behaviours).
- Reasons that Decisions already states. Design names the decision instead.
- Anything learned from `tests/`. The planner reasons from the code only.
- Line numbers.

### Implementation steps

The order of work. One implementer carries out one step.

It contains:

- A numbered list, because the order matters.
- Per step: a title, each file the step changes with what changes there by reference to Design, and the gate with the reason it holds.
- The gate: `tsc` reports no errors. For a removal that breaks test files: no errors in `src/`, and the broken test files listed. For a markdown-only step: `tsc` is not run.
- The documentation step last. It applies the Documentation chapter.

It does not contain:

- Design detail that Design does not hold.
- Tests. The test-writer works after the last step, from Asserted behaviours.
- The close. The full suite, the build, the roadmap, and `Status.md` belong to the main model.
- A removal ahead of the step that rewrites its callers. Every step ends with a tree for which `tsc` reports no errors.

Example:

```markdown
1. Add the shared rule.
   - New file `src/ui/send_button_state.ts`: the exported function `send_button_disabled`, as Design specifies.
   - `tsc` reports no errors: this step only adds code.
```

### Documentation

Every statement in `documentation/` that the milestone changes, with the text it carries afterwards, so that the documentation step needs no judgement.

It contains:

- One H3 per file, its path in backticks.
- Per change: the section, the sentence or paragraph the change replaces or follows, and the new text verbatim.
- New text that follows `documentation/INDEX.md`, section "Conventions".

It does not contain:

- `documentation/roadmap_and_milestones.md` and `Status.md`. The main model updates both at the close.
- Changes to code, to code comments, or to this milestone file.

### Asserted behaviours

The input of the test-writer, who has not seen the Discussion.

It contains:

- One H3 per unit under test.
- One observable behaviour per item, each with one deterministic expected result.
- The definition of every shorthand the items use, ahead of the first item. Example: what "nothing stored" means.
- Behaviours a later milestone changes, named as not to be asserted.

It does not contain:

- Test file names or test code. The test-writer owns `tests/`, and the planner never reads it.
- A vague result such as "works" or "is handled".

Example: "- `send_button_disabled(" \n\t ", false)` returns `true`."

### Browser check

The checks only the running app answers. The user runs them after the tests are green. The flight plan in `Tasks/the_human_tests/` is written from them after the implementation.

It contains:

- One item per check: the action in the running app, then the expected observation. Each check is deterministic.
- Only what a unit test cannot answer, such as audio, layout, a real network loss, a reload, or the real provider.

It does not contain:

- Anything a unit test covers.
- The flight plan itself.

Example: "- Type, then reload within 1 s of the last keystroke: the text is back in the box."
