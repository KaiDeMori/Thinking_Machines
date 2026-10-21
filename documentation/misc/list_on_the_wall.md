
# list on the wall


## Widened person base

our person base has grown.
Otis was made for L.
But now more and more "not kids anymore" converse daily with otis.
Friends and family and colleagues soon.
They do not want to owe wally many.
They are also interested in efficiently using models and cache (for wally, reasoning is max :-) ).

This means Otis needs dedicated UI for:

- easily checking estimated cost
- easily switching models (wallys reocmmendation is: per-conversation)
- setting cache on a "per-send" basis.

## Expert mode

Toggled in config page.
-> warning dialog.

## cache settings [DONE]

> Expert mode

one UI element allows quick toggle between 5m and 60m. this will be used for the next "send" and is a global thing.
I think just visible in the conversation page

## cache timer [DONE]

> Expert mode

per-conversation.
simply based on last send. no magic. its not accurate and it will never be.
we will find nice calm design. a circle that fills seems right or a sand hourglass.


## keep-warm checkbox

with the "max tokens 0" trick.

after the clock.
per conversation.
a checkbox, when enabled keeps the cache warm.
label "keep-warm".
should be on the shelf too, but only as a prominent warning symbol (we can try the unicode ⚠)
a hard limit (i suggest 1h for 5m TTL and 6h for 60m).


## calm tools

a pack of calm tools for otis.
foremost: calm web useage if we can do anything about it.
at least give otis a fighting chance.
ideally otis could just spawn haikus to get clean md from websearches.
Project Pina has advanced details and prompts.

maybe tool builder can help

## Otis conversation search tool

A calm tool for otis to easily search through conversation.

# hosting server for Otis

Should we give Otis the exact URL its hosted at?
We would inject it, based on an environment variable, during build.


## JS calc app for Otis

giving otix .exec() might not be a good idea. too much can go wrong by accident. maybe there is a library that we could expose to Otis, so otis could do quick math with that. no server would be needed at all, so latency could be crazy low.

-----

# Pagination

## add quick-jump dropdown

just a dropdow, all page numbersz

## maybe another "overview" layer?

for example we could have an overview that only shows the start (first phrase) of each turn.

-----

# Home screen

## layout

see screenshot.
stars are favs: always sorted first

## search

unclear: dedicated param config dialog or in home

but must be exhaustive, more options better, notepad++ might be a good target. unsure

### search box

always visible.

## sort

similar to search
sort by would be a good start
checkbox for "ignore favs"


-----


## Error icon

> Expert mode

What a major error occurs and we would be interested in actually getting the log.

maybe
documentation/misc/Warning_Icon.md


-----


# limits!

We need limits for notebook page sizes and the person page.







