# Calm tools

`calm_md` reads and changes a text by chapters; `calm_grep` searches one text or many.
Zoom out first: `toc`, then `read`; `count`, then `where`, then `what`.

## Texts

```text
manual                 the app manual
person                 information about the person; writable
notebook/<page title>  a notebook page; writable
conversation/<id>      a previous conversation
<URL>                  a web page; online mode only
```

- The rest is read only.
- Only previous conversations can be read; the overview lists their ids.
- A conversation reads as:

  ```text
  # <title>

  Date: <date>
  Category: <shelf>
  Summary: <summary, when it has one>

  ## Turn 1
  Person: <prompt>
  Otis: <reply>
  ```

- `calm_md` cannot create a notebook page.
- A web page is fetched once per turn.

## The line

- Words are separated by spaces.
- A word with a space goes in double quotes: `"notebook/Travel plans"`. Inside, `\"` is a quote; other backslashes stay.
- `""` is an empty word.
- After the first line break comes the body, for `write` only.

## Chapters

- A chapter runs from its heading to the next heading of the same or a higher level, subchapters included.
- `<chapter>` is an `@number` from the toc, or a title path: own title last, before it as many ancestors as it takes, in order: `read manual Settings Display`.
- A title is the heading's plain text, without its `#` marks, case-sensitive. An ambiguous path is refused with the candidates.
- Text before the first heading is `(before the first heading)`; a text without headings is `(no headings)`.
- `write` and `replace` may shift the numbers.

## calm_md

```text
toc <text> [<chapter>]
read <text> <chapter>
find <text> <word> [<chapter>]
write <text> <chapter>
<body>
replace <text> <chapter> <old_text> <new_text>
```

- `toc` lists `@number`, heading and word count, subchapters included; up to 100, then zoom in.
- `read` returns the chapter's lines, heading and subchapters included, without a limit; check the word count first.
- `find` matches word starts in any case: `fox` finds `Foxes`, not `outfox`. Each hit shows its chapter and up to five words on either side; over 10 hits, only the count.
- `write` replaces the whole chapter, subchapters included. The body starts with a heading line.
- `replace` works within one line. `<old_text>` occurs exactly once in the chapter, matched exactly. `""` deletes; the whole line, when `<old_text>` is the line. The heading line stays a heading.

## calm_grep

```text
count <pattern> <scope>  → 12 lines in 3 texts
where <pattern> <scope>  → notebook/Ideas:4,9,31
what <pattern> <text>    → 9: ...the line around the match...
```

- The pattern is a JavaScript regular expression with the flags `iu`.
- A scope is a text, `conversations` for all previous ones, or `notebook` for all pages.
- No match answers `nowhere`. Counts are lines, not matches.
- `where` lists up to 20 texts with up to 10 line numbers each; its names are text addresses.
- `what` takes one text and shows up to 10 lines, 60 characters on either side of each match.
- Only the first three words count; a pattern with a space goes in quotes.
