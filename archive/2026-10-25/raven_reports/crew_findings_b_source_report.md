# Crew findings b: source and documents

## a) Decision one: already done, nothing changed

- `read_folded_categories` in `src/storage/folded_categories_store.ts` and `read_expert_world_ids` in `src/storage/preference_store.ts` read through `read_unvaulted_JSON_entry` in `src/storage/seam/local_storage_seam.ts`, with the default `[]`.
- A missing entry answers `[]` and logs nothing.
- Text that is no JSON, or that the validator refuses, answers `[]` through `fall_back_to_default`. It logs the stored value with `log_unrecognised_preference`, once per entry and page load, and leaves the entry until the next write. The string preferences write the same log entry.
- `read_JSON_entry` has one caller, `src/storage/usage_records_store.ts`, a vaulted value. It halts.
- `documentation/platform/data_and_storage.md` names neither value. Its section "Unreadable stored values" states the general rule and is true. No document changed.

## b) Decision two: already done, nothing changed

- `documentation/experience/thinking_time.md`, section "The deferred reveal", holds: "The conversation page shows a reply through the markdown pipeline, its sanitising step included."
- The source agrees. `src/pages/conversation_page.ts` renders the reply with `render_markdown_to_safe_html`, which ends in `DOMPurify.sanitize`.

## c) Behaviours for the next raven to test

- none, nothing changed.

## d) Tests the findings name

- Two tests in `tests/platform/data_and_storage.test.ts` assert the halt for `folded_categories` and `expert_world_ids`. The findings give no titles, and I did not open `tests/`.
- The source falls back, so a test that still asserts the halt contradicts it.
- Decision two names no test, only the behaviours file `tests/experience/thinking_time.behaviours.md` and its line "Otis's replies render through one pipeline."

## e) `npx tsc`

- Exit 0, no output.

## f) Not done and why

- No source edit and no document edit: both decisions already hold.
- `assert_archived_entries_valid` in `src/backup/archive_validation.ts` refuses an archive whose entry for either value is malformed. That is the refusal of an archive, not a read. The step does not cover it, and it is unchanged.
- No vitest run, no file under `tests/` opened, no git.
