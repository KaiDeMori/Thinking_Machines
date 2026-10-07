# Notebook and person information

The notebook and the person information are what Otis keeps about the person across conversations; both travel in the recall message. The discipline for what Otis keeps is the `notebook_stance` layer, `otis/notebook_stance.md`.

## The notebook

Source folders: `src/otis/`, `src/storage/`.

There is one notebook: a set of named pages. Every page is a title with markdown content. It is one record in the `notebooks` store of `otis_dio_personal_data`: a map of page title to content. The page titles travel in the recall message every turn, and Otis reads a page's content through a tool.

The notebook tools, each `strict`:

- `notebook_page_titles()` — lists all page titles.
- `notebook_read_page(page_title)` — returns a page's content. Error: the page does not exist.
- `notebook_create_page(page_title)` — creates an empty page. Error: the title already exists.
- `notebook_write_page(page_title, full_page_content)` — replaces the whole content of a page. Error: the page does not exist.
- `notebook_delete_page(page_title)` — deletes a page. Error: the page does not exist.

Every result is text with the `is_error` flag, and every error names its cause: a blank `page_title`, a page that does not exist, or a title already in use. The tools write through the turn's `Otis_tool_storage`.

## Person information

Source folders: `src/otis/`, `src/storage/`.

The person information is one markdown text, Otis's description of the person. It is one record in the `person_information` store of `otis_dio_personal_data`.

Its whole content travels in the recall message, so its one tool is a write:

- `person_information_write(full_content)` — replaces the whole content. A missing `full_content` is its one error.

The write goes through the same `Otis_tool_storage` as the notebook tools. The recall message is built once at the start of a turn, so a write staged during the turn reaches Otis from the next turn on.

It is created empty when the meeting opens, and Otis writes it through this tool, in the meeting and in every conversation after it.
