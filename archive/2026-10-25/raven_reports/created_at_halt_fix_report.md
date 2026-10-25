# Created_at halt fix — report

## a) What changed

- `src/storage/native_fetch_pair_upgrade.ts`: `read_with_moved_turns` rethrows the validator's `Record_validation_error` through `failure_describing_the_record`, as the move does.
- New `describe_stored_record`: the conversation by its stored id, or "the meeting".
- Validators, seam and the move's wording unchanged. The halt aborts and writes nothing.
- `documentation/platform/data_and_storage.md`: one clause, "as does a halt at a field the record's validator cannot read".
- Missing `created_at`:
  `Stored data at a record in store "conversations", field "turns[1].created_at" could not be read: The field "turns[1].created_at" of the conversation "conversation_halting" is not a string (received undefined). Nothing was written or deleted on this operation. The stored value has to be repaired or removed by hand.`
- Empty `created_at`:
  `Stored data at a record in store "conversations", field "turns[1].created_at" could not be read: The field "turns[1].created_at" of the conversation "conversation_halting" is an empty string. Nothing was written or deleted on this operation. The stored value has to be repaired or removed by hand.`
- The meeting: store `"meetings"`, `of the meeting`.

## b) Carrier

- The message, through the detail, as `failure_describing_the_record` does.
- The field path stays the validator's: the turn index holds, and the log keeps field and reason without the id.
- Written down in its comment.

## c) Results

- `npx tsc`: exit 0.
- `npx vitest run tests/platform/data_and_storage.test.ts`: 85 of 85 passed, the named case included. No test changed.
- Messages above: from a probe outside the repository.

## d) Not done

- A conversation without a readable id stays unnamed: the store alone. The document does not say so.
- The restore shares the read: its refusal names the record too. No case checks that.
- Line endings kept: `.ts` LF, `.md` CRLF.
- A grep also scanned `src/otis/`, `tests/otis/`; names only.
