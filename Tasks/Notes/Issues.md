# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.




## The log view opens at its end

Decided on 2026-10-14, in place of a date picker: the diagnostics log view opens scrolled to its newest entry, and the person scrolls up as far as the problem goes. No control. Build.

## page routing flow

we have to rethink the page routing again, when most features are settel.

## A fallback is not always logged

The vault map says a malformed unvaulted value logs its fallback once per entry and page load. The preferences read through `read_string_preference` do; `cache_enabled`, `cache_TTL`, `otis_model`, `otis_reasoning_effort` and `model_selection_revealed` in `src/storage/technical_config_storage.ts`, and `onboarding_completion_flag` in `src/storage/onboarding_completion_flag_store.ts`, fall back and log nothing.

