# String templating

Authored markdown is filled with runtime values through `{{name}}` placeholders: one flat string per placeholder, and nothing composed in the template.

## The placeholder

A placeholder is `{{name}}`, a name of word characters with no spaces around it, and the double-brace form is reserved for it, so a template is read without guessing.
Filling is one pass: a value is not scanned again, so a `{{...}}` inside a value is carried through, and a placeholder without a value stays as it is.
A values object may carry more than a template uses, so one object serves several templates.

## Composition in TypeScript

Loops, conditions and joining happen in TypeScript, which fills the leaf templates and assembles the message from the parts; a template holds verbatim prose and single-value slots, so the prose stays readable as prose.

## Templates and their keys

Templates are the chapters of a markdown file, each opened by a `## name` heading; the sections in use are those of the ruse generator's activity and of the system notices.
A template with slots has one flat values type whose keys are declared once as a list, so a call site supplies a string for each key or fails the type check.
When a module loads, each section of its file is checked against its key list, and a placeholder that is not a key throws, naming the file, the section and the placeholder, so a misspelt placeholder stops the app at its first start instead of reaching a person's screen.

## The on-screen marker

`<on_screen>…</on_screen>` tells Otis that a fragment is shown in the visible chat; what it means to Otis is the chat legend's, this page says how it is made.
The marker is produced by one helper and never parsed back: the app wraps the span it shows and reads no tags out of text.
A marker that the content itself contains, which may be model-generated text, is escaped into a code-quoted, entity-escaped form, legible as the marker and no longer a tag, so the real tags in a span are the one pair the helper adds.
