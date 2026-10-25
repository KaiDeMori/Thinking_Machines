# Native tool seam: update dialog tests report

## a) Files changed

- `tests/platform/data_and_storage.test.ts`: 10 cases added, 0 repaired. Also added: a pass-through mock of `open_personal_data_database` (`@src/storage/indexed_db`), its `mockReset()` in `beforeEach`, and `clear_database_upgrade_handler()` in `afterEach`.
- `tests/platform/data_and_storage.behaviours.md`: 10 lines, under The database version.
- `tests/experience/application_flow.test.ts`: 5 cases added, 0 repaired.
- `tests/experience/application_flow.behaviours.md`: 5 lines, 3 under The pages and the router, 2 under Fixed actions and inline controls.
- `tests/platform/internationalisation.test.ts`: 1 case added, in a new `describe("Locale notes")`, 0 repaired.
- `tests/platform/internationalisation.behaviours.md`: a new section, Locale notes, with 1 line.
- Placement: the storage file holds the version read, the equal and the higher version (the order of events states both), the Backup, the open at the stored version, the halts and the log. The application flow file holds the notice, its texts, its one button, the resolve on "Now", and the button disabled and removed.
- Line endings kept: `application_flow.test.ts` CRLF, the other five LF. A `sed` rename turned the CRLF file into LF once; CRLF was restored and checked.
- Nothing under `src/` changed. No git. No `.realm.md` or `.intent.md` file was met.

## b) Repaired existing cases

- None.
- The two boundary checks on `open_personal_data_database` pass unchanged: `src/database_version_check.ts` uses no browser storage identifier.
- The suite has no label table test. The new pairing case is the first.

## c) Behaviours with no test

- None. All sixteen have a case. How some of them are reached:
- `database_version` is 1. So the cases for the Backup before the version change, the state after it, the failed Backup, the failed open, and the raise entries of the log run against a simulated build: in those cases only, the mocked `open_personal_data_database` opens at version 2 (or 3) through the real `run_version_change`, as that build would. The version check, the seam, the Backup, the upgrade handler of version 2 and the halts are real. Every other case uses the original open.
- A temporary copy of the storage test file, with a mock that made the Backup ignore `read_at`, failed the Backup case and the failed Backup case, as it should. The copy was deleted.
- In the application flow file the raise is handed to `act_on_database_versions` without a mock, and the open after "Now" is at version 1. There the stored version cannot change, so the "Until Now" case also asserts that no open naming a version happens before "Now".
- The failed open in the removal case is a refused open: the browser holds the database one version above this build.
- "Now is disabled once pressed": no document states it. Tested from the report's list.
- Outside the list and untested: the storage failure notice after a failed version read or a failed Backup comes from the `catch` in `src/main.ts`, which runs on import, and no test loads it.

## d) Findings

- None. Every new case passes against the code.

## e) Results

- `npx tsc`: printed nothing. Exit code 0.
- `npx vitest run tests/platform/data_and_storage.test.ts`: Test Files 1 passed (1). Tests 70 passed (70).
- `npx vitest run tests/experience/application_flow.test.ts`: Test Files 1 passed (1). Tests 21 passed (21).
- `npx vitest run tests/platform/internationalisation.test.ts`: Test Files 1 passed (1). Tests 15 passed (15).
- Before the change the same three files passed 60, 16 and 14 tests.
- The files ran one after the other, never together. The full suite was not run.
