# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.


## One tab

Decided on 2026-10-14. Otis runs in one tab per browser: the first tab takes a browser lock, and a second tab that cannot get it shows "Otis is open in another tab." and does nothing else. No take-over button. Build, after C.


## Privacy: the diagnostics log holds no personal data

Decided on 2026-10-14 and built the same evening: the log strips at the write, in `append_log_entry` in `src/diagnostics/file_log.ts`, and a stripped string reads `___redacted___`. The prompts, the replies, the request envelope and the tool calls are stripped; the entries keep their shape. Left to do:

- Two tests in `tests/platform/technology.test.ts`, Diagnostics log, expect prompts in the log and fail on purpose. Change or delete them.
- `documentation/Otis_Manual.md`, Diagnostics log, still says the log records the person's prompts and Otis's replies. Delete that.
- A vault halt quotes the stored value it failed on, in full, and the halt's message reaches the log. Decided on 2026-10-14: the notice on the screen keeps the value, the log entry keeps the store, the field and the reason without it. One line in `Tasks/Notes/data_vaulting_map.md`, Rules, and the place in the code where the halt's message is logged.


## Date cap
A simple datetime picker that filters the log and only shows log entries **after** the selected datetime. Ideally we would set it to "the last 24h" (calculating from current local time). The user can always change it.

These are applied dynamically, the underlying log does not change due to these!

## page routing flow

we have to rethink the page routing again, when most features are settel.

## A fallback is not always logged

The vault map says a malformed unvaulted value logs its fallback once per entry and page load. The preferences read through `read_string_preference` do; `cache_enabled`, `cache_TTL`, `otis_model`, `otis_reasoning_effort` and `model_selection_revealed` in `src/storage/technical_config_storage.ts`, and `onboarding_completion_flag` in `src/storage/onboarding_completion_flag_store.ts`, fall back and log nothing.

