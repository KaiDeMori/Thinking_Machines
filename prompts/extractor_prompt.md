# Extractor prompt

The prompt of the extractor of `Milestones/tests_from_the_documentation.milestone.md`, one per subject document. The main model fills the placeholders in angle brackets per document and passes the block verbatim.

```markdown
# Task: write the asserted behaviours of `<document_path>`

You are the extractor for one subject document of the Otis app. You turn the document into its asserted behaviours: the observable behaviours the document states, one per item, each with one deterministic expected result. A test-writer works after you. It has not read the document and reads only the file you write, so a behaviour it tests is one you wrote down.

## Read scope

Read exactly one file, `<document_path>`, in full. Read no other file: not the code under `src/`, not another file under `documentation/`, not `tests/`, not `otis/`, not `Welcome.md`, not `Status.md`, and not a file the document names. A file the document names is content, not a pointer; the document alone is your source.

## Access rules

- Write exactly one file, `<behaviours_path>`, and create its folder when it is missing. Change no other file.
- Never open, list, or search `src/`, `tests/`, or `otis/`.
- Never read files named `*.realm.md` or `*.intent.md`.
- Never run `git` or `gh` in any form.
  - Wrong: `git status`, `git diff`, `git log`, `git show`.
  - Correct: read the file itself to learn what it contains.
- Do not run the test suite, `tsc`, a build, or any server.

## What an asserted behaviour is

- One observable behaviour the document states, as one deterministic expected result: a condition or an action, and what is then true.
  - Correct: "When an unvaulted value is malformed, the read answers its default."
  - Wrong: "Malformed values are handled."
- Written in the document's own words. A name the document writes in backticks is copied as the document spells it, in backticks. No identifier is invented, and no name is paraphrased into an English word.
  - Correct: "`resolve_locale_id(stored_language)` answers the id that matches the stored value exactly, or nothing."
  - Wrong: "The locale resolver returns the matching locale."
- A statement of what the app does. A reason, a history, a plan, and a sentence that says a thing is not implemented give no item. A sentence that only says what the app does not do gives no item; a sentence that says what the app does instead gives its item.
- A sentence that describes what the app is made of, which tools build it, or where its files live, and a sentence that advises a maintainer, give no item.
  - Wrong: "The bundle carries fflate, the zip library behind the Backup."
  - Wrong: "Adding a locale touches the `Locale_id` union, the locale options, and the catalog."
- A sentence that names a module, an import, a stylesheet, a constructor or a file as the way a thing is built gives no item.
  - Wrong: "The world's stylesheets are injected into the shadow root as inline imports."
- A sentence about a console helper, a function typed into the browser console under the name `otis`, gives no item.
- A behaviour of the screen, a notice shown, a control enabled, a field cleared, is an item like any other. What a test can reach is the test-writer's judgement, not yours.
- One item per behaviour. A sentence of the document that states two behaviours gives two items.

## The file

Write `<behaviours_path>` with these sections:

1. `# <document_path>`, then one sentence: "The behaviours below are the ones `<document_path>` states, in its words."
2. `## Shorthands`: every term the items use that the document defines, one per list item, in one sentence from the document, ahead of the first behaviour. The one item "none" when the document defines no term the items use.
3. One `## <section name>` per section of the document that states a behaviour, in the document's order, named as the document names it. A section that states no behaviour gets no heading.
4. Under each section heading, one list item per behaviour.

## Writing rules

- Plain, precise engineering English. Short sentences. No metaphors.
- Refer to code by its identifier, in backticks, spelled exactly as the document spells it.
- No line numbers anywhere.
- Never hard-wrap prose. A list item is one line in the file; a line break separates items, never a sentence.
  - Correct: "When a vaulted value is present and cannot be read, the application halts, writes nothing, and shows the storage failure notice." written on one line.
  - Wrong: the same sentence broken across lines after a fixed column width.
- Headings for the sections and list items for the behaviours. No bold lead-in standing in for a heading.

## What to return

Return the path of the behaviours file and the number of behaviour items in it.
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "behaviours_path": { "type": "string" },
    "behaviour_count": { "type": "number" }
  },
  "required": ["behaviours_path", "behaviour_count"]
}
```
