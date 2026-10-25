# Custom styles tests: report

## a) Files changed

- `tests/experience/cloud_worlds.test.ts`: 6 cases added, 11 runs. No kept case extended: they assert the Delete two-step and a name prefill, and their names would claim more.
- `tests/experience/thinking_visuals.test.ts`: 4 cases added, 8 runs.
- `tests/experience/cloud_worlds.behaviours.md`: 6 lines, one sentence split in two ("The dialog reports its outcome, and persistence is the caller's.").
- `tests/experience/thinking_visuals.behaviours.md`: 4 lines.
- Line endings kept: CRLF in `thinking_visuals.test.ts` (its one bare LF line stays), LF in the other three.

## b) Rows and the cases that close them

`cloud_worlds` section:

- Record fields: "A custom style record holds ..." puts a record with hotkey `q` and one without through `put_custom_style`, a fixed `created_at`; checks field names and values.
- Shelf: "The shelf re-renders when the set changes." (3 worlds). One open shelf; save two, rename one with new settings, delete both. The captions follow, and the world its button starts reads the stored settings.
- Update: "Update saves the name, the hotkey, the current settings and a fresh emblem." (2 scenarios: new name and key `R`, stored `r`; both untouched). Same `style_id`, `world_id`, `created_at`; raised cloud count; the Blob put is the new capture.
- Outcome: "The dialog reports its outcome." (padded name and `Q` give the trimmed name, `q`, a Blob; delete; cancel). "Persistence is the caller's." (New then Cancel, and Update then Cancel after a panel edit, write nothing; New then Save stores `Evening`, `r`).
- Adoption: "New saves the current settings as a new style, and the world adopts it." (3 worlds). Update opens on "Evening"; its Save writes only that record; Dawn is unchanged.

`thinking_visuals` section (four rows, not three):

- "The custom style dialog saves a custom style." (3 worlds). The reported id equals the stored and cached id. Then New, and Update with a raised count in the same world: two records, new settings on Evening, Dawn unchanged.
- "The dialog opened by Update renames the style." Same `style_id` and `created_at`, one record, cache agrees.
- "The dialog opened by Update changes the style's hotkey." `q` shown; `R` stores `r`; a second Update keeps `r`.
- "The dialog opened by Update saves the current Settings." (3 worlds). Same `style_id`, settings equal `read_settings()`, one record.

## c) Rows not closed

- None. Limits: the shelf case drives the cache, not the dialogs; the stored emblem's content cannot be read back (see d).

## d) Findings

- No case fails against the code.
- Test environment, not source: a Blob does not survive fake-indexeddb under jsdom, since Node's `structuredClone` makes a plain object of it. `load_custom_styles` after a write therefore halts with "image_blob is not a Blob". The new cases save through `save_new_custom_style`, fix `created_at` with a faked `Date` for that save, and read the written Blob at the call of `put`, through a pass-through spy.

## e) Gate

- `npx tsc`: exit 0.
- `npx vitest run tests/experience/cloud_worlds.test.ts`: 30 passed (19 kept, 11 new), three runs alike.
- `npx vitest run tests/experience/thinking_visuals.test.ts`: 15 passed (7 kept, 8 new), three runs alike.
- Fault check: 28 deliberate breaks of a scratch copy of `src/`, outside the repository. Each failed a new case; 19 failed no kept case. The repository's `src/` was not touched.
- One read-only `git status` ran by mistake. Nothing else touched git.
