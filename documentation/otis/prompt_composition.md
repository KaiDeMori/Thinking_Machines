# Prompt composition

Every model call is assembled at send time from a few prose layers plus a set of tools, so each concern lives in its own editable file. The assembler is `src/otis/otis_prompt_assembler.ts`; the authored prose lives under `otis/`.

## The layers

`assemble_otis_system_prompt(prose_layers, language_hint, chat_legend)` composes the system prompt in a fixed order, trimming and dropping empty sections:

1. **character** — `otis/Otis.md`, always on: who Otis is, the voice, the spoiler-free co-thinker stance, the escape hatches.
2. **chat_legend** — `otis/chat_legend.md`, always on: the chat's visibility rules stated once — what the person sees, the `<shown_in_chat>` marker, the order invariant — so no tool needs per-item "already shown" prose. It is a default-valued parameter on `assemble_otis_system_prompt`, not a field of `Otis_prose_layers`, so both compositions carry it by construction and no caller can forget it. See `string_templating.md` (the `<shown_in_chat>` marker).
3. **intent** — exactly one, chosen by the clicked button: one of the five static intent buttons, or one of the two earned buttons. One file per intent in `otis/intents/`: `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, `clouds_in_the_sky` (earned by watch time — see `experience/thinking_visuals.md`), and `talked_about` (earned by the first conversation — see `experience/interaction_loop.md`).
4. **notebook_stance** — `otis/notebook_stance.md`, always on: the discipline for what Otis keeps.

A trailing `<language_hint>` section is appended when the interface language hint is non-empty — a soft, mixed-mode-welcome preference of the moment, never something Otis records (`otis/notebook_stance.md`).

`Otis_prose_layers` is only `{ character, intent, notebook_stance }`. The person information and the notebook's page titles are not system-prompt material at all — no `user_context` layer exists. They ride in the recall message instead, a message in the conversation rather than a layer of the system prompt (see The conversation, below).

The authored layers arrive as plain strings; the loader that reads the `otis/*.md` files is a separate thin seam (`otis_prose_layers.ts`, Vite `?raw` imports), so persona authoring can feed alternate character/intent files through the same composer without touching the filesystem.

Activities are a tools concern, not an assembler layer: the one activity, the ruse_generator (M6), reaches Otis through its tool alone — no standing prose layer, so Otis learns of it from the tool description (the way a realm enters through `read_realm`, never as a slot).

## The conversation

`otis_user_context.ts` assembles `Otis_user_context` (person information, notebook page titles, language hint) once per request from the current user's stores and resolved locale. Only `language_hint` reaches the system prompt (above); the rest becomes the **recall message** (`recall_message.ts`): a single assistant-voiced message carrying `<my_notes_on_this_person>` and `<my_notebook_pages>`, rendered fresh from the stores every request and never persisted — the one deliberately moving part of an otherwise-stable conversation prefix (see Caching, `platform/model_providers.md`).

The `messages` a request carries are built from four pieces, in order: a fixed **opening** (the conversation's `conversation_opening`, rendered once at conversation creation and stored statically — or, for meet-Otis, the rendered meeting opening; see Onboarding composition), the prior turns' own stored transcripts concatenated exactly as persisted, the **recall message** spliced in right after the opening (`place_recall_message`), and the new user message, appended last. Nothing here is reconstructed or re-rendered: each turn's stored transcript is the literal `MessageParam[]` exchanged with the model, captured once at write time (`platform/data_and_storage.md`).

## The request

`assemble_otis_prompt(input)` wraps the composed system prompt with the already-built `conversation` (above), the `model`, `max_tokens`, and the `tools` list (added only when non-empty), and returns an `Anthropic.MessageCreateParamsNonStreaming` on the beta endpoint. It also sets the two `cache_control` markers on every request — the how lives here structurally; the why is `platform/model_providers.md` (Caching). Both composer functions are pure and Anthropic-native by design — they speak `MessageCreateParams`, not a provider abstraction. This is the seam where the technical spine and the authored persona meet.

## Tools per turn

Tools are combined by a generic tool-bundle seam (`compose_tool_bundles`, `tool_composition.ts`): each bundle carries its tool definitions and, usually, a dispatch function; two bundles defining the same tool name is an error regardless. The conversation turn composes the notebook bundle, the person-information bundle, the conversation-history read bundle, the ruse_generator bundle, and a realm bundle — the base one, except on the one intent gated to a wider roster, which composes the union of the base and gated registries instead (see `realms/realms.md`, Gated realms). The history intent's turn alone adds the conversation-history write bundle (Conversation history, below). Meet-Otis composes the notebook bundle, the person-information bundle, the base realm bundle, and its own `end_meeting` bundle — no history bundle, since a new person has no history. These are custom tools we write and dispatch ourselves. Anthropic's native server-side online tools (`web_search`, `web_fetch`) are different in kind — server-executed, no local dispatch — so they ride a dispatch-less bundle instead (`dispatch` is optional on `Tool_bundle`; a call to one never arrives as a `tool_use` block to route). They enter the request through the online realm, coupled with its ground-rules prose and gated by the `enable_online_mode` config flag (see `platform/model_providers.md`, Server-side online tools, and Realms below).

So one conversation turn is `character + chat_legend + intent + notebook_stance` as the system prompt, the opening/recall-message/replayed-turns/new-message conversation as the messages (The conversation, above), and the notebook, person-information, conversation-history read, ruse_generator, and realm tools alongside — with `read_realm` among them, the way a realm enters.

## Realms — a tools concern

A realm is not an assembler layer. Otis pulls one mid-conversation through the `read_realm` tool, whose result colours the turn and is then let go. There is no deterministic app-state realm slot. Most realms are pure prose; the one exception is the online realm, which couples its ground-rules body with the native online tools so the two are present together or not at all. The realm mechanism is described in `realms/realms.md`.

## Conversation history — a tools concern

The read bundle (`src/conversation_history/conversation_history_read_tools.ts`) rides every conversation turn with no prose layer: three strict tools — `conversation_history_overview`, `conversation_history_read`, `conversation_history_search` — whose descriptions alone carry when to reach for them, the way `read_realm` enters. Each is a pure evaluate function over a snapshot of the user's conversations and categories (`conversation_history_snapshot.ts`), read once per call, with the active conversation left out. The results are text to Otis only; nothing shows in chat, and every call lands in the diagnostics log through the tool-composition logging. Nothing rides in the recall message. The renderers the tools share are `conversation_history_overview.ts` (the one text rendering of the shelf) and `abbreviated_transcript.ts` (every prompt whole, every reply cut to a head whose length the caller sets).

The write bundle (`conversation_history_write_tools.ts`) — `conversation_history_sort`, `conversation_history_move`, `conversation_history_rename_category` — is composed only on the `talked_about` intent's turn, whose intent file carries the discipline: read the overview first, propose, confirm, then act. Categories are addressed by name through the one matching rule, conversations by id; an unmatched category name creates the category, and a category left empty vanishes through the store's emptied-category rule. Every write resolves to an entry: the record lands in `tool_results`, the renderer registered in `tool_entry_registry` turns it into one statement block ahead of Otis's reply (the sentences are UI strings, `conversation_history` in the catalog), and the text to Otis wraps the same sentence in `<shown_in_chat>`, so it is never restated. Deletion is not a tool; it stays the person's own act on Home.

## Thinking-time side-calls

Beyond the main turn, a thinking-time side-call is a separate call fired while the main turn is already in flight, during the wait, with its own small composition and its own model — never the main turn's layers. All side-calls run through one thin, options-steered method, `request_side_call` (`src/anthropic/side_call.ts`): the caller passes model, instruction/context, an optional system prompt, optional custom tools, and whether online tools are on (`online: true`, gated to `Online_model_id` at compile time — a Haiku-plus-online request does not type-check). The salient-words call stays Haiku with no online tools; the soundscape suggestion (M5) also uses no online tools — it attaches the soundscape catalogue's body (the `otis/soundscapes/repertoire/` files, assembled at build by `src/otis/soundscape_repertoire.ts`, distinct from the soundscape realm main-Otis reaches through `read_realm`) as context, alongside the notebook, and never pulls a realm itself, since a side-call runs one request with no tool loop. The method still supports an online side-call for callers that need it later — it attaches the native `web_search` / `web_fetch` tool specs to the request (the same specs the main turn carries through the online realm — see `platform/model_providers.md`, Server-side online tools).

## Onboarding composition

Meet-Otis uses the same composer with its own system-prompt layers — `character + chat_legend + meet_otis script + notebook_stance` — the script riding in the intent slot (`otis/onboarding/meet_otis.script.md`). Its conversation opens with a rendered **meeting opening** (`render_meeting_opening` — a fixed user/assistant exchange, Otis's fixed self-introduction, re-rendered fresh every request and never persisted), playing the same structural role the conversation opening does; the recall message applies from the first request onward, rendering the empty state. Its close is Otis's own first write of the person information through `person_information_write` — the same write it uses ever after, no separate seed call.
