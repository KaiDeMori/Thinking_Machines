Preamble: Most of these come from my daughter, one from a user in Switzerland. The origin of each report does not and must not matter. Although she is obvisouly special *to me*, we treat all our users the same, when it comes to Otis feedback. Reasoning: In this case, we are only the "middle-entities" and it is not up to us to judge.

# Always show last user prompt [DONE]

We currently show the last user prompt only on the first page.
What we need is an expandable/collapsible box.
collapsed, it is one line and shows the first line of the previous prompt/message to Otis, abbreviated with "…" if necessary (classic).
A small down/up chevron (same graphic that the prompt box has).
In its expanded state, it opens up (height increases to multiple lines) with a vertical scollbar.
The exact height will be determined by me (the human user) visually, once we have the feature.

The box should of course respect wide and narrow mode.

# hotkeys for thinking visualization selection [OPEN]

We want the thinkviz selection to be keyboard compatible.
This means assigning each existing thinkviz button a hotkey based on the name.

Example: 

When the user has sent the message to Otis and they get to the waiting page, they can simply hit one single key (no combinatio!) and the corresponding tinkviz start. For any unassigned keys, simply nothing happens.

This sounds easy, but it get's a "tiny bit" more complicated:
Custom Themes.
Not sure how to solve that, yet.
First thought: The custom cloud in the sky theme dialog gains a "Hotkey" setting. Simple input with maximal char length of `1`.
Then we also have to check against existing hotkeys and reject an entered one if it already is used (red border, disabled save button, for now no error message).

We also show the hotkey "character" in the buttons label in bold.

These would be my proposed fixed (not changeable) default hotkeys:

"B"lank screen
"C"artoon
"F"luffy
"T"urbulent
"G"ooey
"N"atural
Natural ("W"ebGL)

# Enter for Show me [DONE]

Again: we want full keyboard compatiblity and I am happy that our users demand it! 🤗 It means they "get it". 😉

The idea is simple: Once the "Show me" button is shown, Enter should click it.
In hindsight: obvious 🙄

# Und könnte oben neben "Otis" im Chat noch der Chatname (+ Kategorie) stehen? [DONE]

What she means is: Currently, we do not show the current conversations title and category (or "unsorted") while being in a conversation. I don't think the description should be shown (and she implicitly doesn't mention it!).

We will have to vibe the "where" and I have to fine-tune it in-browser.
My "designer-gut" (that sounds horrible 😅) tells me there is perfect space, under and between the current "page flipper" and the Otis character image. It might get a little "squeezy", but we will see…

