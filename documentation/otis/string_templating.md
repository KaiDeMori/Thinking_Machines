# String templating

Authored markdown is filled with runtime values through `{{name}}` placeholders; the filling substitutes one flat string per placeholder and composes nothing.

Source folder: `src/otis/`.

## Format

A placeholder is `{{name}}`, where `name` is one or more word characters, `[A-Za-z0-9_]`, with no surrounding spaces. The double-brace form is reserved for placeholders: a `{{name}}` in a template is a placeholder and nothing else.

## Filling

`fill_template` takes one template and one flat values object and returns one string. A property of the values object is one string, and a placeholder resolves to the string under its name. Filling is a single pass: substituted text is not scanned again, so a `{{...}}` inside a value is carried through as it is. A placeholder whose name is not in the values object stays in the text as it is. A values object may carry more properties than a template uses, so one object can serve several templates.

## Composition in TypeScript

Composition, loops, conditions, joining and concatenation, happens in TypeScript: it produces the flat strings, fills the leaf templates, and assembles the message from the parts. A template holds verbatim prose and single-value slots.

## Templates

Templates are authored in markdown files. A file holds named sections, each opened by a `## name` heading, and the text below a heading, trimmed, is the section's template. `parse_activity_sections` reads a file into its sections, and an accessor such as `ruse_generator_text` throws when a section is missing. A template with no slots needs no values object and is emitted as it is. The templates in use are the sections of `otis/activities/ruse_generator.activity.md` and of `otis/system_notices.md`.

## Values objects

A template with slots has one flat values object type, named `<Template>_values`. Its keys are declared once as an `as const` list, and the type is derived from that list, so a call site that fills the template supplies a string for each key or fails the type check:

```ts
const foo_keys = ["bar", "baz"] as const;
export type Foo_values = Record<(typeof foo_keys)[number], string>;
```

## The key check

The modules declare the key lists of their templated sections, `templated_section_keys` for the activity and `templated_notice_keys` for the system notices, and `assert_template_keys` checks every section of the file against them when the module loads: a placeholder that is not one of its section's keys throws, naming the file, the section and the placeholder, and a section without keys takes no placeholder. A misspelt placeholder stops the app at its first start instead of staying in the filled text.

## The reserved marker

Two forms are reserved in authored text: `{{name}}`, the placeholder above, and `<shown_in_chat>…</shown_in_chat>`, the marker that tells Otis a fragment is displayed in the visible chat. Its meaning for Otis is the chat legend's; this chapter is about how it is produced.

The marker is produced by `wrap_shown_in_chat` alone and is not parsed back: the app wraps the span it shows and reads no tags out of text. The helper puts the markers on their own lines around the content and escapes a marker the content already contains, since the content may be model-generated text: a literal `<shown_in_chat>` becomes the code-quoted, entity-escaped `` `&lt;shown_in_chat&gt;` ``, legible as the marker and no longer a tag, and the code-quoted form is escaped first so backticks do not double. The real tags in a span are the one opening and the one closing tag the helper adds.
