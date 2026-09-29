# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.

# Multi Tab

After we have finished the "data loss protection" refactor, we should think about what happens when multiple tabs are opened.
Ideally, we would find a way that Otis ever onyl start in one tab, since "parallel usage" would exactly undermine one of the core Ideas of Otis.

# Technical terms in german

Since we are not french (hard burn 😅), we want to use globally common technical terms in the german tranlation file.
Best example: "Sicherung" -> "Backup"
Resoning:
1. These terms are common german terms by now.
2. The "german translations" are confusing to people with even the slightes background knowledge.
3. Otis itself can explain any term easily at exactly the level that the specific user needs.

I am not sure if that hold for spanish too, I suppose not, and we leave spanish completely alone (out of scope).

# Restoring archive on initial load

When using the button to restore from archive on the initial first-load screen (basically a config page), the archive is loaded but the user "stays" on that page after the reload is complet. Ideally, we could forward them somehow to the users page after they entered a key (since after an archive restore, i think the most logical action is to select the user that wants to chat now).

# Make the in-app log better

The hotkey enabled log could need a little upgrade:

## Privacy

personal data must never reach the logs!

## Feature: "strip personal data"
This will strip (as the name suggests) any **direct** personal data, meaning chat contents and notebook values. It will **not** change any structure. All it does it set the critical strings to "___redacted___".
The exact list of redacted key is to be specified.

## Date cap
A simple datetime picker that filters the log and only shows log entries **after** the selected datetime. Ideally we would set it to "the last 24h" (calculating from current local time). The user can always change it.

These are applied dynamically, the underlying log does not change due to these!

# Show the prompt on every page

The conversation page shows the person's prompt only on the first page. Every page should show the prompt its reply answers. Its own milestone.

# User deletion

I the deleted user is the active user, redirect to the Users page after successful deletion.

# Otis search tool

I had two conversations now testing the Otis internal conversation search tool and both times it said that the conversation was "cut off mid-sentence" and that not the whole answer from Otis was stored. Do we apply any kind of cap in the search tool?

[OPEN] review default caps


# Update default Opus model to 5.5

# Memory consolidation

I have procrastinated this, so far. All research papers that we read (concerning this aspect of Otis) and people we talked about this on discord (one of our many preparatory deep research study-and-discuss) had the same problem: Any kind of "memory" gets cluttered after a while.
We already found the central and unfixable problem with the "MEMORY" approach (out of scope, please trust me here).
That is why we searched for a new "paradigm", flow- and semantics-wise and came to the "Notebook".
Currently, Otis keeps track of important developments in a conversation by adding new notebook pages. This is generally fine and exactly what we expected. But we expect that a consolidation step will be necessary in the future. This could be pre-mature, but my gut-feeling tells me, that this will become a problem, sooner or later.
Again: I am **not** sure about this in any meaning of the word. I would also not wonder, if a Fable can totally "take some time off the current conversation" during a normal turn to "fix the notebook". But again: The goal is to make Otis' life as easy as possible.
This clearly point to a dedicated functionality for this.
I do **not** think that a tool or realm is the right choice. From all I can tell, these steps are always special. I don't remember which big AI corp it was, but someone recently introduced the concept of "Dreams". Maybe we should research that. It did not exist when we started this project.

## possible approach

A dedicated button (where?) that starts the process.
As usual, we play with open cards, so this would be explained in the manual (which Otis can read). This way, I have the hope that Otis will actively ask for it (the steering (minimal and to-the-point) that we will build into the notebook will support this).

## But what does it do?

Basically it will be a special pre-prompt in Otis-register that just tells it to clean it up. As usual: We would start the exact prompt on a first "bestguesstimate" and iterate from there. As we have done so many times already 😆.

# The hardest philosophical question ever

Should we make it possible for the user to change Otis' name?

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