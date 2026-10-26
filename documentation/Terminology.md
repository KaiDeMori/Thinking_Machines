# Terminology

The terms of the project, one word for one thing. A new term is given only to a new thing, and it is built from words the files already use. Each entry fixes one term: the term, its identifier where the code carries one, and its definition. Code, documentation, notes, and prompts use a term defined here with exactly this meaning. Common abbreviations like BYOK, DB, JS need no definition.

## Otis 1

The first Otis, marked by the git tag `otis_1`.

## Otis 2

The code in this repository, hosted at `https://peopleoftheprompt.org/Otis_Dio/`. Technical files name it "Otis 2".

## Deletion

A deliberate removal of text, code, or data.

## Default

The value an unvaulted value starts with on a fresh install.

## Preference

A preference is a value that the person picks.
Example: the selected language.
Every preference has a default.

## Expert

A preference, off by default, `otis_dio_expert`. While it is on, the root element carries `data-expert` and the elements of the class `expert` are shown: the controls and readings a person who pays for their own key wants in view. It is applied on every navigation, like the theme, by `apply_expert` in `src/ui/expert.ts`. The thinking visuals' expert controls, toggled per world with `E`, are the same word for the same idea inside a world.

## Cache clock

An expert element in the prompt box and in the library: how much of the cache TTL is left since the conversation's last send. The last send is the running turn's moment, else the newest stored turn's `created_at`, read by `read_last_send` in `src/otis/last_send.ts`; the length is the TTL that send was made with, stored on the turn as `cache_TTL`; a turn from before the field existed counts with the stored TTL, and a turn sent without caching warms nothing. It shows minutes, never seconds, moves every ten seconds, and is shown only while there is something to count. It is the app's own estimate: the cache's clock runs on Anthropic's side. Its face is replaceable (`Cache_clock_face` in `src/ui/cache_clock.ts`): anything that draws a fraction run out and a number of minutes. Three faces ship, in `src/ui/cache_clock_faces.ts`, an hourglass, a ring and the minutes as text, and the preference `otis_dio_cache_clock_face`, hourglass by default, chooses between them on the Appearance page.

## Cache keep-warm

A conversation's last request re-sent with `max_tokens: 0` (`send_cache_keep_warm`), so the server reads the cached prefix, restarts its timer and generates nothing; recorded under the usage purpose `cache_keep_warm`, so it is counted as the money it is. The keep-warm (`src/otis/cache_keep_warm.ts`), installed at boot and ticking while the tab is open, sends one shortly before the cache would run out for every conversation switched on, per conversation, off by default and off again after a reload, for at most an hour of keeping warm on the 5m TTL and six hours on the 1h TTL, counted from the switch-on or the last real send; then the conversation is switched off. The keep-warm switch in the prompt box switches a conversation on and off, and the keep-warm sign, "⚠️", in the prompt box and in the library, shows while a conversation is kept warm.

## Fallback

The event of reading a malformed unvaulted value, resolved to its default. It is the unvaulted counterpart of a vault halt (which is what happens when a vaulted value is present and cannot be read).

## Personal data

The values of the persisted state, `Persisted_state` in `src/backup/backup_archive.ts`: every localStorage entry the Backup takes and every record in any object store of the personal data database, `otis_dio_personal_data`. Which of them are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`, the one place that lists them.

## Technical configuration entry

A localStorage entry under the storage prefix that belongs to the install, not to the person: the API key, the API key removal flag, the logging flag and the per-install language, `otis_dio_first_startup_language`. The list is `technical_config_storage_keys` in `src/storage/technical_config_storage.ts`. None of them is personal data: the Backup never takes one, a restore never touches one, and `is_any_personal_data_stored` skips them.

## Vault halt

Valuable personal data must be protected, and a stored value that holds it is "vaulted".
Which stored values are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`.
When a vaulted value is present and cannot be read, the application halts, writes nothing, and shows the storage failure notice.

## Conversation

One exchange between the person and Otis, started from an intent button: the record, the store, the page.

## Conversation settings

The values a conversation runs with, `Conversation_settings`, a required field of the stored conversation, `settings`: today the model id, `model`. They are chosen while the conversation has no turns, through the model control in the prompt box, and fixed from the first turn on; the conversation session is their one writer. The stored model id is resolved where it is read (`resolve_stored_otis_model`): a selectable id as it is, any other string as the default's model, so a retired model never halts the conversation that used it. The conversation turn and every request made inside it, the fetch request of the custom `web_fetch`, the `web_page` kind of flow streaming and the ruse_generator's steps, run on the conversation's model.

## Default conversation settings

What a new conversation starts with, per install: the model and the reasoning effort, `Default_conversation_settings`, read by `read_default_conversation_settings` in `src/storage/technical_config_storage.ts`. The first default is the constants `otis_model` and `otis_reasoning_effort`; the Model section of the technical configuration, an expert element, changes the stored default from there, one key at a time. A new conversation copies the default's model into its own settings. Meet-Otis and the connection test run on the default, since they have no conversation. The reasoning effort is the default's for every call; it is not yet a conversation's own.

## Intent

One of the buttons on the conversation start page, `intent_id`. It sets the initial direction of a conversation; the topic drifts freely.

## Taxonomy

The structure of the conversations: the conversation categories and the taxonomy fields of the conversations. The library shows it, and shelving grows it. A word of the files; the person's words are the library, the shelf and shelving (The person's words).

## Conversation category

The one-level container a conversation is taxonomized into. In the person's words, a shelf.

## Unsorted conversation

A conversation without a category. The exception carries the word; a conversation with a category is a conversation. In the person's words, a conversation with no shelf yet.

## Taxonomize

To put a conversation into the taxonomy, giving it its title, summary, and category in one act. In the person's words, to shelve. The identifiers `sort_conversation`, `sorted_at`, `conversation_history_sort` and `sort_proposal` carry the older word.

## The person's words

Four words the interface uses for what the files call by other names, decided with S on 2026-10-25. A conversation stays a conversation; the picture goes exactly as far as it helps.

- **Library** — Home's list of every conversation the person has had: the room with the shelves. The files say "Home" for the page and "the list" for the list.
- **Shelf** — a conversation category. A shelved conversation stands on a shelf under the shelf's name; a conversation without a category has no shelf yet. The files say "category" and "unsorted".
- **Shelve** — to give a conversation its title, its summary and its shelf in one act, through the button on the Conversation page. The files say "taxonomize", and the identifiers carry the older word "sort".
- **Page** — one turn of a conversation as the Conversation page shows it: a prompt and its reply, one at a time, with the page selector paging through them. The files say "turn", a word that misleads a person here.
- **Pagemark** — the person's bookmark on a page: a glyph, one of the pagemark glyphs, a colour, one of the pagemark colours, and an optional label of one line, on one page of one conversation. The person's alone; Otis sees nothing of it. The dialog that sets one and the page selector that shows one are in the controls gallery; the store, the shortcut and the list page are not built.

## Sort

To order a list, such as the library by date or by name. The library is in creation order, and nothing sorts it.

## Title

The taxonomy field that describes what a conversation is about. Written by taxonomizing; an unsorted conversation has none.

## Shelf

In the person's words, a conversation category (The person's words). The list of previous conversations on Home, which the files once called the shelf, is the library to the person and the list to the files; it has two regions, the categories region and the unsorted region.

## Visual shelf

The row of thinking visuals on the waiting screen of the Conversation page.

## World

A thinking visual with its own engine and its own settings type. The cloud worlds own panels and panel hotkeys; `blank_screen` is a world with a null engine.

## Settings

The flat object of values a thing runs with, its own type per thing: a world's engine values, look and motion, no identity, no pace (`Meadow_settings`, `Cloud_settings`); a conversation's model (`Conversation_settings`, Conversation settings).

## Style

A world's settings under a name. A shipped style is one of a world's presets; a custom style is one the person saved, with its emblem.

## Shelf hotkey

The one key that presses a visual shelf button: fixed for a shipped style, chosen in the custom style dialog for a custom style. Distinct from the panel hotkeys `M`, `C` and `E`, which act inside a running world.

## Panel

One surface of controls a cloud world shows over its scene: the Meadow panel, the Clouds panel, and the actions panel.

## Pace

The ramp-up, ramp-down and growth timing of a world. Module constants, never settings.

## Meeting

The meet-Otis conversation, in its own store.

## Origin

Always written with a qualifying word, such as "HTTP origin", because the word alone has no clear meaning. The git remote `origin`, written as an identifier, counts as qualified.

## Name

Always written with a qualifying word: tool name, function name, file name, kind name, or the `name` key when the JSON key itself is meant. The word alone has no clear meaning. A model has a model id, not a name.

## Referenced file

A file mentioned in a document other than by a link, for example `documentation/INDEX.md`. A link is a markdown link or an HTTP URL. The word "reference" is always written with a specifier that states which kind of reference is meant.

## Release

A build put on the server by hand, with its own version, the Otis version: the string `otis_client_version_VQXZKJ` in `src/otis_version/otis_client_version.ts`, such as "2.1", shown on the technical configuration page and written by the build into `otis_server_version.json` beside the app. A version is released when it is put on the server, and each version number is higher than the one before. The Otis version is not the database version, `database_version`, a whole number that rises only when a stored shape changes. The commit it comes from receives the annotated tag `otis_<version>` (`CLAUDE.md`, Releases), and the release of Otis 2 is recorded in `Status.md`, Release of Otis 2.

## Update

The arrival of a new release in a browser that runs an older one: it comes with the next load of the page, since `index.html` is served with `Cache-Control: no-cache` and the built scripts and styles carry hashed file names. When the release raises the database version, the update notice asks once, the Backup is made, and the upgrade handler moves the stored data. "Upgrade" names only that handler, after the IndexedDB API's name for the step.

## Storage prefix, `otis_dio_`

The prefix of every IndexedDB database name and every localStorage key of Otis 2.

## Message timestamp

The text block ahead of the person's text in a message from the person, `<message_timestamp>2026-10-15T00:19+02:00 Thursday</message_timestamp>`: the browser's local time when the message was sent, to the minute, with the UTC offset, followed by the local weekday in English. Otis reads it; the person does not see it.

## Context window mark

The text block ahead of the message timestamp on two turns of a long conversation, `<context_window>noon</context_window>` and `<context_window>dusk</context_window>`: noon when the request size of the previous turn first reached half of the model's context window, dusk when it first reached eighty percent. The request size is the one the server reported, stored on the turn as `request_tokens`. Otis reads it; the person does not see it, and nothing is ever cut or summarised.

## Flow streaming

Letting a long text into the context window whole, without thinking about it: the reader reads the text and then the koan, three lines, `no question`, `no task`, `.`, and answers the koan with the mantra, one token. For Otis, the two tool calls `flow_stream` and `flow_mantra` in one conversation turn, Otis's own choice to make, over one of four kinds of text: the manual, a notebook page, a previous conversation, or a web page, with the kind names `manual`, `notebook_page`, `conversation` and `web_page`; Otis's mantra is the candle, 🕯. The thinking about the text comes afterwards, when it is wanted.

## Native tool seam

The function through which a page fetched by the native `web_fetch` reaches Otis, `interpret_web_fetch_tool_result`: a `web_fetch_tool_result` block in, the result of the custom `web_fetch` out.

## Fetch tool

The custom tool with the tool name `web_fetch`, through which Otis reads one web page by its URL; the documents call it the custom `web_fetch`, beside the native `web_fetch` whose place it takes in the conversation turn. Its dispatch makes the fetch request, one `call_model` request of the app's own with the native `web_fetch` as its one tool, for a URL that stands verbatim in the conversation so far, and the page reaches Otis through the native tool seam. The `web_page` kind of flow streaming fetches through the same fetch request.
