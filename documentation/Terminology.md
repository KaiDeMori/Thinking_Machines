# Terminology

The terms of the project, one word for one thing. A new term is given only to a new thing, and it is built from words the files already use. Each entry fixes one term: the term, its identifier where the code carries one, and its definition. Code, documentation, notes, and prompts use a term defined here with exactly this meaning. Common abbreviations like BYOK, DB, JS need no definition.

## Otis 1

The first Otis, marked by the git tag `otis_1`.

## Otis 2

The code in this repository, hosted at `https://peopleoftheprompt.org/Otis_Dio/`. Technical files name it "Otis 2".

## Deletion

A deliberate removal of text, code, or data.

## Default value

The value an unvaulted value starts with on a fresh install.

## Preference

A value that the person picks, such as the selected language. Every preference has a default value.

## Expert mode

A preference, `otis_dio_expert`, off by default. While it is on, the elements of the class `expert` are shown: the controls and readings a person who pays for their own key wants in view.

## Cache clock

An expert element in the prompt box and in the library: how much of the cache TTL is left since the conversation's last send. It is the app's own estimate; the cache's clock runs on Anthropic's side.

## Cache keep-warm

A conversation's last request re-sent with `max_tokens: 0`, so the server reads the cached prefix, restarts its timer and generates nothing. It is recorded under the usage purpose `cache_keep_warm`.

## Fallback

The event of reading a malformed unvaulted value, resolved to its default value. It is the unvaulted counterpart of a vault halt.

## Personal data

Every localStorage entry the Backup takes and every record in any object store of the personal data database, `otis_dio_personal_data`. Which of them are vaulted is defined in `data_vaulting_map.md`.

## Technical configuration entry

A localStorage entry under the storage prefix that belongs to the install, not to the person, such as the API key. It is not personal data: the Backup never takes one, and a restore never touches one.

## Vault halt

A stored value that holds valuable personal data is vaulted, as `data_vaulting_map.md` defines. When a vaulted value is present and cannot be read, the application halts, writes nothing, and shows the storage failure notice.

## Archive step

What the upgrade handler of one database version does to the stores and to localStorage, done to the archive of a Backup instead, `Archive_step`. The restore runs the archive step of every version above the one the archive's records were read at.

## Conversation settings

The values a conversation runs with, `Conversation_settings`, a required field of the stored conversation: the id of the model it was started with. They are chosen while the conversation has no turns and fixed from the first turn on.

## Default conversation settings

What a new conversation starts with, per install: the model and the reasoning effort, `Default_conversation_settings`. A new conversation copies the default's model into its own settings.

## Model family

Sonnet, Opus or Fable, `Otis_model_family`: the part of a model id that is the same in each version. A family runs on one version, named in `otis_model_by_family`, and a conversation runs on the version of its family. A conversation started on a stored-only version, `stored_only_otis_model_ids`, runs on that version.

## Stored-only model

A model that new conversations no longer offer and that the conversations stored with it keep running on, `stored_only_otis_model_ids`.

## Intent

One of the buttons on the conversation start page, `intent_id`. It sets the initial direction of a conversation; the topic drifts freely.

## Library

Every conversation the person has had, on Home.

## Library sort

The order of the library, `Library_sort`: a sort key, last turn or start, and a sort direction, newest first or oldest first, a preference with last turn, newest first as its default. The conversations are sorted inside each shelf, and each shelf takes the place of its first conversation.

## Shelf

A named group of conversations in the library. In the code, a shelf is a `category`: the store, its index, the field `category_id` and the history tools carry that name.

## Shelve

To give a conversation its title, its summary and its shelf in one act.

## Shelved conversation

A conversation on a shelf.

## Unshelved conversation

A conversation with no shelf yet.

## Page

One turn of a conversation as the Conversation page shows it: a prompt and its reply.

## Pagemark

The person's bookmark on a page: a glyph, a colour and an optional label.

## Pagemarks tab

A second browser tab, opened from Otis, with the pagemarks by conversation and the page of the selected one. It reads and never writes.

## Thinking Visual shelf

The row of thinking visuals on the waiting screen of the Conversation page.

## Thinking visual world

A thinking visual with its own engine and its own settings type. The cloud worlds own panels and panel hotkeys; `blank_screen` is a world with a null engine.

## Meeting

The meet-Otis conversation, in its own store.

## Storage prefix

The prefix `otis_dio_` of every IndexedDB database name and every localStorage key of Otis 2.

## Message timestamp

The text block ahead of the person's text in a message from the person: the browser's local time when the message was sent, to the minute, with the UTC offset and the local weekday in English. Otis reads it; the person does not see it.

## Context window mark

The text block `<context_window>noon</context_window>` or `<context_window>dusk</context_window>` ahead of the message timestamp on two turns of a long conversation: noon when the request size first reached half of the model's context window, dusk when it first reached eighty percent. Otis reads it; the person does not see it, and nothing is ever cut or summarised.

## Native tool seam

The function through which a page fetched by the native `web_fetch` reaches Otis, `interpret_web_fetch_tool_result`: a `web_fetch_tool_result` block in, the result of the custom `web_fetch` out.

## Calm tools

Otis's tools that let a text in by parts: `calm_md` for the chapters of one text, and `calm_grep` for a pattern over one text or many. Each takes one line, as the hall's tools do; a text in the line is `manual`, `person`, `notebook/<page title>`, `conversation/<conversation_id>` or a URL.

## Fetch tool

The custom tool with the tool name `web_fetch`, through which Otis reads one web page by its URL. It takes the place of the native `web_fetch` in the conversation turn, and the page reaches Otis through the native tool seam.
