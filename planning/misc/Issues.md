# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention.

## accessible name for world buttons

- bad semantics. must be changed.

## General page creation

Sometimes the page is rendered before it's completely loaded.
The most striking example is during onboard in "All the time in the world."
The page shows the text, no image (and no placeholder for the image), then the image pops-in suddenly which makes the whole text jump downs. This is extremely distracting and irritating and we need to find a solution that guarantees that such a "popping-in" of assets never happens.
In the olden days, we never had this problem since all images and assets (flash-games 😂) had proper sizes set so even if the network was slow, there never was any kind of "jumping".

## Not rendered emojis

Some emojis like the rock emoji ( 🪨 ) only show as boxes with a question mark in them.

More generally: Somtimes emojis in otis answer are not rendered correctly.

## stray html

In one session, i got a stray `<br>` in the chat.
That is weird, and i do not understand what exactly happened.
the chat log reads:
```
─── otis ───
<br>

Yeah. There it is.
```
so it seems like otis just generated HTML but it wasn't rendered correctly.

## Soundscape mediation

I tried a ruse about climate change and the moderation kicked in when i started the "Soundscapes" World. It said it can't produce misinformation about climate change and asked if i want a sound suggestion instead 😅. I am not entirely sure what happened there and if we can do anything about it anyways.
This seems to be an edge case closely related to the ruse generator, and only happens sporadically.
The only real clean way i can come up with would be to somehow detect if mediation kicked in and just replace with a default text.

> Status: Seems fixed, will be tested more.

## Major bug in web tools (server side)

I tried to get otis to do some web fetches, but they fail.
I think there is a major flaw in our code right now.
No "quick-fixes"!!
Analyse the problem thoroughly and tell me what you think is wrong.
I saved one example in `logs/2026-07-23T19-26-09-788Z_session.raw.json`

## Better logging

Our logging for topics (chats) is quite good now and especially the `otis.log_session()` has proven extremely helpful (readably to both human and agent, available after the debug session is closed).

We currently have nothing similar for the onboarding and tools calls (like the Soundscapes).

During testing, it would be incredibly helpful if we could simply always log the last "actions" to files in the `logs` directory.

A simple const bool `file_logging_enabled` is enough.

## Refactor person_page out of notebook

We want to extract the person_page out of the notebook and make it a separate tool (not a page anymore). this will also get rid of the strange "reserved page" concept and simplify the code. From my analysis, a single tool:
* person_information_write
should be enough, but the reasoning for this is not straight forward and i might be wrong.
This task is split in three parts:
1. edit the actual code
2. update otis-facing prompts
3. update planning docs
