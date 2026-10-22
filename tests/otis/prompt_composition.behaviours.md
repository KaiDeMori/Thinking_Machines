# documentation/otis/prompt_composition.md

The behaviours below are the ones `documentation/otis/prompt_composition.md` states, in its words.

## Shorthands

- The fetch request is the one `call_model` request that `fetch_web_page` makes with the turn's API key.
- The native tool seam is `interpret_web_fetch_tool_result`.
- The conversation so far is the one `drive_tool_loop` hands to every dispatch.

## The conversation

- `render_message_timestamp_block(sent_at)` returns `{ type: "text", text }`, where text is `<message_timestamp>YYYY-MM-DDTHH:MM±HH:MM Weekday</message_timestamp>`: the ISO part as before, one space, the weekday, nothing else.
- Local noon on 2026-10-12 through 2026-10-18 gives Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday, in English whatever the selected language.
- Day boundary, positive offset: 2026-10-16T23:30Z at +02:00 gives `2026-10-17T01:30+02:00 Saturday`, though it is Friday in UTC.
- Day boundary, negative offset: 2026-10-17T03:00Z at -07:00 gives `2026-10-16T20:00-07:00 Friday`, though it is Saturday in UTC.
- `compose_new_user_message` carries the block with the weekday, behind the context window mark when one is passed.
- `compose_rather_not_say_user_message(label, sent_at)`: the first block is the same block with the weekday, then the label, then the meeting note.
- `replayed_prefix_from_turns` replays stored turns verbatim: a stored block without a weekday stays without one; only the new user message carries the weekday.

## Tools per turn

- The conversation turn carries `web_fetch` as a custom tool, and the native `web_fetch` is not in it.
- The native tools run on Anthropic's servers: `code_execution` on every conversation turn, and `web_search` with the online realm.
- Meet-Otis carries the notebook bundle, the person-information bundle, the realm bundle without the online realm, and its own `end_meeting` bundle.
- The flow streaming bundle and the realm bundle receive the turn's API key from `run_conversation_turn`, as the ruse_generator bundle does.

## Realms — a tools concern

- The online realm is coupled with its tools, the native `web_search` and the custom `web_fetch`, so the realm and its tools are present together or not at all.
- The dispatch of the coupled bundle serves `read_realm` and `web_fetch`.
- The meeting's realm bundle, `realm_tool_bundle`, carries every realm except the online realm.

## Flow streaming — a tools concern

- `flow_stream` takes a kind and a key, in four kinds: `manual`, `notebook_page`, `conversation`, and `web_page`.
- `manual` takes no key.
- `notebook_page` takes a page's title, read through the turn's write set so a page written earlier in the turn is seen.
- `conversation` takes a previous conversation's id, rendered as `conversation_history_read` renders it uncapped, without the frame line.
- `web_page` takes a URL, fetched by `fetch_web_page`, the fetch of the custom `web_fetch`, so its text is that tool's result text.
- With `enable_online_mode` off, `web_page` fetches nothing, and its result is the one sentence `Online mode is off.`, as an error.
- The result of `flow_stream` is the text, a blank line, and the koan as three lines, `no question`, `no task`, `.`, with nothing after the full stop.
- A text that cannot be read, a title that names no page, an id that names no conversation, a page that cannot be fetched, is said so in the result.

### The custom `web_fetch`

- The custom `web_fetch` is strict and takes one input, `url`.
- The dispatch of the custom `web_fetch` calls `fetch_web_page`, which makes one `call_model` request with the turn's API key, the fetch request: on the model of the conversation, handed in beside the API key, not on the default's, with the native `web_fetch` as its one tool, a text that asks for the page and holds the URL on a line of its own, and its own output cap, `fetch_web_page_max_tokens`.
- The fetch request thinks as the conversation turn does: it sends the thinking configuration of `otis_thinking_type` and the selected reasoning effort.
- `fetch_web_page` makes the fetch request for a URL that stands verbatim in the conversation so far, in the text of a user message or in a tool result, a native tool's result in the response that holds the call among them.
- For a URL that stands only in Otis's own text, or nowhere, no request is made, and the result is the one sentence `That URL is not in the conversation.`, as an error.
- The fetch request does not loop on `pause_turn`.
- The first `web_fetch_tool_result` block of the reply crosses the native tool seam, `interpret_web_fetch_tool_result`.
- A text source gives the page's header, a `Title:` line when the page has a title and a `URL:` line, then a blank line and the page text, whole.
- A text source whose text is empty, or whitespace alone, gives one sentence with the page's URL, `The page at '<URL>' could not be read: its text is empty.`, as an error.
- A PDF source gives the one sentence `PDF content detected.`, as an error.
- A fetch error gives one sentence for its error code, as an error.
- A reply without the block, a refused request, and a failed request each give one sentence that says the page was not fetched.
