# Message decisions — overview

- System message
  - Placement: immediately after the user's message, at the end of the turn's messages
  - Language hint — `<language_hint>`
- User message
  - The person's prompt — untagged
  - Tool results
- Assistant message
  - Person information — `<my_notes_on_this_person>`
  - Notebook page titles — `<my_notebook_pages>`
  - Otis's own output — text, thinking, tool_use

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
