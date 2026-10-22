# documentation/platform/model_providers.md

The behaviours below are the ones `documentation/platform/model_providers.md` states, in its words.

## Shorthands

- The online tools are `web_search` and `web_fetch`.
- The side-calls and the sort proposal are the calls on `auxiliary_model`.
- The transcript-replay path is `drive_tool_loop` and `replayed_prefix_from_turns`.
- The tool loop is `run_otis_tool_turn` / `drive_tool_loop`, the hand-rolled, tool-agnostic tool loop.
- The prefix of a request is `system`, `tools`, and every earlier message.
- The stable-prefix marker is a per-block marker on the last `system` block, a recovery point behind the system prompt and tools, shared by every conversation whose tools and system prose are byte-identical.
- The travelling marker is the top-level `cache_control` field.
- The CORS/offline signature is a missing HTTP status.
- `well_formed` is the trimmed content that starts with the prefix `sk-ant-` and is longer than the prefix.
- A confirmed-invalid API key is HTTP 401 alone.
- The API key removal flag is `otis_dio_API_key_removal_flag`.

## Models

- Every call on the model of the conversation (the conversation turn, each `ruse_generator` step) runs on the model the conversation holds, not on the default's model, thinks adaptively with `display` stamped explicitly via `otis_thinking_display`, and has `otis_model_max_tokens` as its one output cap.
- Meet-Otis reads the default conversation settings fresh when it starts, thinks adaptively with `display` stamped explicitly via `otis_thinking_display`, and has `otis_model_max_tokens` as its one output cap.
- The side-calls and the sort proposal use `auxiliary_model`.
- The model ids are a typed union rather than bare strings: `Online_model_id` for the tier that carries online tools, `Auxiliary_model_id` for the tier that does not.
- A call that needs online tools cannot be handed a model that does not support them.

## Round-trip handling

- On the transcript-replay path, response content is re-appended as one opaque array, never filtered or rebuilt block-by-block.
- On the transcript-replay path, response content is re-stored as one opaque array, never filtered or rebuilt block-by-block.

## The call seam

- The call seam creates every client (`create_anthropic_client`).
- `interpret_single_shot_reply` yields the concatenated text for every other 200.
- The tool loop runs the `tool_use` blocks one at a time.
- The tool loop is capped at 10 rounds.
- A ready reply carries the tool entries it dispatched, `messages` (everything the loop appended beyond the caller-supplied prefix), and `message_id` (the terminal response's own id).

## The conversation check

- The app keeps the prefix intact by never rebuilding a message.
- The recall message is appended.
- The recall message is stored.
- A later write of the person information replaces the stored text whole.
- Every replaying request carries `thinking-binding-controls-2026-08-01` with `prefix_mismatch_behavior: "drop_block"` (`otis_conversation_thinking_config`).

## Caching

- Caching is configurable by the person.
- `run_otis_turn` reads both settings fresh on every turn.
- When caching is enabled, `assemble_otis_prompt` stamps `{ type: "ephemeral", ttl: cache_TTL }` on the stable-prefix marker and on the travelling marker.
- The conversation prefix moves only at a deploy boundary.
- When caching is disabled, there is no cache read on that request.

## Token usage tracking

- `record_model_usage` records every response's `usage` block verbatim.
- A failure anywhere in the recording path is caught and reported via `console.warn`.
- A recording failure does not affect the turn it observes.
- `request_otis_reply` accepts an optional `usage_context` (`{ purpose, conversation_id? }`).
- `run_otis_tool_turn` accepts an optional `usage_context` (`{ purpose, conversation_id? }`).
- `call_model` accepts an optional `usage_context` (`{ purpose, conversation_id? }`).
- When `usage_context` is omitted, `request_otis_reply` applies the fallback purpose `single_shot`.
- When `usage_context` is omitted, `run_otis_tool_turn` applies the fallback purpose `tool_turn`.
- When `usage_context` is omitted, `call_model` applies the fallback purpose `call_model`.
- The sort proposal passes `sort_proposal` with its `conversation_id`.
- Side-calls default to `side_call` (`Side_call_shared_options.purpose`).
- Records are appended without a cap.

## Response classification

- Two classifiers, `classify_model_response` and `classify_request_failure`, form the shared resolve layer for model calls.
- `classify_model_response(message)` answers one of `completed`, `refused`, `truncated`, `context_exhausted`, `tool_use`, `pause`.
- A refusal is never retried.
- If the server sends the stop reason `compaction`, `classify_model_response` throws from its default case.
- When the thrown error has no HTTP status (the CORS/offline signature), `classify_request_failure` answers `request_unreachable`.
- When the HTTP status is 401 or 403, `classify_request_failure` answers `access_rejected`.
- When the HTTP status is 429 or 5xx, `classify_request_failure` answers `provider_transient`.
- When the HTTP status is any other status, 400, 404, and 413 among them, `classify_request_failure` answers `request_invalid`, except a 400 whose message says the prompt is too long, which it answers with `context_exhausted`.
- The main turn (`drive_tool_loop`) resolves into a ready reply or one of the failure states, each carrying only its own payload.
- The side-calls (`request_otis_reply` → `request_side_call`) map a refusal to their fallback.

## Custom tools and structured outputs

- Every one of Otis's custom tools is `strict: true`.

## Server-side online tools

- On `stop_reason: "pause_turn"`, `drive_tool_loop` re-appends the assistant content and re-calls with no new user message.
- Replaying assistant content with a `web_search_tool_result` block round-trips cleanly.
- The `pause_turn` handling is bounded by the same round cap as ordinary tool use.
- The native `web_search` and the custom `web_fetch` travel in the realm's `Tool_bundle` beside `read_realm`.
- The online tools travel with a governing realm.
- The ground-rules prose and the tool specs are composed as one unit.
- A request never holds the online tools without the rules that discipline them.
- The native `web_fetch` is not in Otis's turn: it runs inside the app's own requests, the fetch request of the custom `web_fetch` and the ruse_generator's audit steps.
- No PDF source is passed on.

## API key and cost

- The API key lives in localStorage, `otis_dio_anthropic_api_key`.
- The API key is per-install.
- On every change, `check_API_key_input` sorts the trimmed content into `empty`, `leading_part_of_prefix`, `OpenAI_API_key`, `not_Anthropic_API_key`, or `well_formed`.
- The connection test resolves into a `Connection_test_outcome`: `connection_ok` when the catalog holds the default's model and `auxiliary_model`, `models_missing` with the exact `missing_model_ids` when either is not present, `invalid_api_key` on HTTP 401, and `request_failed` on any other HTTP failure.
- A confirmed-invalid API key is removed by `request_otis_reply`, by the message creator inside `run_otis_tool_turn`, and by `call_model`.
- On HTTP 401, and only while the stored entry holds the API key the failed request was made with, `remove_confirmed_invalid_API_key` removes the entry with `clear_stored_api_key` and shows the native alert `technical_config.API_key_removed_alert` in the interface language; every other failure, HTTP 403 included, removes nothing: the stored API key stays in place.
- The same removal that clears the stored entry also sets the API key removal flag, `otis_dio_API_key_removal_flag`.

## Context window

- The whole conversation is replayed on every request, as one context.
