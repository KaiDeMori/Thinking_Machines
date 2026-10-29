# Prompt composition

Every Otis turn, a conversation turn or a meeting turn, is assembled at send time from prose layers, messages, and tool bundles, so each concern lives in its own file. The authored prose lives under `otis/`. A thinking-time side-call has its own small composition.

One conversation turn is:

- The system prompt:
  1. `character`
  2. `chat_legend`
  3. `intent`
  4. `notebook_stance`
  5. `calm_tools`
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
  - flow streaming
  - calm tools
  - ruse_generator
  - realm, with the online realm and its tools
  - code execution

## The layers

Source folder: `src/otis/`.

`assemble_otis_system_prompt` composes the system prompt in a fixed order, trims each section, and leaves out an empty one:

1. **character** — `otis/Otis.md`, always on: who Otis is, the voice, the spoiler-free co-thinker stance, the escape hatches.
2. **chat_legend** — `otis/chat_legend.md`, always on: the chat's visibility rules, stated once for every tool — what the person sees, the `<on_screen>` marker, the order invariant, the message timestamp, and the context window mark. It is a parameter of `assemble_otis_system_prompt` that carries `otis/chat_legend.md` unless a caller passes another text, and it stands outside `Otis_prose_layers`, so every composition carries it and no caller has to remember it.
3. **intent** — exactly one, chosen by the clicked intent button. One file per intent in `otis/intents/`: `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, `help_with_this_place`, and `talked_about`.
4. **notebook_stance** — `otis/notebook_stance.md`, always on: the discipline for what Otis keeps.
5. **calm_tools** — `otis/calm_tools.md`, on every conversation turn: how `calm_md` and `calm_grep` are used, the texts they name and the lines they take. The meeting turn carries neither the tools nor the layer.

A trailing `<language_hint>` section is appended when the interface language hint is non-empty — a soft, mixed-mode-welcome preference of the moment, never something Otis records.

`Otis_prose_layers` holds `character`, `intent`, `notebook_stance` and, on the conversation turn, `calm_tools`. The person information and the notebook's page titles travel in the recall message, a message in the conversation.

The prose files enter the build as strings through Vite `?raw` imports, and the composer takes every layer as a plain string.

## The conversation

Source folder: `src/otis/`.

Each request builds `Recall_context`, the person information and the notebook's page titles, fresh from the stores, and the turn runners read the language hint from the resolved locale (`language_hint_for_locale`). The language hint goes into the system prompt. The recall context becomes the **recall message**: a single message written by the app on the person's side, as the message timestamp is, carrying `<my_notes_on_this_person>` and `<my_notebook_pages>`. `recall_message_to_append` compares it with the last recall message in the stored transcript, and it is appended after the replayed turns only when it differs. It then travels in that turn's stored `messages`, ahead of the new user message, and earlier copies keep their positions, so the conversation is append-only and the prefix of every replayed thinking block is identical on every request.

The `messages` a request carries are built from these pieces, in order:

1. The **opening**: the conversation's `conversation_opening`, rendered once when the conversation is created and stored with it. For meet-Otis it is the meeting opening.
2. The prior turns' stored transcripts, concatenated exactly as stored. Each turn's stored transcript is the literal list of messages exchanged with the model, captured once when the turn commits.
3. The recall message, when it travels with this turn.
4. The new user message: the message timestamp and the person's text, two text blocks, with a context window mark ahead of them on the two turns that carry one (`compose_new_user_message`). The context window mark, `<context_window>noon</context_window>` or `<context_window>dusk</context_window>`, is given once when a turn's request size crosses half of the model's context window and once at eighty percent (`crossed_context_window_mark`); the request size is the one the server reported for the previous turn, stored on it as `request_tokens`, and the windows are `context_window_tokens_by_otis_model`. The message timestamp, `<message_timestamp>2026-10-15T00:19+02:00 Thursday</message_timestamp>`, is the browser's local time when the person sent the message, to the minute, with the UTC offset, followed by the local weekday in English (`render_message_timestamp_block`); `otis/chat_legend.md` tells Otis what it is. The one exception is meet-Otis's rather-not-say turn, which carries the message timestamp ahead of its own two blocks.

## The request

Source folder: `src/otis/`.

`assemble_otis_prompt` builds the request from the system prompt, the conversation, the model, `max_tokens`, the thinking configuration, the reasoning effort, and the tools when there are any. When prompt caching is on, it sets a `cache_control` marker on the system prompt and one on the request, which the API places on the last cacheable block. It sets the thinking-binding beta on every request, and the binding field with the adaptive thinking configuration. The composer functions are pure and speak the Anthropic request format directly. This is where the authored prose becomes a request.

## Tools per turn

Source folder: `src/otis/`.

`compose_tool_bundles` combines the tool bundles of a turn. Each bundle carries its tool definitions and, for the app's own tools, a dispatch function. Two bundles that define the same tool name are an error. Every call of a dispatched tool lands in the diagnostics log.

The conversation turn carries the notebook bundle, the person-information bundle, the conversation-history read bundle, the manual bundle, the flow streaming bundle, the ruse_generator bundle, the realm bundle with the online realm, and the native code execution tool. The `talked_about` turn adds the conversation-history write bundle. The flow streaming bundle and the realm bundle receive the turn's API key and the conversation's model (`Terminology.md`, Conversation settings) from `run_conversation_turn`, as the ruse_generator bundle does: their tools make requests of their own, on that model.

Meet-Otis carries the notebook bundle, the person-information bundle, the realm bundle without the online realm, and its own `end_meeting` bundle. The other bundles belong to the conversation turn: a new person has no history yet, and the meeting is about the person.

The app's own tools are custom tools, dispatched in the browser. The native tools run on Anthropic's servers: `code_execution` on every conversation turn, and `web_search` with the online realm. `code_execution` travels in a bundle without a dispatch function, `web_search` in the realm bundle. A native tool that brings in a page runs inside a request of the app's own, and Otis receives its result as a custom tool's answer: the conversation turn carries `web_fetch` as a custom tool, and the native `web_fetch` is not in it.

An activity reaches Otis through its tool alone, the way a realm enters through `read_realm`: Otis learns of the ruse_generator from its tool description.

The tools that write reach storage through an `Otis_tool_storage` handed to their bundle. Every turn hands them its own `Turn_write_set`: the writes are staged, a read later in the same turn sees them, and they commit together with the turn only when it ends in a reply. A conversation turn stages notebook, person-information, and conversation-history writes. A meeting turn stages notebook and person-information writes, the writes of the bundles it carries. Dispatch runs the calls of a tool round one at a time; tools in a round may write the same store, and the order keeps those writes from racing.

## Realms — a tools concern

Otis pulls a realm mid-conversation through the `read_realm` tool; its result shapes the turn and is then let go. Most realms are pure prose. The online realm is coupled with its tools, the native `web_search` and the custom `web_fetch`, so the realm and its tools are present together or not at all: `build_online_coupled_bundle` puts `read_realm`, `web_search`, and `web_fetch` into one bundle. The dispatch of the coupled bundle serves `read_realm` and `web_fetch`.

The conversation turn's realm bundle, `online_coupled_realm_tool_bundle`, is built per turn with the turn's API key and carries the online realm while `enable_online_mode` is on. The meeting's realm bundle, `realm_tool_bundle`, carries every realm except the online realm.

## Conversation history — a tools concern

Source folder: `src/conversation_history/`.

Every conversation turn carries the read bundle: `conversation_history_overview`, `conversation_history_read`, and `conversation_history_search`. Otis reaches for these tools when their descriptions make it fitting, and their results reach Otis only. The `talked_about` turn alone carries the write bundle: `conversation_history_taxonomize`, `conversation_history_move`, and `conversation_history_rename_category`. Its intent file carries the discipline, and its writes are staged in the turn's write set and commit with the turn.

## The manual — a tools concern

Source folder: `src/otis/`.

Every conversation turn carries the `read_otis_manual` tool. Otis reaches for it when its description makes it fitting: the person asks about the app itself, a page, a control, a setting, where something is stored, what happens when. The description says that the tool is optional. The tool is strict, takes no input, and returns the whole manual as one text.

The text is `documentation/Otis_Manual.md`, imported into the build, the same file the build renders into `Otis_Manual.html`. So the document a person opens and the text Otis reads are one file. The manual is in English, whatever language the conversation is in; while the interface language is not English, the result carries, after the manual, a heading and the label table of that language, every interface text in English beside its translation (`evaluate_read_otis_manual_for_locale`, `documentation/platform/internationalisation.md`), and the tool's description says so. The tool's result reaches Otis only.

## Flow streaming — a tools concern

Source folder: `src/otis/`.

Every conversation turn carries the flow streaming bundle, `self_flow_tool_bundle`: two strict tools Otis calls itself, inside one turn, to let a long text into its context window whole, without thinking about it. `self_flow` takes a kind and a key, in four kinds: `manual`, `notebook_page`, `conversation`, and `web_page`. `manual` takes no key. `notebook_page` takes a page's title, read through the turn's write set so a page written earlier in the turn is seen. `conversation` takes a previous conversation's id, rendered as `conversation_history_read` renders it uncapped, without the frame line. `web_page` takes a URL, fetched by `fetch_web_page`, the fetch of the custom `web_fetch`, so its text is that tool's result text. `web_page` fetches only while the online realm is coupled into the turn, by the condition of the conversation turn's realm bundle, `online_realm_is_coupled`: with `enable_online_mode` off, or without the online realm, `web_page` fetches nothing, and its result is the one sentence `Online mode is off.`, as an error. The result of `self_flow` is the text, a blank line, and the koan as three lines, `no question`, `no task`, `.`, with nothing after the full stop. A text that cannot be read, a title that names no page, an id that names no conversation, a page that cannot be fetched, is said so in the result. The description of `self_flow` is `otis/self_flow.md`, Otis's own words, imported as a string with its heading line dropped. `self_flow_mantra` takes the mantra, one string, and returns the text `so`; the tool loop goes on from there. Both results reach Otis only.

The witness: when a round's response carries a `self_flow_mantra` call, `log_self_flow_witness` writes one line to the browser console, `self-flow: PASS` or `FAIL`, with the output tokens of the model's own last sampling (`last_own_sampling_usage`) and the threshold, `self_flow_mantra_output_tokens_threshold`. At or below the threshold, the koan was answered without thinking. The line is for the builder's console; nothing of it reaches the person, Otis, or the diagnostics log.

### The custom `web_fetch`

The custom `web_fetch` is strict and takes one input, `url`. The dispatch of the custom `web_fetch` calls `fetch_web_page`, which makes one `call_model` request with the turn's API key, the fetch request: on the conversation's model, handed in beside the API key (`Terminology.md`, Conversation settings), with the native `web_fetch` as its one tool, a text that asks for the page and holds the URL on a line of its own, and its own output cap, `fetch_web_page_max_tokens`. The fetch request thinks as the conversation turn does: it sends the thinking configuration of `otis_thinking_type` and the default's reasoning effort (`Terminology.md`, Default conversation settings), the values `run_conversation_turn` hands to `assemble_otis_prompt`, and no thinking binding, since it replays nothing. `fetch_web_page` makes the fetch request only for a URL that stands verbatim in the conversation so far, which `drive_tool_loop` hands to every dispatch, in the text of a user message or in a tool result, a native tool's result in the response that holds the call among them; for a URL that stands only in Otis's own text, or nowhere, no request is made, and the result is the one sentence `That URL is not in the conversation.`, as an error. The fetch request does not loop on `pause_turn`. The first `web_fetch_tool_result` block of the reply crosses the native tool seam, `interpret_web_fetch_tool_result`, whose result is the tool's result:

- A text source gives the page's header, a `Title:` line when the page has a title and a `URL:` line, then a blank line and the page text, whole. `max_content_tokens` is not set and nothing is capped, so the result has no frame line.
- A text source whose text is empty, or whitespace alone, gives one sentence with the page's URL, `The page at '<URL>' could not be read: its text is empty.`, as an error.
- A PDF source gives the one sentence `PDF content detected.`, as an error.
- A fetch error gives one sentence for its error code, as an error.

A reply without the block, a refused request, and a failed request each give one sentence that says the page was not fetched. The result of `web_fetch` reaches Otis only.

## Thinking-time side-calls

Source folders: `src/anthropic/`, `src/thinking_visuals/`.

A thinking-time side-call is a separate call, made while the conversation turn is in flight, during the wait, with its own small composition and its own model. Every side-call runs through `request_side_call`: the caller passes the model, the instruction and its context, an optional system prompt, and optional custom tools. A side-call is a single request, so the context it needs is attached up front.

The side-calls run on `auxiliary_model`, Haiku, without `online_native_tools`:

- The salient words: the instruction and an excerpt of the active conversation.
- The soundscape suggestion: the instruction and labelled sections — the soundscape repertoire (every file in `otis/soundscapes/repertoire/`, joined at build), the listener (the person information and the notebook's Listening page, or every page when there is none), and the conversation excerpt. The repertoire is distinct from the soundscape realm that Otis pulls through `read_realm`.

Each comes from a world in `parked_thinking_visuals`.

## Onboarding composition

Source folders: `src/otis/`, `src/pages/onboarding/`.

Meet-Otis uses the same composer with its own system-prompt layers — `character`, `chat_legend`, the meet_otis script, `notebook_stance` — with the script in the intent slot (`otis/onboarding/meet_otis.script.md`). Its conversation opens with the **meeting opening** (`render_meeting_opening`): a fixed exchange from the interface strings, the person sitting down and Otis's self-introduction, rendered fresh on every request, where a conversation stores its opening once. The recall message applies from the first request onward and renders the empty state.

The `end_meeting` tool asks Otis to call it once it has set down its first sense of the person with `person_information_write`, the same write it uses ever after. The meeting closes with that call or with the rather-not-say turn.

On the rather-not-say turn, the new user message holds the message timestamp, the button's label and the meeting note as separate text blocks: the text of `otis/onboarding/meet_otis.meeting_note.md` wrapped in `<meeting_note>` by `compose_rather_not_say_user_message`, which tells Otis that its reply closes the meeting.
