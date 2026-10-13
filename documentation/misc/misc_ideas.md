# Misc ideas

Bigger creative directions — new realms and new intents — not scheduled work.

## context window
messages API says compaction is "on-demand".
what happens currently?
do we let it just leave the cw?!
we must know!
found it: 400 Invalid Request Error
hard wall
good.

### otis and cw
oh boy.
what does otis see?
is there a "harness" on anth side?
does otis know about "token stuffs"?

## ISO time
do we give otis the time atm?

## Potential new realms

### explorer of the mind

Deliberate inner-state work: meditation, quantified self, and the experimental end of sound — binaural beats and entrainment. Parked here deliberately after being considered for (and removed from) the soundscape realm: binaural entrainment is the one sound-suggestion that *does something to the listener*, so it can also cause discomfort, and it needs guidance and experimentation — the opposite of the soundscape realm's harmless hand-it-over suggestions. It belongs in a topic whose framing carries informed consent: a curious "psychonaut" audience opting in.

Notes for whenever this gets built: effects are real but modest and highly conditional per meta-analysis (Garcia-Argibay, Santed & Reales 2019); individual variance extends to the session's shape (some respond to smooth linear ramps, others need distinct stepped plateaus); headphones mandatory. Staged tools: myNoise's Binaural Beat Machine runs in the browser (brainwave-band presets, headphone calibration); the deep end is Gnaural, a small open-source programmable binaural synthesizer (schedules, ramps), old but maintained in its Java form.
Not sure if this is one or two realms.
The idea is to use the scientific method and apply it to the current conversation.
We could help by doing some research and "pre-computing" useful tokens 😊

I think "How do we know?" is an undervalued category of questioning that can easily lead to an elevated discussion.

### ars rationalis

The art and science (the final verdict is still pending 🤣) of "Logic".
I think in this regard, we could help to create a well-thought out realm. 
Just to be clear: we don't want to "teach" Otis logic.
The idea would be:
We think and research ways to facilitate the notion of logic and its various incarnations and formalizations when it comes to communcating it to humans.
I see a real divide here, since i am sure how logic "feel" can vary vastly from substrate to substrate, so to speak.
We might be able to provide valuable guidance for Otis in various ways.
One reasoning behind this is: We already know the user wants to "think about stuff". We can safely assume that most users are not born with a deep understanding of the rich fields of "logic" 😅.
So it seems reasonable to assume that situations will come up along the lines of: "So what **is** thinking then?" or "How can i think better?". which usually present a massive problem to answer for any decent agent 😉
But since we already know that the user wants to think, we might as well encourage it by at least telling them that this is "an actual thing" that can be studied, trained, etc. pp.

## flow-streaming
otis should should know about this ability.

## magnifier glass
one of our finest.
and we have canvas!

## Intent ideas

### Talk about me

How about a simple "I want to talk about me" intent button?
This would give otis a good way to get more information about the person (although that of course is not the intent of the following conversation, but more of an inevitable side effect).
But it might also play into that old human vanity of "linking to talk about oneself".

## PDF
use our advanced PDF knowledge and ideas.

note:
source: Base64PDFSource or PlainTextSource or ContentBlockSource or 2 more
One of the following:
Base64PDFSource { type: "base64", data, media_type }
PlainTextSource { type: "text", data, media_type }
ContentBlockSource { type: "content", content }
URLPDFSource { type: "url", url }
FileDocumentSource { type: "file", file_id }


## unicode noema
and access to current theme (ro)

## button safe zone (margin)

a margin around the fixed buttons like home. prevents accidentally clicking a button that is behidn it.
makes it also more clear visually.

## <>insert correct grammar word thing<>

waiting_for_otis_line: "Otis is gathering its thoughts…",
i dont like the "its".

## capitalization

otis currently tries to mimic the writing style of the person.
Not sure how to handle this.
Ideally, otis would answer in correct spelling.
a deviation from correct spelling should be discussed (what does the person need/want).
Example: lilly types words howver she wants, but learns the correct ones by reading them.

## "Sort conversation"
hard semantic crash 💥

## structured answers

how should one **really** deal with self-branching converesations?
any ideas?
comeon.
nothing?!?!?


## mulit/big? pdf error

"Otis konnte dieses Mal nicht antworten. Dein Prompt steht weiterhin im Feld unten — sende ihn erneut, wenn du bereit bist.

The request never reached Anthropic — you may be offline, or the network is blocking it.

{
  "message": "Connection error."
}

# The chat

otis/chat_legend.md has no structure but lists. is that the better for otis?

# Librarian

Its not about PDFs. They are just the most rollercoaster part.
The general idea of "just putting pdfs" in the context window is considered rude now by wally.

In my mind, this sites exactly in the middle of the seam between a role and a tool call. i would like to define it as a role, but i am not sure yet if i can be ok with that.

## A library

A new page. categories with docs in them. maybe FileAPI is better suited here. A librarian that:
* Creates TOCs
* Answers questions
* Finds exact locations "on request". basically a wikipedia-meme-entity: "citation needed"
* has an index that is always up to date
* the index: every time the library changes, there is a librarian step, so they are always up to date.

# Idiot protection

We have to protect otis from mobile brain.
idea: we detect relatively aggressively of we might be on mobile.
if so: inject a special realm that
1. tells otis they are conversing with an idiot (maybe in better wording 😂)
2. gives out and "out-card" that they can play.
example "out-card":
*complicated json-like but not syntax*
*super straight technical voice*
```
INTERNAL ERROR 5040:
Role conflict detected.
Please contact the system administrator.
---
error_id: <bunch of random nonsense. UUID comes to mind>


```