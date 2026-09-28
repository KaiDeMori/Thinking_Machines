# Prompt composition

Every model call is assembled at send time from a few prose layers plus a set of tools, so each concern lives in its own editable file. The assembler is `src/otis/otis_prompt_assembler.ts`; the authored prose lives under `otis/`.

One conversation turn is:

- The system prompt:
  1. `character`
  2. `chat_legend`
  3. `intent`
  4. `notebook_stance`
- The messages:
  1. the opening
  2. the prior turns
  3. the recall message
  4. the new user message
- The tool bundles:
  - notebook
  - person information
  - conversation history
  - manual
  - ruse_generator
  - realm

## The layers

`assemble_otis_system_prompt(prose_layers, language_hint, chat_legend)` composes the system prompt in a fixed order, trimming and dropping empty sections:

1. **character** — `otis/Otis.md`, always on: who Otis is, the voice, the spoiler-free co-thinker stance, the escape hatches.
2. **chat_legend** — `otis/chat_legend.md`, always on: the chat's visibility rules stated once — what the person sees, the `<shown_in_chat>` marker, the order invariant — so no tool needs per-item "already shown" prose. It is a default-valued parameter on `assemble_otis_system_prompt`, not a field of `Otis_prose_layers`, so both compositions carry it by construction and no caller can forget it. See `documentation/otis/string_templating.md` (the `<shown_in_chat>` marker).
3. **intent** — exactly one, chosen by the clicked button: one of the six static intent buttons, or one of the two earned buttons. One file per intent in `otis/intents/`: `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, `help_with_this_place`, `clouds_in_the_sky` (earned by watch time — see `documentation/experience/thinking_visuals.md`), and `talked_about` (earned by the first conversation — see `documentation/experience/interaction_loop.md`).
4. **notebook_stance** — `otis/notebook_stance.md`, always on: the discipline for what Otis keeps.

A trailing `<language_hint>` section is appended when the interface language hint is non-empty — a soft, mixed-mode-welcome preference of the moment, never something Otis records (`otis/notebook_stance.md`).

`Otis_prose_layers` is only `{ character, intent, notebook_stance }`. The person information and the notebook's page titles are not system-prompt material at all — no layer carries them. They ride in the recall message instead, a message in the conversation rather than a layer of the system prompt (see The conversation, below).

The authored layers arrive as plain strings; the loader that reads the `otis/*.md` files is a separate thin seam (`src/otis/otis_prose_layers.ts`, Vite `?raw` imports), so persona authoring can feed alternate character/intent files through the same composer without touching the filesystem.

Activities are a tools concern, not an assembler layer: the one activity, the ruse_generator, reaches Otis through its tool alone — no standing prose layer, so Otis learns of it from the tool description (the way a realm enters through `read_realm`, never as a slot).

## The conversation

`src/otis/recall_context.ts` assembles `Recall_context` (person information, notebook page titles) once per request from the stores, and the turn runners read the language hint from the resolved locale (`language_hint_for_locale(read_language())`). The language hint reaches the system prompt (above); the recall context becomes the **recall message** (`src/otis/recall_message.ts`): a single assistant-voiced message carrying `<my_notes_on_this_person>` and `<my_notebook_pages>`, rendered fresh from the stores every request and compared with the last recall message in the stored transcript (`recall_message_to_append`). It is appended after the replayed turns only when it differs; it then travels in that turn's stored `messages`, ahead of the new user message, and earlier copies stay in place — so the conversation is append-only and the prefix of every replayed thinking block stays as it was.

The `messages` a request carries are built from four pieces, in order: a fixed **opening** (the conversation's `conversation_opening`, rendered once at conversation creation and stored statically — or, for meet-Otis, the rendered meeting opening; see Onboarding composition), the prior turns' own stored transcripts concatenated exactly as persisted, the **recall message** when it travels with this turn, and the new user message, appended last. Nothing here is reconstructed or re-rendered: each turn's stored transcript is the literal `MessageParam[]` exchanged with the model, captured once at write time (`documentation/platform/data_and_storage.md`). The new user message is the person's text as one string (`compose_new_user_message`); the one exception is meet-Otis's rather-not-say turn (Onboarding composition).

## The request

`assemble_otis_prompt(input)` wraps the composed system prompt with the already-built `conversation` (above), the `model`, `max_tokens`, and the `tools` list (added only when non-empty), and returns an `Anthropic.MessageCreateParamsNonStreaming` on the beta endpoint. It also sets the two `cache_control` markers on every request — the how lives here structurally; the why is `documentation/platform/model_providers.md` (Caching). It also sets the thinking-binding beta and the binding field on every request it builds (`documentation/platform/model_providers.md`, The conversation check). Both composer functions are pure and Anthropic-native by design — they speak `MessageCreateParams`, not a provider abstraction. This is the seam where the technical spine and the authored persona meet.

## Tools per turn

Tools are combined by a generic tool-bundle seam (`compose_tool_bundles`, `src/otis/tool_composition.ts`): each bundle carries its tool definitions and, usually, a dispatch function; two bundles defining the same tool name is an error regardless. The conversation turn composes the notebook bundle, the person-information bundle, the conversation-history read bundle, the manual bundle, the ruse_generator bundle, and a realm bundle — the base one, except on the one intent gated to a wider roster, which composes the union of the base and gated registries instead (see `documentation/otis/realms/realms.md`, Gated realms). The history intent's turn alone adds the conversation-history write bundle (Conversation history, below). Meet-Otis composes the notebook bundle, the person-information bundle, the base realm bundle, and its own `end_meeting` bundle — no history bundle, since a new person has no history, and no manual bundle, since the meeting is not the place for the app's own documentation. These are custom tools we write and dispatch ourselves. Anthropic's native server-side online tools (`web_search`, `web_fetch`) are different in kind — server-executed, no local dispatch — so they ride a dispatch-less bundle instead (`dispatch` is optional on `Tool_bundle`; a call to one never arrives as a `tool_use` block to route). They enter the request through the online realm, coupled with its ground-rules prose and gated by the `enable_online_mode` config flag (see `documentation/platform/model_providers.md`, Server-side online tools, and Realms below).

The tools that write reach storage through an `Otis_tool_storage` (`src/otis/otis_tool_storage.ts`) handed to their bundle. Every turn hands them its own `Turn_write_set` (`src/otis/turn_write_set.ts`): the writes are staged, a read later in the same turn sees them, and they commit together with the turn only when it ends in a reply (`documentation/platform/data_and_storage.md`, Unsent prompts and atomic turns). A conversation turn stages notebook, person-information, and conversation-history writes. A meeting turn stages notebook and person-information writes, because it composes no history bundle.

## Realms — a tools concern

A realm is not an assembler layer. Otis pulls one mid-conversation through the `read_realm` tool, whose result colours the turn and is then let go. There is no deterministic app-state realm slot. Most realms are pure prose; the one exception is the online realm, which couples its ground-rules body with the native online tools so the two are present together or not at all. The realm mechanism is described in `documentation/otis/realms/realms.md`.

## Conversation history — a tools concern

The read bundle (`src/conversation_history/conversation_history_read_tools.ts`) rides every conversation turn with no prose layer: three strict tools — `conversation_history_overview`, `conversation_history_read`, `conversation_history_search` — whose descriptions alone carry when to reach for them, the way `read_realm` enters. Each is a pure evaluate function over a snapshot of every stored conversation and category (`src/conversation_history/conversation_history_snapshot.ts`), read once per call through the turn's write set, so it includes the turn's own staged history writes, with the active conversation left out. The results are text to Otis only; nothing shows in chat, and every call lands in the diagnostics log through the tool-composition logging. Nothing rides in the recall message. The overview tool renders through `src/conversation_history/conversation_history_overview.ts`, the one text rendering of the shelf, which the sort proposal shares. Each tool states its default caps in its description and the cuts in its result, and the required parameter `uncapped` lifts every cap.

The write bundle (`src/conversation_history/conversation_history_write_tools.ts`) — `conversation_history_sort`, `conversation_history_move`, `conversation_history_rename_category` — is composed only on the `talked_about` intent's turn, whose intent file carries the discipline: read the overview first, propose, confirm, then act. Categories are addressed by name through the one matching rule, conversations by id; an unmatched category name creates the category, and a category left empty vanishes through the store's emptied-category rule. The writes are staged in the turn's write set and commit with the turn. Every write resolves to an entry: the record lands in `tool_results`, the renderer registered in `tool_entry_registry` turns it into one statement block ahead of Otis's reply (the sentences are UI strings, `conversation_history` in the catalog), and the text to Otis wraps the same sentence in `<shown_in_chat>`, so it is never restated. Deletion is not a tool; it stays the person's own act on Home.

## The manual — a tools concern

The `read_otis_manual` tool (`src/otis/otis_manual_tool.ts`) rides every conversation turn with no prose layer, the description alone carrying when to reach for it — the person asks about the app itself, a page, a control, a setting, where something is stored, what happens when — and stating that it is optional, the way `read_realm` does; it is strict with no input and returns the whole manual text, with no section scoping and no table of contents; the text enters through a Vite `?raw` import of `documentation/Otis_Manual.md`, the same source the rendered `Otis_Manual.html` is built from (`documentation/platform/technology.md`, The manual document), so the document a person opens and the text Otis reads are one file; the manual is English-only and is never translated; the result is text to Otis only, nothing shows in chat, and every call lands in the diagnostics log through the tool-composition logging; meet-Otis does not compose the bundle.

## Thinking-time side-calls

Beyond the main turn, a thinking-time side-call is a separate call fired while the main turn is already in flight, during the wait, with its own small composition and its own model — never the main turn's layers. All side-calls run through one thin, options-steered method, `request_side_call` (`src/anthropic/side_call.ts`): the caller passes model, instruction/context, an optional system prompt, optional custom tools, and whether online tools are on (`online: true`, gated to `Online_model_id` at compile time — a Haiku-plus-online request does not type-check). The salient-words call stays Haiku with no online tools; the soundscape suggestion also uses no online tools — it attaches the soundscape catalogue's body (the `otis/soundscapes/repertoire/` files, assembled at build by `src/otis/soundscape_repertoire.ts`, distinct from the soundscape realm main-Otis reaches through `read_realm`) as context, alongside the notebook, and never pulls a realm itself, since a side-call runs one request with no tool loop. The method still supports an online side-call for callers that need it later — it attaches the native `web_search` / `web_fetch` tool specs to the request (the same specs the main turn carries through the online realm — see `documentation/platform/model_providers.md`, Server-side online tools).

## Onboarding composition

Meet-Otis uses the same composer with its own system-prompt layers — `character + chat_legend + meet_otis script + notebook_stance` — the script riding in the intent slot (`otis/onboarding/meet_otis.script.md`). Its conversation opens with a rendered **meeting opening** (`render_meeting_opening` — a fixed user/assistant exchange, Otis's fixed self-introduction, re-rendered fresh every request and never persisted), playing the same structural role the conversation opening does; the recall message applies from the first request onward, rendering the empty state. Its close is Otis's own first write of the person information through `person_information_write` — the same write it uses ever after, no separate seed call. On the rather-not-say turn, the new user message holds two text blocks, the button's label and the meeting note: the text of `otis/onboarding/meet_otis.meeting_note.md` wrapped in `<meeting_note>` by `compose_rather_not_say_user_message` (`src/otis/meeting_note.ts`), which tells Otis that its reply closes the meeting (`documentation/onboarding/meet_otis.md`, Composition and tools).
