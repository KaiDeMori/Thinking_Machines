# The notebook

Each user has one notebook: a set of named pages. A page is a title plus content. The app owns the notebook; the model reads and writes pages only through the `notebook_*` tools. Every page is a **subject page** — the notebook has no special or reserved pages.

Otis's read of the *person* is **not** a notebook page. It is a separate thing with its own store and its own single tool — see [Person information](person-information) below.

# Pages

A page title is an exact, non-empty string and identifies the page. Dynamic subject pages are created and deleted by the model; they hold specific information about a subject that comes up in one or multiple topic conversations. The titles of all pages are included in every prompt; content is read on demand with `notebook_read_page`.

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
- `notebook_create_page` creates an empty page. Error: the title already exists.
- `notebook_write_page` replaces the entire content of an existing page. Error: the page does not exist.
- `notebook_delete_page` deletes a page. Error: the page does not exist.

Every result is one line of plain language plus the `is_error` flag. Every logical error case returns a precise error message.

## Storage

One record per user in the `notebooks` IndexedDB object store: `user_id` plus a map of page title → content (`src/storage/notebook_store.ts`).

# Person information

Otis's persistent read of the person — its honest, lightly-held model of who it is thinking with — is a single markdown string per user, kept **outside** the notebook. Its display heading is "Who I'm thinking with". It is created empty when the meet-Otis conversation opens, and Otis writes it for the first time at the end of that conversation. Its full content is included in every prompt (in `user_context`, under that heading), so Otis never reads it back through a tool — it is always in front of it.

Because it is a permanent, always-present singleton whose content is already in every prompt, the only operation it needs is a write. Read, list, create, and delete all collapse to nothing: there is never anything to look up, enumerate, start, or remove. So a single tool covers it:

```
string person_information_write(string full_content)
```

- `person_information_write` replaces the whole content with `full_content`. It always succeeds — the record is born at onboarding and never removed — so a missing `full_content` is the only error.

## Storage

One record per user in the `person_information` IndexedDB object store: `user_id` plus the `content` string (`src/storage/person_information_store.ts`). It is unrelated to the `notebooks` store.

# Behavioural rules

What earns a page, keeping pages and the person read short, and integrating instead of appending on writes live in the prompt prose (`otis/notebook_stance.md`), not in the tools.
