# Topic history — the essence of the auto-taxonomy approach

A design note, not a plan and not scheduled. It distils what made the chat history of WinGPT (`https://github.com/KaiDeMori/WinGPT`, the `Taxonomy/` folder) work, states the principles behind it, and sketches how they map onto Otis. Nothing here is built. The current behaviour is the starting point: the Home page lists every topic of the user in creation order, newest first, titled by the first line of the first prompt.

## The problem with every current chat history

- The title is generated from the first message, before the conversation has a subject.
- The list is reordered by recent activity. Every visit presents a different order, so the user cannot remember where anything is and has to read the list from the top each time.
- Retrieval is reduced to full-text search. Search fails exactly when the user no longer remembers the words they used.
- Disposable and valuable conversations are treated alike. Nothing marks the ones worth keeping.

## What WinGPT did

- Every chat started as a file with a generated name (a prefix for the pre-prompt plus a timestamp) in one dedicated folder for unsorted chats, outside the main structure.
- The user decided when a chat was worth keeping, by one deliberate gesture on the unsorted entry.
- That gesture ran a cheap, deterministic model call with three inputs: the chat, the names of the existing folders, and their contents. It returned a title, a short summary, and a folder, either an existing one or a new one to create.
- A dialog showed the proposal. The user could accept, edit, or retry.
- On acceptance, the file was renamed, moved, and the summary stored. The tree view showed the real folder structure and nothing else.

## The principles

### Positions are stable

An entry never moves once it is placed. New entries enter at one fixed end of a list, and the only ordering is creation order. People remember the approximate position of an item and even the position of the scrollbar; any reordering by activity destroys that memory and forces a full read of the list.

### Two tiers: unsorted and kept

Every topic starts unsorted. A topic leaves the unsorted tier only through the user's act, never automatically. The unsorted tier costs nothing to maintain and needs no cleanup to stay usable, because the kept tier is where retrieval happens.

### The user judges, the machine files

Only the user can decide that a topic is worth keeping, and the moment of that decision is the one moment they have the judgment. Everything after the decision, naming, summarising, and placing, is work a model does better and faster.

### Name late

The title and the summary are generated at promotion, from the whole topic. A title from the first prompt is a guess about a conversation that has not happened yet.

### The structure is emergent

There is no predefined taxonomy. Places are created by the filing step, one at a time, when no existing place fits. The set of places grows with the topics and stays specific to the user.

### The classifier sees the whole structure

The model is given every existing place with its description and its contents. This is what made the placement judgment good: the prompt was short and the context carried the knowledge.

### Propose, confirm, edit

One proposal, one dialog, three exits: accept, change, retry. A wrong proposal costs one click.

### Places are stable too

Once created, a place keeps its position among the other places. Place order is creation order, the same rule as for topics.

### The store is readable outside the app

The structure is plain data that survives the app. WinGPT had files and folders. Otis has the backup archive, which already carries every store as data.

## What does not carry over

- **The filesystem as store.** A browser client keeps its data in IndexedDB. The place becomes a field on the topic and the set of places a store of its own. The tree is data, not directories.
- **External edits.** WinGPT watched the base directory for changes made outside the app. Otis has no outside.
- **Filenames.** The title is a field with no filename constraints, so no character rules and no uniqueness requirement.

## Sketch of the mapping onto Otis

Additive changes only. None of them alters existing records.

- `Stored_topic` gains an optional `place_id` and an optional `summary`. A topic without a `place_id` is unsorted.
- A new `Stored_place` record: `place_id`, `user_id`, `name`, `description`, `created_at`. One level, no nesting. WinGPT used one level of folders and it was enough.
- The Home page shows two regions. The kept region lists the places in creation order, each with its topics in creation order. The unsorted region lists the unsorted topics in creation order. No entry in either region ever changes position except when the user promotes it.
- The promotion gesture sits on an unsorted entry. It runs one side-call in the technical register on the low-cost model, given the places with their descriptions and titles of contained topics, plus the topic's transcript in abbreviated form. It returns a title, a summary, and either an existing `place_id` or a new place with name and description.
- One confirm dialog with the three exits. On acceptance the topic is updated in place, and a new place is created if proposed.
- The backup archive carries the new store and fields without further work.

## Open questions

- **Which end new entries enter.** Newest at the top shifts every existing entry down by one on each new topic. Newest at the bottom keeps every existing position absolute but puts the newest entries furthest from the top. The choice decides whether the list is read top-down or bottom-up.
- **Whose act the filing is.** Otis already keeps a notebook, and filing a topic is a notebook act. Whether promotion is voiced as Otis remembering or presented as a technical function is a persona decision, judged by the user in a real session.
- **Deletion.** The unsorted tier accumulates. Whether an unsorted topic can be removed, and by whom, is not decided.
- **Titles of unsorted topics.** The first-prompt title stays until promotion, or a cheap late title is generated after the first reply lands for every topic. The second option improves the unsorted list at the cost of one extra call per topic.
