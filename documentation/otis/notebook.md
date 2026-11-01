# Notebook and person information

What Otis keeps about the person across conversations, and how it reaches it: the decisions that span several files.
The discipline for what Otis keeps is the `notebook_stance` layer of the prompt, in Otis's own words.

## The notebook

One notebook of named pages; a page is a title with markdown content, one record of the `notebooks` store.
Otis works on it through five strict tools: the titles, one page's content, a new empty page, a page's whole content replaced, a page deleted.
A tool answers with text and the error flag, and an error names its cause, a blank title, a page that does not exist or a title in use, so Otis can correct the call.
A page is read whole through its tool, or by chapter through the calm tools as `notebook/<page title>`, so a long page need not enter the window whole.

## Person information

One markdown text, Otis's description of the person, one record of the `person_information` store.
Otis reads it through the calm tools as the text `person`, so its one tool of its own is the write that replaces the whole content.
It is created empty when the meeting opens, and Otis writes it in the meeting and in each conversation after it, through the same write.

## Writes within a turn

The tools write through the turn's write set: a write is staged, a read later in the same turn sees it, and the staged writes commit with the turn when it ends in a reply, so a failed turn leaves nothing behind.
