# Feature Notes


# Make the in-app log better

The hotkey enabled log could need a little upgrade:


# The hardest philosophical question ever

Should we make it possible for the user to change Otis' name?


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


# code_execution

should we give Otis a *hint* about Kopfrechnen?
it is alredy mentioned in Otis-facing prose.

could there be good reasons and viable ways to give otis a "calculator"?

## WolframLanguage

sounds more like a realm to me than simply a "tool", but i might be wrong.

There are free account layers on wolfram, but usually very limit. API might be expensive, remoting the webpage might actually be an option. maybe there is even a public api just for wolframalpha?

This would be what Otis really would love to have.
a wolframlange realm, that explains the basic syntax again, has all the docs links logic and can access WL somehow.
