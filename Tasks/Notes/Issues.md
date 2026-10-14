# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.




## The log view opens at its end

Decided on 2026-10-14, in place of a date picker: the diagnostics log view opens scrolled to its newest entry, and the person scrolls up as far as the problem goes. No control. Build.

## page routing flow

we have to rethink the page routing again, when most features are settel.

## One fallback is not logged

The vault map says a malformed unvaulted value logs its fallback once per entry and page load. On 2026-10-14 the technical configuration values and the onboarding completion flag got their log line. One value is left: a present `onboarding_resume_step` that `is_resumable_onboarding_step` refuses reads as the language step and logs nothing. The check sits in `determine_initial_route`, `src/initial_route.ts`, because the store returns the raw string.

