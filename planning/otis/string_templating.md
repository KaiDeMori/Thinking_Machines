# String templating

How authored markdown is filled with runtime values. This is the way forward for every string template in the project.

## Format

A placeholder is `{{name}}`, where `name` is `[A-Za-z0-9_]+` with no surrounding spaces. This double-brace form is the only placeholder syntax, and it never appears as authored content.

## Flat and total replacement

Filling a template means: one template plus one flat values object yields one string. Every property of the values object is exactly one string. One placeholder resolves to exactly one string. No property is ever a list, and no placeholder ever expands to a composed block. The replacement step itself never composes — it substitutes flat values and nothing more.

## Composition lives in TS

All composition — loops, conditional inclusion, joining, concatenation — happens in TS. TS produces the flat strings, fills the leaf templates, and assembles the final message from those parts. A template never embeds another template.

## Templates

Templates are authored in dedicated markdown files, never in TS. A file holds one or more named templates; each `## name` heading opens one. A template is verbatim prose plus single-value `{{leaf}}` slots. A template with no slots needs no values object and is emitted as-is.

## Values objects

Each template that has slots gets one flat values object type, named `<Template>_values`. Its keys are declared once as an `as const` list, and the type is derived from that list:

```ts
const foo_keys = ["bar", "baz"] as const;
export type Foo_values = Record<(typeof foo_keys)[number], string>;
```

A values object may carry more properties than a given template uses, so one object can serve several templates.

## Build-time check

For each template, every `{{placeholder}}` in its text must have a matching key in that template's values-object key list. The check is one-directional: placeholders must be a subset of the keys. Extra keys are allowed and are not an error. A placeholder with no matching key fails the build.

## Runtime

Filling is a single pass: a value that has been substituted is never re-scanned, so a `{{...}}` sequence occurring inside a substituted value is left exactly as it is. A placeholder with no matching key is left untouched and never throws.

## Reserved markers

Two marker forms are reserved and never appear as authored content:

- `{{name}}` — the placeholder form above; it exists only to be filled.
- `<shown_in_chat>…</shown_in_chat>` — the visibility marker that tells Otis a fragment is displayed in the visible chat. It is produced exclusively by its wrap helper (`wrap_shown_in_chat`), never hand-written in a template, a rendering, or authored prose; the helper sanitizes the literal closing sequence out of wrapped content, so the reservation holds even for model-generated text.
