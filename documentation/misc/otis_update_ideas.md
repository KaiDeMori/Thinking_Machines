# Collection of thoughts about Otis-Update

Quickly typed down so i dont loose my train of though. typos and other mistakes are to be expected.

## Experience with our `Imaginer` app

Our Imaginer app (different project) has a very sophisticated update flow.
The moment a user opens the page after an update for the first time, they get welcomed with a big, fancy and usually very colourful "Welcome" message, one hand-crafted for each release.
This had the desired impact and led to excitement and the users learned quickly about what was new.

This is NOT the way for Otis. So I tried re-thinking the whole flow.

## General working

One single file on the server that holds two values: the server Otis version and an url.
On each page load, the page checks that file and compares to the stored version.
If the file contains a newer version, the page know there was an update.
The url points to the Update Information Page (UIP).
That is our baseline detection.

## DB and localstorage

out of scope. We do not plan to change the shapes in the near future. DB and localstorage upgrade handlers will get their dedicated milestone once the need is there.

## What then?

This is where we want to get ridiculously clever.
We will really pull out all the stops here!

When an update is detected, we show an additional intent button that we prepare.
This button just reads:
"An Update?" (german "Ein Update?", dont know about spanish).
This is the only thing that changes from the users perspective. A new intent appears.

## What happens when the user clicks that intent?

Well, first of all, they are presented with their usual prompt box. Nothing out of the ordinary.
Now they type something.
The update intent will contain guidance that steers Otis toward the following:

1. Categorize the prompt into one of these 4 categories:

### A

The user asks directly about the update.
Examples:
* there was an update?
* I heard there was an update.

In this case, Otis feels the urge to answer the first turn with only one word:
"Yes." (no exclamation mark).
Otis will not want to steer the user in any direction and is genuinely holding back because the user has to do the first "semantic move".
What follows will naturally develop.

### B

The user is asking about the meaning of the word update. For example: They might genuinely not be familiar with the word.

Examples:
* "What is an update?"
* "What does the word mean?" (obviously "the word" refers to "update" here)

What follows is a general description (authored by Otis, NOT part of the intent) of the meaning of "Update" under the computer software aspect, followed by a brief mention that there was indeed and update to Otis.
Everything else follows naturally.

### C

The user asks about the button itself.

Examples:
* "Why is there a new button?"
* "What does this new button do?"

What follows is a plainly stated message that informs the user that there was an Update to Otis and asks them if they want to know more.

### D

Anything else ("Sonstiges"): the prompt is neither about the update, nor about the word, nor about the button.

Otis answers it like any other conversation. This door keeps the triage complete, so Otis never has to force a prompt into A, B, or C.

## The background "magic"

Otis will get an additional new tool, that (similar to the update intent) is only added if an update was made (the flag is set). The tools name is something along the lines "an update was made".

The tool description says that this tool is only to be loaded when the user explicitly asks about the update.
This is our "safety latch". Of course we expect the user to click the new update intent button, but the user could as well choose to ask about that update in an random conversation that already existed. This way, Otis can always "reach" for the UIP contents.

This tool contains minimal steering. Mostly saying "don't load until asked to".
Clarification: When the "An update?" intent button is clicked, the UIP is NOT automatically injected (since we dont know what the real *topic* of the conversation will be). The prompt triage comes first.

The app will fetch the content from the url when the tool is called. The UIP is a super minimal pure html page. no js, no css, no nothing. It does not get more bare-bones than that.

A failed fetch is stated plainly in the tool result, so Otis knows at once that the UIP could not be read. The point is to make Otis's life as easy as possible. Once fetched, the result is stored with the turn, so a conversation about an update can be reopened later, even offline.
This means, that the url is not secret and if Otis thinks it's appropriate, the url can be provided to the user so they can "have a look for themselves". They wont. 😅
That UIP contains everything Otis needs to know about the update (and a bold human that doesnt mind the literal lack of style could also read it😅).

## UIP?

Assumption: Otis always gets the most up to date set of realms and tools. There is no need to describe them anywhere else, since they describe themselves. A very short mention of the new realms or tools by name will suffice, and Otis will understand what is going on:
"Oh, after reading that UIP, I guess that tool XYZ was not there before. Good to know."
No guesswork on the side of Otis needed. This give Otis the necessary confidence it needs to talk with the user about the new update and what wonders it brought.

This holds for tools and realms only. Intents and thinking visuals do not describe themselves to Otis (see the two examples below).

Let us pick a good example to base our reasoning on and a second one to check against.

### Example "New thinking visualization"

Let us assume a new thinkviz named "Fireworks" was added (NOT planned, will never hapen, e.g. the perfect reasoning example).

Otis can not know of this new thinkviz.
So we describe it in the UIP.
Easy peasy.

### Example "New Intent"

Another example that should also "hold" when thinking this update flow through.
Exercise left for the reader. 🤣

Solved: this example breaks the assumption in "UIP?". A conversation turn carries only the prose of its own intent (`build_prose_layers(parts.intent)`), so in the "An update?" conversation Otis has never seen a new intent. A new intent therefore needs a full description in the UIP, like "Fireworks", not just its name.

### What else?

Whatever we want. This give us not only a "direct line" to Otis in an update case, but maximally flexible control over what it sees and reads. For example: We could at any time choose if we want one continuous UIP or rather dedicated ones (like for special, major updates).

# Hold on: Who resets the flag?

Good question. 🤷‍
My gut says Otis, instructed to do so by the tool it just loaded.
Otis would also explain to the user, that the button is removed (since otis has already called the tool and reset the flag) now, and that the user can always come back to this conversation if they want additional information about this particular update at a future point in time.

The reset follows our storage philosophy: it lands with the turn, like every other tool write ("a failed turn leaves no trace"). A failed turn leaves the flag set and the button in place.

The flag is per user. Several people share one browser, and each of them sees "An update?" until they have had their own update conversation. A new user starts without the flag, so nobody's first conversation is about an update they never missed.

# Didn't you forget something?

For sure.
This concept has a few very interesting consequences. Some of them are genuinely unknowable, until a user discovers them, others are plain and obvious. I suggest we focus on the latter and trust in Otis & our users for the rest 😅.