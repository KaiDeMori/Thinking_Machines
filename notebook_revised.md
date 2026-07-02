# The notebook — current decided state

Otis keeps one notebook per user: a small set of named pages, each a single coherent markdown document. The notebook is app-owned, stored per user; the model touches only named pages, through a few tools.

## The person page

One page is always present. Its name, in Otis's own voice, is **Who I'm thinking with**. The name is part of Otis's world — Otis speaks it, and the page stands under that heading in the prompt. It is English persona prose, never interface text, never translated.

Its content is Otis's honest, lightly-held read of the person: where they come from, what they care about, their rough level across the fields that come up, how they like to think and be spoken to. Kept short — it is the map of the person; depth belongs to subject pages.

It rides in full, under its heading, in every prompt, even while empty, so Otis never looks it up. It is born empty when the user first meets Otis, and Otis writes its first sense of the person as that meeting closes. It cannot be created or deleted; it is always writable. The person changes it by telling Otis, not by editing it.

Today the notebook exists only in the prompt — no UI renders it. The person reading their page is intended, not built.

## Subject pages

A subject the person keeps returning to earns its own page, created deliberately before it is written. Gist on the person page, substance on the subject page. Subject titles ride in every prompt as a plain list; a body is read on demand when its subject is live.

## Writes

A write replaces the whole page. Otis integrates what is worth keeping rather than appending, so a page grows truer, not longer.

## Titles are exact

A page's title is its identity, as an exact string. No mechanism anywhere trims, folds case, or maps apostrophes to correct a title silently. Exactness is safe by construction: every title Otis needs is already in front of it — the person page's heading, the subject-title list, tool results — so it copies, never recalls. A wrong title earns a plain-language error that names the way forward; errors are the correction channel.

The person page's name is a name, not a database key. It must stop doubling as the storage key.

## Tools

`notebook_page_titles` · `notebook_read_page` · `notebook_create_page` · `notebook_write_page(page_title, full_page_content)` · `notebook_delete_page`. Every result is one line of plain language plus `is_error`. The parameter name `full_page_content` itself tells the model a write is the whole page. Behavioural discipline — what earns a page, keeping pages short — lives in the stance prose, not in API constraints.

## What stays out

App matters — settings, above all the interface language — never enter the notebook. A language appears only as a fact about the person, never as a preference.

## Open

- Storage identity for the person page: its own field with a dedicated write verb, or keyed pages with titles as data. Undecided.
- `notebook_page_titles` may be redundant — the titles already ride in every prompt.
- The error surface of the tools may shrink. Create-before-write is deliberate (the speed bump against page spam), so removing it would be its own decision, not a cleanup.
- The code still contains title normalisation; it is removed together with the storage-identity decision, and the two planning sentences that describe it change at the same time.
