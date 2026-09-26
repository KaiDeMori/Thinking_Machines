# Notebook and person information

Two separate stores that Otis maintains through narrow tools. The behavioural discipline — what earns a page, keeping things short, integrating instead of appending — lives in the prompt prose (`otis/notebook_stance.md`), not in the tools.

## The notebook

There is one notebook: a set of named subject pages. A page is a title plus markdown content. Every page is a subject page; there are no reserved or special pages. Storage is the one record of the `notebooks` IndexedDB store (`src/storage/notebook_store.ts`): `notebook_id`, whose one value is `"notebook"`, plus a map of page title → content. Page titles ride in the recall message every turn (`otis/prompt_composition.md`); bodies are read on demand.

Five tools (`src/otis/notebook_tools.ts`), each `strict`:

- `notebook_page_titles()` — list all page titles.
- `notebook_read_page(page_title)` — return a page's content. Error: the page does not exist.
- `notebook_create_page(page_title)` — create an empty page. Error: the title already exists.
- `notebook_write_page(page_title, full_page_content)` — replace a page's entire content (never an append). Error: the page does not exist.
- `notebook_delete_page(page_title)` — delete a page. Error: the page does not exist.

Every result is one line of plain language plus the `is_error` flag, and every error case returns a precise message. The tool logic is split: a pure `evaluate_notebook_tool` returns the result plus an effect (`write` / `delete` / `none`), and the dispatch reads the pages and applies the effect through the `Otis_tool_storage` its bundle was given (`src/otis/otis_tool_storage.ts`). That is the turn's `Turn_write_set`, in a conversation turn and in a meeting turn alike: the effect is staged, a later read in the same turn sees it, and it commits with the turn only when the turn ends in a reply. Dispatch is sequential across a tool round, so two writes to the notebook in one round cannot race.

## Person information

Otis's persistent read of the person — its honest, lightly-held model of who it is thinking with — is a single markdown string, kept outside the notebook, under the display heading `Who I'm thinking with`. Storage is the one record of the `person_information` store (`src/storage/person_information_store.ts`): `person_information_id`, whose one value is `"person_information"`, plus `content`.

Its full content rides in the recall message on every prompt, so Otis never reads it back through a tool. Because it is a permanent, always-present singleton, the only operation it needs is a write:

- `person_information_write(full_content)` — replace the whole content (never an append). It always succeeds once the record exists; a missing `full_content` is the only error.

The write goes through the same `Otis_tool_storage` as the notebook tools: staged in the turn, a conversation turn or a meeting turn, and committed with it. The recall message is built once at the start of a turn, so a write staged during the turn reaches Otis from the next turn on.

It is created empty when the meet-Otis conversation opens and first written by Otis at the close of that conversation, through this same tool — there is no separate seed call. It starts empty and grows across all sessions. It holds the *map* of what the person knows; the *depth* of any one subject accretes on its own notebook page. Every line in it came from the person, said to Otis; the username never enters it or any prompt.
