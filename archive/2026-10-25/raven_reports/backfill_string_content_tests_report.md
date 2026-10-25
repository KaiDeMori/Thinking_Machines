# Backfill string content tests — report

Nothing in `src/` or `documentation/` changed; no `otis/`, `.realm.md`, `.intent.md` or `prompt_composition.test.ts` opened. One read-only `git status` ran by mistake. Line endings kept: test and behaviours files LF, `package.json` CRLF.

## a) Counts

- Replaced: 5 cases, by 7.
- Added: 4.
- Renamed: 2.
- Cases: 85 before, 91 after.

## b) Replacements and reasons

- "A user message whose content is a string is left as it is." became "…becomes the block and then one text block holding the string, `[block, text]`." The document backfills a string.
- "The restore backfills conversations and the meeting." became two cases: a Backup from before the message timestamp, and an Otis 1 Backup whose string turns land with the block, the archive file untouched (same bytes, string turns read back). The old Otis 1 half kept `kept_turn`'s string bare.
- "A `tool_result` user message is the same object afterwards." became "A turn whose first message from the user holds a `tool_result` block is left as it is." and an identity case (c). Its second turn expected a later text message to gain the block.
- "The block present… returns the value it was given." became "A user message that carries the block, first or second, is left exactly as it is by the upgrade and by the restore." A real restore lands the records byte for byte.
- "For a record changed by the backfill alone, the copy store holds the original." became "…is written, and its copy store holds it exactly as version 1 stored it."
- `greeting_without_the_block` holds its prompt as a string, a shape builds stored (finding 3). No expected result changed.
- Added: `[document, text]` to `[block, document, text]`; a second run, the restore of a Backup taken after the upgrade, changes nothing; a conversation without a readable id is named by its store alone; the January and July offsets.
- The offset case runs only in Europe/Berlin through `test.runIf`, like the existing zone cases; elsewhere vitest counts it skipped. No faked clock: one turn always lies in the other half of the year from the run.
- Renamed (B): "Every other block…" ends "…and without a missing block is not written."; its assertion stands. "A record without a native fetch pair is not written." became "…and without a missing block is not written; a record changed by the backfill alone is.", expecting a string-prompt conversation's puts.
- Behaviours file: the step 10 lines and the two stale lines in the document's words, one per behaviour; the "ordinary restore path" lines gain "the backfill".

## c) Identity checks

- Kept: every other message of a turn whose user message gains the block is the same object. The document: "every other message of the turn is left exactly as it is".
- Dropped: `move_native_fetch_pairs_of_record` returning the record it was given; the document says nothing of the returned record.
- Expected blocks: literals in Europe/Berlin, from a table keyed by instant; the renderer elsewhere. In Berlin a missing instant throws.

## d) Engines

```
  "engines": {
    "node": ">=22.6"
  },
```

Inserted before `"scripts"`; no other line touched.

## e) Findings

- None: every case passes against the code.

## f) Results

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/platform/data_and_storage.test.ts`, Europe/Berlin: `91 passed (91)`. Before: 3 failed of 85, the two the fix report expected and the `tool_result` case.
- Same file in other zones: UTC and America/Los_Angeles `88 passed | 3 skipped`; Pacific/Kiritimati `89 passed | 2 skipped`. IANA zones ran from PowerShell; Git Bash drops them.
