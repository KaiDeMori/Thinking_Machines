# Open design questions

Decisions we haven't made yet — where the right answer isn't settled.

## To stream or not to stream

We already came to the conclusion, that we do not want to "stream" any tokens and rather wait until the full repsonse is back.
I am still thinking about giving the user at least a little hint.
The first thing that comes to mind is "workflow". it would be nice to have some kind of output when the agent starts a workflow, something like "this might take quite a while" or similar.
So the idea "we don't stream" still holds, but maybe there is a hybrid approach?
Could it make sense to give otis a tool that works like "show this single line right now to the user" or "set initial status line"?
Ideally we would use this only at the very start of the turn, since once we show the "during thinking" UI, we really dont want to update it anymore (that would be against our "calm" approach).

Latest thinking: I am still struggling to find out what we really want. On one side, we want no-streaming, calm, almost boring interface, on the other side we still would love to give the user some kind of feedback.
My latest idea was: Would it be possible to give otis a tool like `gauge_complexity` that would allow it to emit a single string early in the thinking. We would encourage it through the system promot to call it once, early in the thinking process, when it has gauge the complexity of the task. It should be very coarse, definitely **not** any concrete time estimates.
More like "I'll be back shortly" or "Oh wow. That might take quite a while."

## page reload during thinking

I am not sure if that is even possible, but ideally, we would have a way to "survive" a page reload during thinking. Maybe even a browser close?
Really not sure. we nee to inspect API docs and online to find out what the options (if any) are.

> Progress: the `beforeunload` guard warns before unload while a turn is in flight, and a persisted send-attempt cap resolves a repeatedly interrupted topic turn into a transparent `send_attempts_exhausted` failure after the third send. Still open — the actual design decision: the reply persists only *after* the artificial thinking delay, so an interruption inside that window discards an already-paid reply. Persisting `ready_to_reveal` immediately and letting the reveal UI own the remaining wait would close the window, at the price of a reload during the delay showing "ready" at once instead of re-entering the thinking time.

## General architecture thought

We can split all logic into two distinct parts:
* "Special"/"other" like "onboarding" or "meet otis", the API key page, maybe more.
* The core "topic" flow. Everything that happens after the user clicked on a previous topic or created a new one.
I fear that we currently mix those and artificially try to "homogenize" them.
I think this leads to dependencies in the code that make our life much harder.
Ideally we would be able to work on either of them without having to worry about influencing the other.

## weird URL behaviour

it seems like the url in the browser is somewhat "detached" from the actual page. i do not understand how this framework works, but we might have some configuration options to make this more streamlined.

## Flappy UI

In a perfect UI, the same elements always appear at the same positions with the same size.
Our app is currently almost the contrary of that.
How could we make the layout more stable?

## viewport

The viewport after a transition is all over the place. Basically chaotic.
We have to find a common solutions where to put the viewport after any kind of transition. I think the best solution is to always put it at the top of the page, so that the user can see the first lines of the conversation.