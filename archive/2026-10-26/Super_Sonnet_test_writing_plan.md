# Super-Sonnet's test writing plan

The orchestration plan for writing the test suite anew, as Super-Sonnet drew it up. It is saved for later: the tests come after the documentation and the code (`prompts/Code_to_documentation_workflow.blueprint.md`, Order). In the terms of `documentation/misc/Meta_Planning_Lab.md`, it is the documentation-to-tests arrow of the semantic triangle.

## Inputs

- The documentation and the code are the sources.
- No old plan file and no milestone file is an input, because their from-to wording sends agents after concepts the code no longer has.

## Partitions

The partitions follow the structure of the documentation:

- Storage substrate — `documentation/platform/data_and_storage.md`: localStorage, IndexedDB, the storage seam, and unreadable stored values. It owns the check that storage is reached only through the seam and its allowlist.
- Domain stores — the conversations, the conversation categories, the tool results, the notebook, the person information, and the custom styles.
- Onboarding — the onboarding steps and the meeting with Otis.

Precondition: a file-level ownership map. Every file in scope has exactly one partition as its owner, so the planners, the reviewers, and the test-writers stay disjoint by file.

## Workflow 1 — Plan and review

- One Opus planner per partition, in parallel, model `opus`, effort `high`. Each reads the documentation and the code of its partition and never reads `tests/`. Each writes one plan file that holds only the section Asserted behaviours, because no file under `src/` changes.
- One Sonnet reviewer per partition, in parallel, model `sonnet`, effort `high`, read-only. Each checks its plan's asserted behaviours against the code.
- The workflow returns the plan paths and the findings per partition.

## Judging

The main model reads every finding against the code and amends the plans.

## Workflow 2 — Tests

- Each partition is split further by store or module, so that no test-writer holds more than one or two units in its context. The number of test-writers follows from the plans. Sonnet does best with a narrow task and a short context.
- One Sonnet test-writer per slice, in parallel, model `sonnet`, effort `high`. Each owns a disjoint set of test files, with full read and write access to those files and read-only access to `src/`. The prompt is the test-writer prompt block in `prompts/Workflows_and_reviews.md`.
- Gate per test-writer: its own targeted vitest run, then `tsc`, one after the other.
- The workflow returns one report per test-writer, in the test-writer schema.

## Verification

The main model runs the full suite once, then `tsc`, reviews the tests against the documentation, and fixes small defects itself.
