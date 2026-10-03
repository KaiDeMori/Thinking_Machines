# Feature Notes


# Make the in-app log better

The hotkey enabled log could need a little upgrade:


# The hardest philosophical question ever

Should we make it possible for the user to change Otis' name?

# Pagination

## add quick-jump dropdown

just a dropdow, all page numbersz

## maybe another "overview" layer?

for example we could have an overview that only shows the start (first phrase) of each turn.


# State reason for pagination

We must briefly add the reason why Otis uses pagination instead of doom-scrolling somewhere. I suppose the Manual, but maybe there is a more fitting place.

Reasons (draft. not final wording!)

## Forever shrinking scollbar knob
After a few "pages", any scrolling becomes unbearable to navigate. The knob in the scrollbar gets smaller and smaller, the general "relative position" of a text block is constantly shifted and it becomes increasingly difficult to "scroll to a specific spot".
I am suffering from this for a long time now, in both copilot and claude code extension. We actuall had to write a claude chat digger skill so former content has **any** chance of being findable.

## Performance
This is a BIG one. Sure, with a few hundred or even thousand tokens, md parsing, formatting, html creation and everything else that needs to happen with those strings is super fast and take almost no memory. This situation change *dramatically* if everything is one long conversation, that has been going on for hours. Even with tool usage and other "meta" stuff removed, the rendering times quickly go up into the seconds. That is not a problem of CPU performance. It seems to be a general limitation of the approach. Same for memory. In both vscode extensions, after a while in a conversation, the editor starts to completely freeze at random intervals, even on powerful machines.

## Psycological effect
There is structurally no differences between doom-scrolling and chat-scrolling. Both are bad for you brain. No research provided, Otis can do that.

## Localizability
Breaks completely when vertically scrolling. It is impossible for a humand to "remember a position" due to the various effects explained above. In contrast: A pagination give a clear and stable "interface". The human can remember "conversation XYZ, page 17" and no matter what they do (except deleting the conversation 😅 or giving it a new name), this will never change.

## Otis conversation search tool
To ameliorate the last few "friction points", Otis has a powerful tool that let's it do very targeted searches over the whole conversation catalog **without** ruining the context window. AND it can tell the user (when asked that way): What you are looking for is in conversation XYZ, currently sorted into category ABC, at page 17. With **one single call** (depending on a few factors of course and the concrete nature of the request). Otis has been tested with conversation containing thousands of turns and it still works snappy, because on each page flip, only a tiny piece (one turn) needs to be rendered.

## One real open point

Currently, the only way to get from page 1000 to page 1 is by clicking "back" 999 times 😅. We will find a better solution for this in the future, but so far no user has reached a conversation length that made the navigation a problem.

# "Chat" must leave the Otis

remove all appearances of the word "chat". This needs a working persistence layer migration path, since the marker (that is already in archives) contains the word.

# Error Symbol

Delicate one.
I think there is a need for an error icon that is overlayed over all pages and sits in one of the corners, maybe. or we find a clever place.
What would we use it for?
Use case: an unvaulted value that is missing or malformed was read as its fallback.
We could open a dialog that tells the user to please report the lines that are in a textbox in the dialog. not a redirect or introduction to the in-otis debug log. The error report in the box must be "human readable", ideally markdow and we would simply inclide what we need (the original value, mostly, and maybe some context).
The dialog would ask the user politely to report this error.
no information where to.
maybe we will add an email later, for now it's just a "copy" text button (And the user can of course select and copy the text themselves in the textbox)

# hosting server for Otis

Should we give Otis the exact URL its hosted at?
We would inject it, based on an environment variable, during build.

# code_execution

should we give Otis a *hint* about Kopfrechnen?
it is alredy mentioned in Otis-facing prose.

could there be good reasons and viable ways to give otis a "calculator"?

## WolframLanguage

sounds more like a realm to me than simply a "tool", but i might be wrong.

There are free account layers on wolfram, but usually very limit. API might be expensive, remoting the webpage might actually be an option. maybe there is even a public api just for wolframalpha?

This would be what Otis really would love to have.
a wolframlange realm, that explains the basic syntax again, has all the docs links logic and can access WL somehow.

## JS

giving otix .exec() might not be a good idea. too much can go wrong by accident. maybe there is a library that we could expose to Otis, so otis could do quick math with that. no server would be needed at all, so latency could be crazy low.