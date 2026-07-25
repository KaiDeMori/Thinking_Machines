# Message decisions — overview

- System message
  - Placement: As specified by the API
  - Language hint — `<language_hint>`
  - Carries no person or notebook state; byte-stable for the life of a conversation
- User message
  - The topic opening — `<topic_label>`; the conversation's first message, rendered once when the topic is created, static thereafter. No label exists yet, so the body is a placeholder.
  - The person's prompt — untagged
  - Tool results
- Assistant message
  - The standing note — person information and notebook page titles, see below
  - Otis's own output — text, thinking, tool_use

## The standing note

One assistant message carrying the current state of both mutable sources:

- Person information — `<my_notes_on_this_person>`
- Notebook page titles — `<my_notebook_pages>`

Rendered from the person-information and notebook stores when the request is composed; never persisted in the transcript. There is only ever one standing note and it is always current: when a source changes, the whole message is swapped. It is rendered once per turn and frozen while the turn's tool loop runs. An empty source still renders — the placeholder wording is an authoring concern, not a structural one.

Its slot is directly after the topic opening — or, once a compaction exists, directly after the newest compaction block.

The transcript stores the edits (Otis's tool calls and their results, verbatim); the standing note shows the state.

## Tag format
- Flat, non-cascading, lowercase snake_case
- Blank lines inside, around the content
- Markdown inside stays exactly as authored, headings included


## Example block

```

<my_notes_on_this_person>

# Who I'm thinking with

Lorem Ipsum dolor sit amet…

</my_notes_on_this_person>

```
