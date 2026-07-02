# The notebook

Each user has one notebook: a set of named pages. A page is a title plus a content string. The app owns the notebook; the model reads and writes pages only through the `notebook_*` tools.

## Pages

A page title is an exact, non-empty string and identifies the page.

The person page exists in every notebook. Its display title is "Who I'm thinking with" — persona-authored English, never translated, not interface text, and not the storage key. It is created empty when the meet-Otis conversation opens; Otis writes it for the first time at the end of that conversation. It cannot be created or deleted through the tools and is always writable. Its full content is included in every prompt. It holds Otis's notes on the person and stays short.

Every other page is a subject page. The titles of all subject pages are included in every prompt; content is read on demand with `notebook_read_page`. A subject page must be created before it can be written.

## Tools

```
string[] notebook_page_titles()
string   notebook_read_page(string page_title)
string   notebook_create_page(string page_title)
string   notebook_write_page(string page_title, string full_page_content)
string   notebook_delete_page(string page_title)
```

- `notebook_page_titles` returns the titles of all pages.
- `notebook_read_page` returns a page's content. Error: the page does not exist.
- `notebook_create_page` creates an empty page. Errors: the title already exists; the title is the person page's.
- `notebook_write_page` replaces the entire content of an existing page. Error: the page does not exist (the person page always exists).
- `notebook_delete_page` deletes a page. Errors: the page does not exist; the page is the person page.

Every result is one line of plain language plus the `is_error` flag. Every logical error case returns an instructive message that states what to do instead.

## Storage

One record per user in the `notebooks` IndexedDB object store: `user_id` plus a map of page title → content (`src/storage/notebook_store.ts`). The notebook is included in the backup/restore zip. It is not rendered anywhere in the UI; its content only ever enters prompts and tool results. A user data page that displays it is intended but not built.

## Behavioural rules

What earns a page, keeping pages short, and integrating instead of appending on writes live in the prompt prose (`otis/notebook_stance.md`), not in the tools. The same prose keeps app settings — above all the interface language — out of the notebook.
