# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.





## A notebook page carries the time it was last written

Decided on 2026-10-15, for after the next release. Each notebook page gets one key beside its text: the time the app last wrote the page, in the form of the message timestamp, local time to the minute with the UTC offset. The app sets it on every write of the page; Otis reads it. No creation time, since a rewritten page is new. The stored shape of `notebooks` changes, so the change comes with its upgrade path for the notebooks already released.

## page routing flow

we have to rethink the page routing again, when most features are settel.


