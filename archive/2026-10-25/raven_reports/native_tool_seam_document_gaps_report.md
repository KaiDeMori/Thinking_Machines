# Native tool seam: two document gaps

## a) The gaps, the sentences added

### A. Diagnostics log entries

`documentation/platform/technology.md`, Diagnostics log, after the sentence on onboarding steps, uncaught errors and fallbacks:

> From the version check, `pass_database_version_check` in `src/database_version_check.ts`, it records each event in an entry headed `version check`: the database version seen on every start, the update notice shown, the Backup handed to the browser or the Backup failed, the database opened at the raised version or the open failed, and the database version that could not be read.

- Each item follows an event string that `src/database_version_check.ts` hands to `log_version_check_event`.

### B. The `web_page` gate

`documentation/otis/realms/realms.md`, The online realm, at the end of the paragraph on the coupling:

> The `web_page` kind of flow streaming fetches only while the online realm is coupled into the conversation turn, `online_realm_is_coupled`: with `enable_online_mode` off, or without the online realm, its result is the one sentence `Online mode is off.`, as an error, with no koan.

`src/anthropic/anthropic_models.ts`, the comment on `enable_online_mode`, its last line extended by one clause:

> composed into the main turn, and whether the web_page kind of flow_stream ever fetches a page.

## b) Verification

- `npx tsc`: exit 0, no output.
- Line endings: both documents LF, kept. `src/anthropic/anthropic_models.ts` CRLF, kept, no bare LF.

## c) Not done

- Nothing of the task is left undone.
- Seen, outside the task, unchanged: the Diagnostics log list in `documentation/platform/technology.md` also lacks the thinking visual notices (`log_thinking_visual_notice`) and the model errors (`log_model_error`).
- No `.realm.md` or `.intent.md` file was met or read. No git, no skill.
