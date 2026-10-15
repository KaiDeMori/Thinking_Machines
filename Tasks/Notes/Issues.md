# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.





## The flow's web page kind

Decided on 2026-10-15, not built. `flow_stream` in `src/otis/flow_streaming_tools.ts` has three kinds, `manual`, `notebook_page` and `conversation`; the fourth, a web page, cannot fetch in the browser, since the page's text comes from the server's `web_fetch` tool. Of two shapes, the chosen one is the last fetch as the key: Otis fetches with the server's tool, then calls the flow with a kind that means what the last fetch returned, and the tool finds that result in the turn's own entries and returns it with the koan. The text passes Otis once, going in. The other shape, Otis handing the fetched text back as the key, was rejected: it makes Otis the sender of what it asked to receive. Needs one look at how the turn records the server's fetch results before a raven builds it.

## A notebook page carries the time it was last written

Decided on 2026-10-15, for after the next release. Each notebook page gets one key beside its text: the time the app last wrote the page, in the form of the message timestamp, local time to the minute with the UTC offset. The app sets it on every write of the page; Otis reads it. No creation time, since a rewritten page is new. The stored shape of `notebooks` changes, so the change comes with its upgrade path for the notebooks already released.

## page routing flow

we have to rethink the page routing again, when most features are settel.


