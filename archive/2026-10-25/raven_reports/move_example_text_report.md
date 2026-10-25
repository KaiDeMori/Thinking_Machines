# Move example_text.md

## a) New path and pattern
- New path: `src/pages/example_text.md`, beside `src/pages/appearance_controls.ts`, its only importer. The name is unchanged.
- Pattern: raw text used by one module sits beside that module. See `./UI_strings_contract.ts?raw` in `src/localisation/`, and `./prompts/*.md?raw` in `src/conversation_history/` and `src/thinking_visuals/`.
- Root `assets/` holds shared images, fonts and icons. `otis/` holds persona prose. Neither fits.
- The documents state no rule for interface text, so the choice follows the code.

## b) Changes
- Moved `example_text.md` to `src/pages/example_text.md`. Bytes identical by SHA-256, CRLF kept, root copy gone.
- `src/pages/appearance_controls.ts`: `import example_markdown from "./example_text.md?raw";`. CRLF kept, no other line differs.

## c) Verification
- `npx tsc`: exit 0, no output.
- `npx vitest run tests/platform/technology.test.ts`: 1 file, 26 tests, all passed. It renders the Appearance page.

## d) Not done, and notes
- `_commit_analysis/commit_metrics.json` names `example_text.md` twice, as files of two June 2026 commits. A history record; left as it is.
- No document, script, config or test mentioned the file.
- `tests/platform/internationalisation.test.ts` also renders the Appearance page. Not run, as one file was asked for.
- A first `sed -i` edit turned CRLF into LF. I restored the file from a byte-identical copy and redid the edit byte-exact.
- Files ending `.realm.md` or `.intent.md`: not opened; 13 skipped in the final search. Three early Grep runs had no exclusion; they showed no line from such files.
