# Prompt composition

Every Otis turn, a conversation turn or a meeting turn, is assembled at send time from prose layers, messages, and tool bundles, so each concern lives in its own file. The authored prose lives under `otis/`. A thinking-time side-call has its own small composition (Thinking-time side-calls, below).

One conversation turn is:

- The system prompt:
  1. `character`
  2. `chat_legend`
  3. `intent`
  4. `notebook_stance`
- The messages:
  1. the opening
  2. the prior turns
  3. the recall message, when it travels with this turn
  4. the new user message
- The tool bundles:
  - notebook
  - person information
  - conversation history read
  - conversation history write, on the `talked_about` turn
  - manual
  - ruse_generator
  - realm
  - code execution

## The layers

Source folder: `src/otis/`.

`assemble_otis_system_prompt` composes the system prompt in a fixed order, trims each section, and leaves out an empty one:

1. **character** — `otis/Otis.md`, always on: who Otis is, the voice, the spoiler-free co-thinker stance, the escape hatches.
2. **chat_legend** — `otis/chat_legend.md`, always on: the chat's visibility rules, stated once for every tool — what the person sees, the `<shown_in_chat>` marker, the order invariant (`documentation/otis/string_templating.md`, Reserved markers). It is a parameter of `assemble_otis_system_prompt` that carries `otis/chat_legend.md` unless a caller passes another text, and it stands outside `Otis_prose_layers`, so every composition carries it and no caller has to remember it.
3. **intent** — exactly one, chosen by the clicked button: one of the static intent buttons, or one of the earned buttons. One file per intent in `otis/intents/`: `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, `help_with_this_place`, `clouds_in_the_sky`, earned by watch time, and `talked_about`, earned once at least one conversation is stored (`documentation/experience/interaction_loop.md`, The intent buttons).
4. **notebook_stance** — `otis/notebook_stance.md`, always on: the discipline for what Otis keeps.

A trailing `<language_hint>` section is appended when the interface language hint is non-empty — a soft, mixed-mode-welcome preference of the moment, never something Otis records (`otis/notebook_stance.md`).

`Otis_prose_layers` holds `character`, `intent`, and `notebook_stance`. The person information and the notebook's page titles travel in the recall message, a message in the conversation (The conversation, below).

The prose files enter the build as strings through Vite `?raw` imports, and the composer takes every layer as a plain string.

## The conversation

Source folder: `src/otis/`.

Each request builds `Recall_context`, the person information and the notebook's page titles, fresh from the stores, and the turn runners read the language hint from the resolved locale (`language_hint_for_locale`). The language hint goes into the system prompt (The layers, above). The recall context becomes the **recall message**: a single assistant-voiced message carrying `<my_notes_on_this_person>` and `<my_notebook_pages>`. `recall_message_to_append` compares it with the last recall message in the stored transcript, and it is appended after the replayed turns only when it differs. It then travels in that turn's stored `messages`, ahead of the new user message, and earlier copies keep their positions, so the conversation is append-only and the prefix of every replayed thinking block is identical on every request.

The `messages` a request carries are built from these pieces, in order:

1. The **opening**: the conversation's `conversation_opening`, rendered once when the conversation is created and stored with it. For meet-Otis it is the meeting opening (Onboarding composition, below).
2. The prior turns' stored transcripts, concatenated exactly as stored. Each turn's stored transcript is the literal list of messages exchanged with the model, captured once when the turn commits.
3. The recall message, when it travels with this turn.
4. The new user message: the person's text as one string (`compose_new_user_message`). The one exception is meet-Otis's rather-not-say turn (Onboarding composition, below).

## The request

Source folder: `src/otis/`.

`assemble_otis_prompt` builds the request from the system prompt, the conversation, the model, `max_tokens`, the thinking configuration, the reasoning effort, and the tools when there are any. When prompt caching is on, it sets a `cache_control` marker on the system prompt and one on the request, which the API places on the last cacheable block. The why is `documentation/platform/model_providers.md`, Caching. It sets the thinking-binding beta on every request, and the binding field with the adaptive thinking configuration (`documentation/platform/model_providers.md`, The conversation check). The composer functions are pure and speak the Anthropic request format directly. This is where the authored prose becomes a request.

## Tools per turn

Source folder: `src/otis/`.

`compose_tool_bundles` combines the tool bundles of a turn. Each bundle carries its tool definitions and, for the app's own tools, a dispatch function. Two bundles that define the same tool name are an error. Every call of a dispatched tool lands in the diagnostics log.

The conversation turn carries the notebook bundle, the person-information bundle, the conversation-history read bundle, the manual bundle, the ruse_generator bundle, a realm bundle, and the native code execution tool. The realm bundle is the base one, and on the `clouds_in_the_sky` turn it carries the gated realms as well (`documentation/otis/realms/realms.md`, Gated realms — reachable only on one intent's turn). The `talked_about` turn adds the conversation-history write bundle (Conversation history — a tools concern, below).

Meet-Otis carries the notebook bundle, the person-information bundle, the base realm bundle, and its own `end_meeting` bundle. The other bundles belong to the conversation turn: a new person has no history yet, and the meeting is about the person.

The app's own tools are custom tools, dispatched in the browser. The native tools run on Anthropic's servers and travel in a bundle without a dispatch function: `code_execution` on every conversation turn, and the online tools `web_search` and `web_fetch` with the online realm (Realms — a tools concern, below).

An activity reaches Otis through its tool alone, the way a realm enters through `read_realm`: Otis learns of the ruse_generator from its tool description (`documentation/otis/ruse_generator.md`).

The tools that write reach storage through an `Otis_tool_storage` handed to their bundle. Every turn hands them its own `Turn_write_set`: the writes are staged, a read later in the same turn sees them, and they commit together with the turn only when it ends in a reply. A conversation turn stages notebook, person-information, and conversation-history writes. A meeting turn stages notebook and person-information writes, the writes of the bundles it carries.

## Realms — a tools concern

Otis pulls a realm mid-conversation through the `read_realm` tool; its result colours the turn and is then let go. Most realms are pure prose. The online realm couples its ground-rules body with the native online tools, so they are present together or not at all, and it is composed when the constant `enable_online_mode` is on (`documentation/platform/model_providers.md`, Server-side online tools). The realm mechanism is described in `documentation/otis/realms/realms.md`.

## Conversation history — a tools concern

Source folder: `src/conversation_history/`.

Every conversation turn carries the read bundle: `conversation_history_overview`, `conversation_history_read`, and `conversation_history_search`. Otis reaches for these tools when their descriptions make it fitting, and their results reach Otis only. The `talked_about` turn alone carries the write bundle: `conversation_history_sort`, `conversation_history_move`, and `conversation_history_rename_category`. Its intent file carries the discipline, and its writes are staged in the turn's write set and commit with the turn. The tools, their results, and the discipline are in `documentation/experience/conversation_history.md`, chapters Otis reads the history and Otis restructures the history.

## The manual — a tools concern

Source folder: `src/otis/`.

Every conversation turn carries the `read_otis_manual` tool. Otis reaches for it when its description makes it fitting: the person asks about the app itself, a page, a control, a setting, where something is stored, what happens when. The description says that the tool is optional. The tool is strict, takes no input, and returns the whole manual as one text.

The text is `documentation/Otis_Manual.md`, imported into the build, the same file the build renders into `Otis_Manual.html` (`documentation/platform/technology.md`, Build). So the document a person opens and the text Otis reads are one file. The manual is in English, whatever language the conversation is in. The tool's result reaches Otis only.

## Thinking-time side-calls

Source folders: `src/anthropic/`, `src/thinking_visuals/`.

A thinking-time side-call is a separate call, made while the main turn is in flight, during the wait, with its own small composition and its own model. Every side-call runs through `request_side_call`: the caller passes the model, the instruction and its context, an optional system prompt, optional custom tools, and whether online tools are on. `online: true` type-checks only with a model of `Online_model_id`. A side-call is a single request, so the context it needs is attached up front.

The side-calls in use run on `auxiliary_model`, Haiku, offline:

- The salient words: the instruction and an excerpt of the active conversation.
- The soundscape suggestion: the instruction and labelled sections — the soundscape repertoire (every file in `otis/soundscapes/repertoire/`, joined at build), the listener (the person information and the notebook's Listening page, or every page when there is none), and the conversation excerpt. The repertoire is distinct from the soundscape realm that Otis pulls through `read_realm`.

`request_side_call` also supports an online side-call: it attaches the native `web_search` and `web_fetch` tools, the same ones the main turn carries through the online realm (`documentation/platform/model_providers.md`, Server-side online tools).

## Onboarding composition

Source folders: `src/otis/`, `src/pages/onboarding/`.

Meet-Otis uses the same composer with its own system-prompt layers — `character`, `chat_legend`, the meet_otis script, `notebook_stance` — with the script in the intent slot (`otis/onboarding/meet_otis.script.md`). Its conversation opens with the **meeting opening** (`render_meeting_opening`): a fixed exchange from the interface strings, the person sitting down and Otis's self-introduction, rendered fresh on every request, where a conversation stores its opening once. The recall message applies from the first request onward and renders the empty state.

The `end_meeting` tool asks Otis to call it once it has set down its first sense of the person with `person_information_write`, the same write it uses ever after. The meeting closes with that call or with the rather-not-say turn (`documentation/onboarding/meet_otis.md`, The close).

On the rather-not-say turn, the new user message holds the button's label and the meeting note as separate text blocks: the text of `otis/onboarding/meet_otis.meeting_note.md` wrapped in `<meeting_note>` by `compose_rather_not_say_user_message`, which tells Otis that its reply closes the meeting (`documentation/onboarding/meet_otis.md`, Composition and tools).
