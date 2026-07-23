# prompt input box
Needs a button that maximizes width and makes it higher. exact values will be tuned by me. kinda  a maximize/minimize(normal) toggle button

# accessible name for world buttons

- bad semantics. must be changed.

# WebGL button

- rename webgl button to "Natural (WebGL)"
- ideally only show if webgl is available

# first cloud is special

In all cloud worlds, we spawn the first cloud outside the viewport (to the right). This works nicely, but it can take too long until the first cloud appears.
This means we have to treat the very first cloud we spawn extra and make sure it spawns close to the viewport edge and not too far off to the right.

# Soundscape mediation

I tried a ruse about climate change and the moderation kicked in when i started the "Soundscapes" World. It said it can't produce misinformation about climate change and asked if i want a sound suggestion instead 😅. I am not entirely sure what happened there and if we can do anything about it anyways.
This seems to be an edge case closely related to the ruse generator, and only happens sporadically.
The only real clean way i can come up with would be to somehow detect if mediation kicked in and just replace with a default text.

> Status: Seems fixed, will be tested more.

# General page creation

Sometimes the page is rendered before it's completely loaded.
The most striking example is during onboard in "All the time in the world."
The page shows the text, no image (and no placeholder for the image), then the image pops-in suddenly which makes the whole text jump downs. This is extremely distracting and irritating and we need to find a solution that guarantees that such a "popping-in" of assets never happens.
In the olden days, we never had this problem since all images and assets (flash-games 😂) had proper sizes set so even if the network was slow, there never was any kind of "jumping".

# Text (Input and Output) width

We currently have basically a "column in the middle" that defines the width of displayed text (chat & prompt box).
We need two more toggle buttons.
- "toggle full-width" button that toggles the whole columng between the current default setting and 90% page width.
- "toggle input height" button that toggles the height of the input box between current default and "nearly fullscreen" (meaning 90% height).

# Better logging

Our logging for topics (chats) is quite good now and especially the `otis.log_session()` has proven extremely helpful (readably to both human and agent, available after the debug session is closed).

We currently have nothing similar for the onboarding and tools calls (like the Soundscapes).

During testing, it would be incredibly helpful if we could simply always log the last "actions" to files in the `logs` directory.

A simple const bool `file_logging_enabled` is enough.

# Not rendered emojis

Some emojis like the rock emoji ( 🪨 ) only show as boxes with a question mark in them.

# Flappy UI

In a perfect UI, the same elements always appear at the same positions with the same size.
Our app is currently almost the contrary of that.
How could we make the layout more stable?

# stray html

In one session, i got a stray <br> in the chat.
That is weird, and i do not understand what exactly happened.
the chat log reads:
```
─── otis ───
<br>

Yeah. There it is.
```
so it seems like otis just generated HTML but it wasn't rendered correctly.

# <shown_in_chat>

I can't see it anywhere. Where should that appear?


# Major bug in web tools (server side)

I tried to get otis to do some web fetches, but they fail.
I think there is a major flaw in our code right now.
No "quick-fixes"!!
Analyse the problem thoroughly and tell me what you think is wrong.
I saved one example in `logs/2026-07-23T19-26-09-788Z_session.raw.json`