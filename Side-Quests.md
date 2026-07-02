# little space above continue

# zeige es mir -> Weiter

# Users page
the Back to Home sits at a strange position.
Maybe we should find a permanent place for that button.
Currently it is always at a different position, depending on what page is shown.

# weird URL behaviour
it seems like the url in the browser is somewhat "detached" from the actual page. i do not understand how this framework works, but we might have some configuration options to make this more streamlined.

# To stream or not to stream
We already came to the conclusion, that we do not want to "stream" any tokens and rather wait until the full repsonse is back.
I am still thinking about giving the user at least a little hint.
The first thing that comes to mind is "workflow". it would be nice to have some kind of output when the agent starts a workflow, something like "this might take quite a while" or similar.
So the idea "we don't stream" still holds, but maybe there is a hybrid approach?
Could it make sense to give otis a tool that works like "show this single line right now to the user" or "set initial status line"?
Ideally we would use this only at the very start of the turn, since once we show the "during thinking" UI, we really dont want to update it anymore (that would be against our "calm" approach).

# page reload during thinking
I am not sure if that is even possible, but ideally, we would have a way to "survive" a page reload during thinking. Maybe even a browser close?
Really not sure. we nee to inspect API docs and online to find out what the options (if any) are.

