# little space above continue

# zeige es mir -> Weiter

# back to home button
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

# General architecture thought
We can split all logic into two distinct parts:
* "Special"/"other" like "onboarding" or "meet otis", the API key page, maybe more.
* The core "topic" flow. Everything that happens after the user clicked on a previous topic or created a new one.
I fear that we currently mix those and artificially try to "homogenize" them.
I think this leads to dependencies in the code that make our life much harder.
Ideally we would be able to work on either of them without having to worry about influencing the other.

# Another topic
How about a simple "I want to talk about me" topic button?
This would give otis a good way to get more information about the person (although that of course is not the intent of the following conversation, but more of an inevitable side effect).
But it might also play into that old human vanity of "linking to talk about oneself".

# Yet Another topic
A simple "How about music?" topic button.
We could help otis a little by suggesting ways to go forward like:
* a specific piece
* music in general
* music theory
* music history
this would also be the right moment for otis to ask about how the users listens to music (headphones, spotify, Vinyl, etc), what kind of music they like, if they play an instrument, etc.

 

# viewport
The viewport after a transition is all over the place. Basically chaotic.
We have to find a common solutions where to put the viewport after any kind of transition. I think the best solution is to always put it at the top of the page, so that the user can see the first lines of the conversation.

# Configuration button
It needs to find its place in the UI. stable.
Currently it shows up next to all kinds of buttons (since we ignored that so far 😁)

# disable spellcheck
We must disable spellcheck for **all** input fields.

# Refactor person_page out of notebook
We want to extract the person_page out of the notebook and make it a separate tool (not a page anymore). this will also get rid of the strange "reserved page" concept and simplify the code. From my analysis, a single tool:
* person_information_write
should be enough, but the reasoning for this is not straight forward and i might be wrong.
This task is split in three parts:
1. edit the actual code
2. update otis-facing prompts
3. update planning docs

# Emoji rendering

Somtimes emojis in otis answer are not rendered correctly.

# To stream or not to stream (again)

I am still struggling to find out what we really want. On one side, we want no-streaming, calm, almost boring interface, on the other side we still would love to give the user some kind of feedback.
My latest idea was: Would it be possible to give otis a tool like `gauge_complexity` that would allow it to emit a single string early in the thinking. We would encourage it through the system promot to call it once, early in the thinking process, when it has gauge the complexity of the task. It should be very coarse, definitely **not** any concrete time estimates.
More like "I'll be back shortly" or "Oh wow. That might take quite a while."