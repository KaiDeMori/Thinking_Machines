# Tests from the documentation

For the person using the app nothing changes. In the repository, every subject document has a test file that asserts the behaviours the document states, each written from the document and never from the code, and `npm test` runs green. Where a document and the code disagree, the disagreement is recorded with its cause, the test keeps its position as an expected failure, and nothing in `src/` changes.

## Terminology

- Subject document — a file under `documentation/` that `documentation/INDEX.md` lists under one of its folders: `experience/`, `otis/`, `onboarding/`, `soundscapes/`, `platform/`.
- Extractor — the agent that reads one subject document and nothing else and writes its behaviours file; the extractor of `documentation/misc/Meta_Planning_Lab.md`, The semantic triangle, for the arrow from the documentation to the tests.
- Test-writer — the agent that turns one behaviours file into one test file with `src/` read-only; the judge of the same arrow.
- Asserted behaviours — the observable behaviours one subject document states, one per item, each with one deterministic expected result; the extractor's explanation in the lab's sense.
- Behaviours file, `tests/<folder>/<document>.behaviours.md` — the file that holds the asserted behaviours of one subject document, beside its test file.
- Test file, `tests/<folder>/<document>.test.ts` — the Vitest file that asserts the behaviours of one subject document.
- Finding — what a test-writer reports instead of changing anything: a test that fails against the code, a type error that only `src/` could fix, or a behaviour it could not cover, each with its reason.
- Expected failure, `test.fails` — Vitest's marker for a test whose failure is the recorded state: the test passes while the defect exists and fails when the defect is fixed.

## Facts

- `tests/` holds `tests/setup.ts` and nothing else. The setup stubs `ResizeObserver`, the canvas context of `HTMLCanvasElement`, and `showModal` and `close` of `HTMLDialogElement` (`tests/setup.ts`).
- Vitest runs in jsdom with globals, includes `tests/**/*.test.ts`, loads `tests/setup.ts` first, and uses the `threads` pool (`vite.config.ts`, the `test` block). `npm test` is `vitest run`, and `npm run build` is `tsc && vite build` (`package.json`).
- `tsconfig.json` includes `tests/`, so `tsc` type-checks the test files with the rest of the project (`tsconfig.json`, `include`).
- A test file that needs a database imports `fake-indexeddb/auto` at its top (`documentation/platform/technology.md`, Testing); `fake-indexeddb` is a dependency (`package.json`).
- `documentation/platform/technology.md`, Testing, states "Test files: Not implemented."
- `documentation/INDEX.md` lists the subject documents under its folders, and `documentation/platform/model_providers.md` is the largest of them.
- `documentation/misc/Meta_Planning_Lab.md`, The semantic triangle, defines the pattern every arrow between the documentation, the code and the tests follows: an extractor that reads only the source behind a barrier, a judge that holds the target's context, and the explanation as the only interface between them. Its chapter What did not work lists the milestone file as a writer's specification, a read scope without its own sentence, a prompt without access rules, a prompt topic that invites absences, and a code comment taken as behaviour.

## Decisions

- The specification of a test file is its subject document and nothing else, because the subject documents are the cleared statement of what the app does and the code is what the tests check.
- Each subject document gets one extractor and one test-writer. The extractor reads the document and nothing else: not the code, not another document, not `tests/`. The test-writer reads the behaviours file and `src/`, read-only, and writes only its test file. The behaviours file is the only interface between the two.
- A test takes its expected result from the behaviours file, never from the code, because a test that restates what the code does passes by construction and asserts nothing.
- No agent changes `src/`, `documentation/`, `tests/setup.ts`, this file or `Status.md`, because a fix made at the finding erases the finding's position. A need to change any of them is a finding.
- No agent reads `otis/`. A behaviour that only the prose could show is asserted on its structure, the layer order, the file the assembler reads, the resolution of a template, and where no structure carries it, it is reported as not covered with that reason. Persona behaviour is not testable (`prompts/Otis_and_registers.md`, Judging Otis).
- No test reaches the network.
- No test asserts a console helper, because the helpers under `src/dev/` are the builder's tools outside the app; a behaviours file lists none, and a test file holds none.
- A sentence that describes what the app is made of, which tools build it, or where its files live, and a sentence that advises a maintainer, give no behaviour, because a test of them asserts the repository and not the app; the Shorthands of a behaviours file get no test.
- The test files mirror the documentation folders, `tests/<folder>/<document>.test.ts` with the behaviours file beside it, because a folder edge is the boundary an agent holds. `tests/setup.ts` stays at the root of `tests/`, outside every agent's folder.
- A finding is judged by the main model and the user as one question with three answers, document, code, or neither (`Welcome.md`, Decisions). The answer "document" is an edit of the document by the main model, and the test follows the document. The answer "code" is an item under Work for the code phase in `documentation/documentation_rewrite_todo.md`, with the cause as far as it was read, and the test keeps its position as an expected failure. The answer "neither" writes the user's design into the document, and the code gets its item. Whether a defect is small is known only from its cause, so every fix is its own work after this milestone, planned from the cause.
- The agents of one step run as one workflow: for each subject document of the folder, the extractor and then the test-writer as a pipeline, the documents of the folder in parallel. The steps run one after another, because every test-writer ends with `tsc` and the machine carries a folder's worth of those at once, not the whole suite's.
- Every agent is Sonnet at effort max. The agents are never Fable.
- The test-writer's gate is the Vitest run of its own test file, then `tsc`, one after the other; the full suite runs only in Test reconciliation, on the user's go.
- The main model writes every agent prompt in the strict register, with the read scope and the access rules each in their own sentences, and with the test-writer's gate, the no-git block, the out-of-memory block, the naming block and the comments block in the wording that produced a run without drift, verbatim. Every report is read against the files on disk before anything in it counts.
- The sequence of a step: the main model writes the prompts; the workflow runs on the user's "ultracode"; the main model reads every behaviours file against its document and every test file against its behaviours file, and judges every finding with the user; the close sets the step's state, decides on a human test (`Tasks/the_human_tests/README.md`), and updates `Status.md`.
- Accepted: the behaviours a test-writer reports as not covered stay uncovered in this milestone; the list is judged at the step's close.
- Accepted: a test file written from a document that later changes is deleted and written anew from the changed document.

## Open decisions

- none.

## Out of scope

- `documentation/Otis_Manual.md`: not a specification. A divergence from a subject document found on the way is corrected in the manual by the main model.
- Changes to `src/`: every defect the tests find is an item under Work for the code phase, and its fix is its own work after this milestone.
- The rename of `shown_in_chat` to `on_screen` (`documentation/documentation_rewrite_todo.md`, Work for the code phase): made by the main model before the first step, so that no test file carries the old name.
- The prose under `otis/`: unread by every agent and unchanged.
- The update path of Otis 2 (`Tasks/Notes/otis_2_update.md`): not built; its tests come with it.
- A change to what a subject document states: the tests assert the documents as they stand; a change goes through its own milestone, and the tests follow it.

## Steps

### `documentation/platform/`

State: `built`. Plan: none.

The subject documents under `documentation/platform/` have their behaviours files and test files under `tests/platform/`, every finding of the folder is judged, and the four documents are edited as judged. Documented in `documentation/platform/technology.md`, Testing.

- The first step set the shape of a behaviours file and a test file; the later steps repeat the prompts of this step, with the two rules its judging added.
- The test setup's stubs are facts a behaviours file may rest on; a behaviour that needs a stub the setup lacks is a finding.
- The pace of a folder: four documents took about three hours, the harness flying two agents at a time on this machine; the judging of the four files took a morning.
- An agent that edits a test file after the judging edits with the Edit tool, never with `sed -i`, which strips carriage returns in Git Bash; two files under `tests/platform/` carry CRLF or mixed line endings.

### `documentation/experience/`

State: `built`. Plan: none.

The subject documents under `documentation/experience/` have their behaviours files and test files under `tests/experience/`, every finding of the folder is judged, and the folder runs green.

- The test files install stubs the setup lacks, fonts, workers, canvas sizes, resize sizes; consolidating them into `tests/setup.ts` is the main model's work at Test reconciliation.
- A document the judging edits gets its behaviours file and test file deleted before the second run, so the test-writer starts from nothing.
- A test that asserts more than its behaviours item states is trimmed to the item at the judging, never promoted to a finding: the item is the interface, and a scenario the test-writer added from the code is not the document's.
- On 2026-10-12 and 2026-10-13 the user cut every test file of the milestone with a team of agents, under one rule: a test stays when it guards data the person cannot re-create, or a bug that is plausible and silent. The expected failures went with the cut; a defect's test returns with its fix. The cut's findings for the builders, likely bugs and gaps worth a test, are `Tasks/Notes/wrecking_crew_findings.md`.

### `documentation/otis/`

State: `open`. Plan: none.

The subject documents under `documentation/otis/`, `documentation/otis/realms/realms.md` among them, get their behaviours files and test files, and every finding of the folder is judged.

- The assembly of a turn is asserted on its structure; the prose it assembles is never read or quoted.

### `documentation/onboarding/`

State: `open`. Plan: none.

The subject documents under `documentation/onboarding/` get their behaviours files and test files, and every finding of the folder is judged.

### `documentation/soundscapes/`

State: `open`. Plan: none.

The subject document under `documentation/soundscapes/` gets its behaviours file and test file, and every finding of the folder is judged.

- The soundscape world is parked (`documentation/soundscapes/Soundscapes.md`); a parked behaviour is not asserted.

### Test reconciliation

State: `open`. Plan: none.

The full suite runs on the user's go, then `tsc` and `npm run build`, all without errors; every finding of every step is recorded where its decision put it; and `documentation/platform/technology.md`, Testing, states the test files that exist.
