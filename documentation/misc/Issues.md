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

a checkbox "strip personal data" that is enabled by default.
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

