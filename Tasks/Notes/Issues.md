# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.


## Multi Tab

After we have finished the "data loss protection" refactor, we should think about what happens when multiple tabs are opened.
Ideally, we would find a way that Otis ever onyl start in one tab, since "parallel usage" would exactly undermine one of the core Ideas of Otis.


## Restoring archive on initial load

When using the button to restore from archive on the initial first-load screen (basically a config page), the archive is loaded but the user "stays" on that page after the reload is complet. Ideally, we could forward them somehow to the users page after they entered a key (since after an archive restore, i think the most logical action is to select the user that wants to chat now).


## Privacy

personal data must never reach the logs!


### Feature: "strip personal data"
This will strip (as the name suggests) any **direct** personal data, meaning chat contents and notebook values. It will **not** change any structure. All it does it set the critical strings to "___redacted___".
The exact list of redacted key is to be specified.


## Date cap
A simple datetime picker that filters the log and only shows log entries **after** the selected datetime. Ideally we would set it to "the last 24h" (calculating from current local time). The user can always change it.

These are applied dynamically, the underlying log does not change due to these!

## page routing flow

we have to rethink the page routing again, when most features are settel.

#### User deletion

I the deleted user is the active user, redirect to the Users page after successful deletion.


# Otis search tool (done?)

I had two conversations now testing the Otis internal conversation search tool and both times it said that the conversation was "cut off mid-sentence" and that not the whole answer from Otis was stored. Do we apply any kind of cap in the search tool?

[OPEN] review default caps
## Delete the document intake

Decided on 2026-10-11, for a milestone of its own after the tests milestone.

- The document intake goes: Attach PDF, the file list above the actions row, the reading at Send, and `Prompt_document` on its way into the turn. The reason is the shape, not the button: a document rides every later turn of its conversation from the turn it was sent with, so each turn pays for the whole file again, until the request is too large (`413 request_too_large`). A document belongs beside a conversation and is fetched when needed; that is Pina's work, outside Otis.
- Before the release that removes the intake, the person who used it deletes the conversations that carry documents, on Home with the row's delete control, so no stored transcript outside the dev environment holds a `document` block.
- The stored shape still owes an answer, because a Backup made before that deletion can carry such a transcript: the restore says what it does with a `document` block, strip or refuse, and never halts on it.
- `documentation/experience/application_flow.md`, The prompt box, `documentation/Terminology.md`, Document, and `documentation/Otis_Manual.md` describe the intake. They change with the milestone, and the tests follow the documents.
