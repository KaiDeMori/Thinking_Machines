# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.





## The wrong notice at the wall

Found on 2026-10-15, when the context window mark was built. When a conversation outgrows the model's context window, the server refuses the request with a 400 "prompt is too long"; `classify_http_status` in `src/anthropic/model_response_outcome.ts` classifies it as `request_invalid`, whose notice in `otis/system_notices.md` says this is a bug in the app. The `context_exhausted` notice covers only the stop reason `model_context_window_exceeded`. So at the end of a conversation the person reads about a bug instead of being told the conversation has ended. The fix: a notice of its own for "prompt is too long", in the register of `otis/system_notices.md`, that says the conversation has reached its end and a new one can start.

## A notebook page carries the time it was last written

Decided on 2026-10-15, for after the next release. Each notebook page gets one key beside its text: the time the app last wrote the page, in the form of the message timestamp, local time to the minute with the UTC offset. The app sets it on every write of the page; Otis reads it. No creation time, since a rewritten page is new. The stored shape of `notebooks` changes, so the change comes with its upgrade path for the notebooks already released.

## page routing flow

we have to rethink the page routing again, when most features are settel.


