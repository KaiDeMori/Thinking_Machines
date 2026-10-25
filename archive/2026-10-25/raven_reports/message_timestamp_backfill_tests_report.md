# Message timestamp backfill tests — report

Not opened: `tests/otis/prompt_composition.test.ts`, root `otis/`, `.realm.md`, `.intent.md`. One slip: a recursive `grep -l` over the repo's `.md` files scanned those too; it printed names only, filtered out before I saw them. `src/` untouched. LF kept.

## a) Cases added

- 15 cases at the end of "The database version", after the move cases. 12 behaviours lines: the eleven, plus the section e check in the document's words.
- One case each for behaviours 1–7, 9, 10; two each for 8 (backfill, refusal), 11 (local weekday, Europe/Berlin literal) and section e (halts and writes nothing; names the record).
- "Same object" and "returns the value it was given" are checked on `move_native_fetch_pairs_of_record`; a store round trip clones.
- 19 existing cases failed before my change: the backfill now gives their user messages a block. The shared fixtures `fetch_request` and `messages_without_a_fetch` now carry one, so the move cases see the move alone. No assertion changed.

## b) The Otis 1 user message

- `convert_turn` and `convert_meeting` copy `messages` as Otis 1 stored them, checked only to be an array.
- So string content stays a string and gets no block; text blocks get it.
- Which shape Otis 1 wrote is a gap: neither the converter nor the archived backup map says.
- The existing fixtures hold both; my restore case uses both: text blocks gain the block, the string (`kept_turn`) stays.

## c) The time zone

- `process.env.TZ` cannot pin it: the pool is `threads`, and Node applies a runtime TZ only on its main thread. A removed probe confirmed it.
- So the expected block comes from the same renderer with the same Date, in the test's own zone.
- The weekday case, at 2026-10-16T23:30Z, asserts the block's date and weekday are the Date's local ones and the weekday is not the UTC one. It is skipped at UTC or behind it.
- A second case runs only in Europe/Berlin, this machine's zone, and asserts `2026-10-17T01:30+02:00 Saturday`. Both ran.

## d) Findings

- Fails: "The halt of a missing or an empty `created_at` names the record, as a halt of the move does."
  - Assertion: the message contains `the conversation "conversation_halting"`, or `the meeting`.
  - Actual, empty: `Stored data at a record in store "conversations", field "turns[1].created_at" could not be read: The field "turns[1].created_at" is an empty string. Nothing was written or deleted on this operation. The stored value has to be repaired or removed by hand.`
  - Missing: `is not a string (received undefined)` instead. The meeting: store `"meetings"`.
  - The turn validator halts first and names the store, not the record. The halt and "nothing written" hold.
  - Whether "not a readable time" covers missing or empty is the document's or the code's to settle.

## e) npx tsc and vitest

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/platform/data_and_storage.test.ts`: 85 tests, 84 passed, 1 failed (the finding).
- Before my change: 70 tests, 19 failed.
