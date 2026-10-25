# Native tool seam: upgrade tests report

## a) Files changed

- `tests/platform/data_and_storage.test.ts`: 20 cases added, 5 replaced by 4 (two old halt cases became one). 41 cases before, 60 after.
  - The restore cases belong here too: `data_and_storage.md` describes the restore.
- `tests/platform/data_and_storage.behaviours.md`:
  - The eighteen lines of the fix report's list, in its words.
  - Three lines in the document's words: the validators read a copy store with its own store's validator, and the Backup takes the copy stores (both part of "as above"); the `tool_result` holds what the native tool seam gives (the C cases).
  - Shorthands: "native fetch pair" loses "in one assistant message"; "custom fetch pair", "exchange" and "copy store" are added; "ordinary restore path" gains the move.
  - Three old lines replaced (the PDF line, the two halt lines); the restore path line gains the move.
- C, the weak cases:
  - An issued put before the halt: the halt case puts each shape in the meeting after a moved conversation; "A halt writes nothing" records four puts before its halt.
  - A second open after a halt: in "A halt writes nothing". It halts the same way and writes nothing.
  - A fresh database at version 2, and a fetch error and an empty page through the seam: their own cases.
- Nothing touched outside `tests/` and this report. No git. No `.realm.md` or `.intent.md` file met.

## b) Replaced cases and why

- "A PDF source becomes `PDF content detected.`, as an error, and nothing of the PDF is kept." became "A PDF source becomes `PDF content detected.`, as an error."
  - It searched the whole database for the PDF bytes. The copy store now keeps the record as version 1 stored it, PDF included, as the document says. The case now checks the moved record only.
  - The document still says "nothing of the PDF is kept", which reads against its own copy store sentence.
- "A pair of the custom `web_fetch` is left exactly as it is." keeps its name.
  - It compared the text of the whole database. The handler now creates two copy stores on every run, so that text changes. The case compares the conversations and meetings stores, and checks that the copy stores are empty.
- "A call without its result in the same message halts the upgrade as a vault halt does: ..." is replaced by the new halt case.
  - The document now moves a result that stands in the next assistant message (its own new case). It halts only on a call with no result anywhere in the turn.
- "A result without its call before it, a block between a call and its result, and a message that cannot be read each halt the upgrade the same way." became "An unreadable message, a call with no result anywhere in the turn, a result without its call before it each halt the update."
  - A block between a call and its result no longer halts: it is gathered before the calls ("Several fetch calls and then their results become one exchange.").
  - Each shape halts once in a conversation among others and once in the meeting.
- "The converted state takes the ordinary restore path" keeps its name.
  - The move now stands between the store-set check and the validators, and the validators take the moved state, not the converted one. The passthrough mock of `archive_validation` records the move.
- The other cases of the section are kept as they are and pass. The fix report expected "Every other block ..." to fail; it counts only the puts into the conversations store, so the copy store's put does not show.

## c) Behaviours with no test

- None. Each of the eighteen has a case named by it.
- Limits:
  - The restore and Backup cases for copy stores run on a database made at version 1 that holds copy stores (`create_copy_store` on its version-change transaction). `database_version` is 1, so the restore cannot open a database that the handler raised to version 2.
  - The log is read from the browser log store with `MODE` stubbed to `production`, because the log is off under the test runner.
  - The puts expected before a halt in the meeting rely on the handler reading the conversations first. The document does not set that order.

## d) Findings

- No case fails against the code.

## e) Results

- `npx tsc`:

```
(no output)
exit=0
```

- `npx vitest run tests/platform/data_and_storage.test.ts`:

```
Test Files  1 passed (1)
     Tests  60 passed (60)
```

- The same vitest run before any change: 4 failed, 37 passed (41). The failures were the replaced cases, all but the "same message" halt, whose fixture still halts.
