# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention.

## General page creation

Sometimes the page is rendered before it's completely loaded.
In the olden days, we never had this problem since all images and assets (flash-games 😂) had proper sizes set so even if the network was slow, there never was any kind of "jumping".

> Status: Fixed for onboarding's `welcome`/`meet_otis` steps and the config-hub "re-read welcome" page. Images: each step now awaits its scene image's decode before showing the page at all (not just reserving its space), and every scene image carries its correct `aspect-ratio` as a backstop — `build_visual_representation_scene_image_when_ready` in `visual_representation_scene_image.ts` is the mechanism. `meet_otis` had a second, bigger version of the same mistake: it used to paint an empty reply area and a hidden composer, then fill/reveal them once two IndexedDB reads resolved — a bigger pop than the image ever was. It now resolves that initial state (is this a fresh visit, a resume, or a wrapped conversation) before the first paint, so the page appears already correct; only a genuinely pending Otis reply (which can take real seconds) still arrives after the page is shown, signalled by the existing "waiting for Otis" status line.
> Not covered: anything outside onboarding — e.g. the thinking-visual shelf's thumbnails still load progressively. Revisit if the same pop-in shows up elsewhere.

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

## Better logging

Our logging for topics (chats) is quite good now and especially the `otis.log_session()` has proven extremely helpful (readably to both human and agent, available after the debug session is closed).

We currently have nothing similar for the onboarding and tools calls (like the Soundscapes).

During testing, it would be incredibly helpful if we could simply always log the last "actions" to files in the `logs` directory.

A simple const bool `file_logging_enabled` is enough.

## fenced code blocks

currently often get a horizontal progress bar.
We have to try what would work better, forcing line breaks (overflow) or widening the box.

### syntax highlighting

We also have to investigate the option of syntax highlighting again.

## Logging for Testers

I just realized there is a second case we have to cover (not just the "i test local").

During early testing, we need a way for our testers to send us a full chat history if something goes wrong. Otherwise we would have no idea what happened.

The situation:
The page is fully hosted on our server. no server-side code.
The tester Bob opens the page and tries some stuff.
Then Bob runs into a problem.
Now we need a way for Bob to send us the full log.

Ideally, we would present the log in a fullscreen debug text area with a "copy to clipboard" button that copies the content to the clipboard.
This feature is accessed via a hotkey or similar. make a good suggestion.

We currently have `file_logging_enabled` and need a new semantic for this.
I suggest `browser_logging_enabled`.

# Output token "cost"

Upon receiving a response, we need to log the token amounts in a good format to the console.

# sitting notes

I don't like the semantics of `standing_note` and it constantly confuses me.
Please list all code entities that use this wording.

# Error rendering

We are showing some kinds of errors in chat. That is good, but they are currently badly formatted (= not at all formated).
Ideally we would pretty-pring json and show all errors in fenced code blocks.
