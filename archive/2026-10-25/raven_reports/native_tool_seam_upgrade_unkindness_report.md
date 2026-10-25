# Native tool seam: upgrade, unkindness report

Verdict: breaks in 1 place, with 4 smells and 3 nits. The move holds on the shapes the doc names.

`git status` is clean; the build is the last commit, read with `git diff HEAD~1 HEAD`.

## a) Did an existing storage test change?

- No. The diff deletes one line of `tests/platform/data_and_storage.test.ts`, the `meeting_store` import, re-added with `type Stored_meeting`. No existing case or assertion changed; the behaviours file only grows. No test of the version refusal existed before.
- The handler does what `documentation/platform/data_and_storage.md` says; the tests check that text, except:
  - The plan halts "on a turn it cannot read"; doc and code halt on any turn they cannot move (finding 3).
  - "as `drive_tool_loop` stores" is asserted against the fixture `custom_fetch_call`, which lacks the `caller` a live `tool_use` block carries: the expectation follows the implementation.
  - The refusal test runs `open_at_version`, the test's copy of the opener.
  - Doc clauses without a behaviours line or test: the database upgrade notice on a refusal, "once", and "a call among the results of earlier calls".

## Findings

1. breaks. A restore brings native fetch pairs back. Where: `src/backup/restore_backup.ts`, `restore_from_backup_file`. The backup manifest carries no database version, `assert_archived_state_valid` passes any `messages` array, and `replace_all_object_stores` writes at the new version. After the raise, an Otis 2 backup from before it, or an Otis 1 backup holding native fetch pairs, lands at version 2 unmoved. Replay beside the custom `web_fetch` gives the 400 of `anthropic_experiments/old_transcript_beside_custom_web_fetch/`.

2. smells. Other server tool pairs around a fetch. Where: `src/storage/native_fetch_pair_upgrade.ts`, `move_pairs_of_assistant_blocks`. Order web_search call, fetch call, fetch result, web_search result leaves the web_search call before the user `tool_result` message and its result after it. A fetch inside a `code_execution` call and its result (`caller` `code_execution_20260120`) splits the same way. `drive_tool_loop`, pushing each response whole, does not store that; replay is unverified. The order web_search call, fetch call, web_search result, fetch result halts.

3. smells. Halts on readable turns, for good. Where: same function. A call whose result stands in the next assistant message halts; `drive_tool_loop` stores a `pause_turn` continuation that way, should a pause fall between them. A halt leaves the database version at 1, so every open re-runs the move and halts again, until repaired by hand or a new build lands. The plan halts only on unreadable turns.

4. smells. The halt names no record. Where: `src/storage/seam/database_seam.ts`, `get_all_records`. The storage failure notice gives `a record in store "conversations"` and a field path, not which conversation to repair.

5. smells. Reply text loss reaches further than reported. Where: `src/otis/transcript_text.ts`, `reply_text_of_transcript`, which reads the last assistant message. An old turn with a pair in its closing response showed every text block of it; after the move, only the text after its last pair. The same function feeds Otis's history read tool and search, the sort proposal, the thinking visuals' excerpt and meet-Otis's reply. The doc does not say it.

6. nit. Shape gaps. Where: `src/storage/native_fetch_pair_upgrade.ts`, `read_assistant_block`. The `tool_use` lacks `caller`, which a live one carries as `{"type": "direct"}` (`anthropic_experiments/custom_tool_named_web_fetch/results.json`); the id keeps `srvtoolu_`; a pair closing the final response leaves the turn ending on a user `tool_result` message. Also dropped: the result's `caller`, `retrieved_at`, `citations`, and for a PDF the URL and title. Dropping a direct `caller` is harmless (optional in the SDK); a `code_execution` one is unverified. The record stays in validator shape.

7. nit. Doc wording, `documentation/platform/data_and_storage.md`. "Stored data whose version lacks an upgrade handler": a version above it lacks one. "An upgrade handler reads and writes through the storage seam" is an absolute no type enforces; `Upgrade_handler` receives the raw `upgrade_transaction`. `documentation/Terminology.md`, Update: "Upgrade" names only the handler, yet "halts the upgrade". "custom fetch pair" is defined nowhere.

8. nit. Conventions. "still" in the test comment "every put still runs the original", not temporal. `id` in `call_id` and `open_call_ids`, as in `conversation_id`. Nothing else found. The builder's file reads cannot be seen; I opened no realm or intent file.

## What holds

- b) A text source; a PDF (exactly "PDF content detected.", `is_error` true, no base64 stored); two pairs in one message, in turn or in parallel; a call without its result and a result matching no call halt; a custom pair and a prior `web_search` pair stay.
- c) Every halt goes through `record_failure_and_abort`, aborts the version-change transaction, and rejects with the `Storage_failure` after `report_storage_failure` drew the notice. No partial write: one transaction, and each store moves while read, before its puts.
- d) `src/main.ts` registers before any open; the registry is read inside `onupgradeneeded`. By their imports, no other built page opens the personal data database. A missing handler gives `Database_upgrade_refused`, as before. A fresh database gets `create_object_stores`, no handler.
- g) `database_version` stays 1; the handler is registered for 2; raising the line switches it on alone. Until then `src/otis/realm_tools.ts` couples the custom `web_fetch` beside stored native pairs.

## h) Tests

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/platform/data_and_storage.test.ts`: "Test Files  1 passed (1)", "Tests  41 passed (41)".
- Weak: each halt test holds one record, so "writes nothing" never meets an issued put; only the stored version shows the abort.
- Untested: a fetch error or empty page through the seam; a dropped `caller`; a meeting halt after conversation puts; a second open; a fresh database at version 2; the orders in findings 2 and 3.
