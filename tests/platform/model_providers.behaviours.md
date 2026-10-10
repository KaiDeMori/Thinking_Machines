# documentation/platform/model_providers.md

The behaviours below are the ones `documentation/platform/model_providers.md` states, in its words.

## Shorthands

- The online tools are `web_search` and `web_fetch`.
- The side-calls and the sort proposal are the calls on `auxiliary_model`.
- The online tier is the tier that carries online tools (`Online_model_id`).
- The dev helper is `otis.list_anthropic_models()`.
- The transcript-replay path is `drive_tool_loop` and `replayed_prefix_from_turns`.
- The tool loop is `run_otis_tool_turn` / `drive_tool_loop`, the hand-rolled, tool-agnostic tool loop.
- The prefix of a request is `system`, `tools`, and every earlier message.
- The stale blocks are the thinking blocks that a later request with a differing prefix invalidates: that block and every later one.
- The stable-prefix marker is a per-block marker on the last `system` block, a recovery point behind the system prompt and tools, shared by every conversation whose tools and system prose are byte-identical.
- The travelling marker is the top-level `cache_control` field.
- The uncached counterfactual is `input + cache_read + cache_creation`, billed at 1×.
- Interpretation is USD pricing, per-conversation aggregation, and the savings verdict.
- The CORS/offline signature is a missing HTTP status.
- The classifier is the one that decides a refusal on Anthropic's side, by reading the request before the model produces output.
- A dispatch-less `Tool_bundle` is a `Tool_bundle` whose `dispatch` is optional and whose tools `compose_tool_bundles` merges into the request without registering a handler for them.
- The governing realm is the ground-rules prose and the tool specs, composed as one unit.
- The field is the plain text field in which the technical config page collects the API key.
- `well_formed` is the prefix `sk-ant-` and 108 characters.
- A confirmed-invalid API key is HTTP 401 alone.
- A catch site is one of `request_otis_reply`, the message creator inside `run_otis_tool_turn`, and `call_model`.
- The API key removal flag is `otis_dio_API_key_removal_flag`.

## Model providers — Anthropic

- Otis talks to Anthropic's models directly from the browser.
- Otis talks to Anthropic's models through the Messages API of the official SDK (`@anthropic-ai/sdk`).
- Otis uses the API key the person brings.
- Web search and fact-checking are native to Anthropic: the online tools `web_search` and `web_fetch` run on Anthropic's servers.

## Models

- The constants `otis_model` and `auxiliary_model` are the defaults.
- The constants `otis_model` and `auxiliary_model` are the same in every build.
- The Otis model and its reasoning effort are a per-install selection in localStorage.
- The stored Otis model is validated on read against `selectable_otis_model_ids`.
- The stored reasoning effort is validated on read against `selectable_reasoning_efforts`.
- When the stored Otis model is empty, outdated, or hand-edited, the read falls back to the constants.
- When the stored reasoning effort is empty, outdated, or hand-edited, the read falls back to the constants.
- The conversation turn reads the Otis model selection fresh when it starts, rather than the constant.
- meet-Otis reads the Otis model selection fresh when it starts, rather than the constant.
- Each `ruse_generator` step reads the Otis model selection fresh when it starts, rather than the constant.
- `auxiliary_model` is a constant only and is never selectable.
- The side-calls and the sort proposal use `auxiliary_model`.
- The selection is edited on the technical config page, in a section that `Ctrl+Shift+L` reveals.
- `install_model_selection_hotkey` toggles the `model_selection_revealed` flag.
- `install_model_selection_hotkey` is matched on the physical key, so it works on every keyboard layout.
- On macOS, Cmd stands in for Ctrl in `install_model_selection_hotkey`.
- `install_model_selection_hotkey` acts only while the technical config page is rendered, gated on the section element's presence in the DOM.
- Every call on the Otis model thinks adaptively.
- The model ids are a typed union rather than bare strings: `Online_model_id` for the tier that carries online tools, `Auxiliary_model_id` for the tier that does not.
- A call that needs online tools cannot be handed a model that does not support them.
- The connection test is a `GET /v1/models` call.
- The connection test confirms that both the selected Otis model and `auxiliary_model` are available on the account.
- When the selected Otis model or `auxiliary_model` is missing from the account, the connection test fails with a browser `alert`.
- The connection test keeps the fetched catalog in memory for the session.
- The dev helper `otis.list_anthropic_models()` prints the live list to the console.

## Configuration

- `otis_thinking_config` is the one shared builder for the `thinking` object.
- The Otis model's own turns (`assemble_otis_prompt`) build the `thinking` object through `otis_thinking_config`, never inline.
- The `ruse_generator`'s `call_model` steps build the `thinking` object through `otis_thinking_config`, never inline.
- `display` is always stamped explicitly via `otis_thinking_display`, rather than left to the API's own per-model default.
- `otis_thinking_display` is hard-set to `"omitted"`.
- `otis_model_max_tokens` is the one output cap for the conversation turn.
- `otis_model_max_tokens` is the one output cap for meet-Otis.
- `otis_model_max_tokens` is the one output cap for the `ruse_generator` steps.
- `otis_model_max_tokens` is sized for the highest selectable effort rather than for the text alone.
- When a cap is hit, the turn resolves as `reply_truncated`.
- When a cap is hit, a paid reply is discarded.
- `otis_model_max_tokens` is below the SDK's non-streaming ceiling.

## Round-trip handling

- The `signature` field of a thinking block round-trips byte-identical, whatever the `display` setting.
- `thinking` blocks round-trip correctly.
- `redacted_thinking` blocks round-trip correctly.
- The transcript-replay path (`drive_tool_loop`, `replayed_prefix_from_turns`) is block-type-agnostic.
- On the transcript-replay path, response content is re-appended as one opaque array, never filtered or rebuilt block-by-block.
- On the transcript-replay path, response content is re-stored as one opaque array, never filtered or rebuilt block-by-block.

## The call seam

- The call seam creates every client (`create_anthropic_client`).
- Every model request goes through the SDK's `beta.messages` namespace.
- One module holds the SDK's message/tool/content/stop-reason surface (`Message_param`, `Message`, `Tool_union`, `Message_create_params`, `Stop_reason`, …).
- Every other module imports that surface from that module rather than from the SDK directly.
- The client is constructed with `dangerouslyAllowBrowser: true`.
- `request_otis_reply` is a single non-tool request, the side-calls' single-shot path.
- `request_otis_reply` classifies the 200 through `interpret_single_shot_reply`.
- `interpret_single_shot_reply` surfaces a provider refusal as its own `refused` outcome, so a caller falls back rather than answering with the decline prose.
- `interpret_single_shot_reply` yields the concatenated text for every other 200.
- In `request_otis_reply`, a thrown request resolves through `classify_request_failure`.
- The tool loop creates the message.
- The tool loop classifies the message.
- While the model asks for tools, the tool loop runs each `tool_use` block through the dispatch function.
- The tool loop runs the `tool_use` blocks one at a time.
- The tool loop appends the `tool_result` blocks.
- The tool loop re-calls after appending the `tool_result` blocks.
- The tool loop is capped at 10 rounds.
- The tool loop returns one resolved `Otis_reply_outcome`.
- A ready reply carries the tool entries it dispatched.
- A ready reply carries `messages`, everything the loop appended beyond the caller-supplied prefix.
- A ready reply carries `message_id`, the terminal response's own id.
- A failure state carries only its own payload.
- On `pause_turn`, a non-final stop reason, the tool loop re-appends the assistant content and re-calls with no new user message.
- The tool loop is non-streaming.
- `verify_api_key_connection` is the test-connection call.
- `verify_api_key_connection` lists models via `GET /v1/models`.
- `verify_api_key_connection` confirms the selected Otis model and `auxiliary_model` are present.
- When the selected Otis model or `auxiliary_model` is not present, `verify_api_key_connection` answers `models_missing`.
- `verify_api_key_connection` remembers the catalog.
- `fetch_available_models` lists models.
- `fetch_available_models` backs the connection test.
- `fetch_available_models` backs the dev helper.
- `call_model` is one request/response for the deterministic `ruse_generator` steps and the sort proposal.
- `call_model` returns `message_ready` with the message, `refused`, or `request_failed`.
- `call_model` reuses the seam's `create_anthropic_client`.
- `call_model` reuses the seam's `describe_request_failure`.
- `call_model` does not loop on `pause_turn`: a non-final response is the caller's own transient failure.
- The reply is hidden behind the thinking-time wait and the "Show me" gate.
- The tool loop's round-trips run inside the thinking-time wait.
- Only the final text is stored.
- Only the final text is revealed.

## The conversation check

- The app keeps the prefix intact by never rebuilding a message.
- The recall message is appended.
- The recall message is stored.
- Every replaying request carries `thinking-binding-controls-2026-08-01` with `prefix_mismatch_behavior: "drop_block"` (`otis_conversation_thinking_config`).
- After a persona or tool-description edit between deploys, every continued conversation drops its stale blocks once and continues instead of failing.
- After an interface-language change mid-conversation through the language hint, the conversation drops its stale blocks once and continues instead of failing.
- The response's `input_transformations`, which reports each drop, is recorded in the diagnostics log.
- The response's `input_transformations`, which reports each drop, appears on the browser console.

## Caching

- Caching is configurable by the person.
- `cache_enabled` (bool) and `cache_TTL` (`"5m" | "1h"`, `Cache_TTL`) are two independent localStorage entries.
- `cache_enabled` has its own read/write pair.
- `cache_TTL` has its own read/write pair.
- `Cache_TTL` is derived from the SDK's own `Cache_control["ttl"]`.
- `Otis_reasoning_effort` is derived from `Output_config["effort"]`.
- Changing `cache_enabled` leaves `cache_TTL` unchanged.
- Changing `cache_TTL` leaves `cache_enabled` unchanged.
- Switching caching off and back on preserves whichever TTL was last chosen.
- The default of `cache_enabled` is `enabled`.
- The default of `cache_TTL` is `"1h"`.
- The technical config page merges the two entries into one three-way dropdown — 5 minutes / 1 hour / No caching — the only place they present as a single choice.
- `run_otis_turn` reads both settings fresh on every turn.
- `run_otis_turn` hands both settings to `assemble_otis_prompt`.
- When caching is enabled, `assemble_otis_prompt` stamps `{ type: "ephemeral", ttl: cache_TTL }` on the stable-prefix marker.
- When caching is enabled, `assemble_otis_prompt` stamps `{ type: "ephemeral", ttl: cache_TTL }` on the travelling marker.
- The conversation prefix is append-only within a conversation.
- The travelling marker reads the whole replayed conversation from cache on every turn.
- The conversation prefix moves only at a deploy boundary.
- When caching is disabled, both markers are omitted outright.
- When caching is disabled, there is no cache write on that request.
- When caching is disabled, there is no cache read on that request.
- A cache setting changed mid-conversation applies from the next turn on.
- The token and cost interpretation reads each response's own usage breakdown rather than assuming a TTL.
- Every response is priced by the TTL that wrote its cache.

## Token usage tracking

- `record_model_usage` records every response's `usage` block verbatim.
- `request_otis_reply` calls `record_model_usage` right after it logs the response.
- `run_otis_tool_turn` calls `record_model_usage` right after it logs the response.
- `call_model` calls `record_model_usage` right after it logs the response.
- A failure anywhere in the recording path is caught and reported via `console.warn`.
- A localStorage quota error on the write is caught and reported via `console.warn`.
- A recording failure does not affect the turn it observes.
- `request_otis_reply` accepts an optional `usage_context` (`{ purpose, conversation_id? }`).
- `run_otis_tool_turn` accepts an optional `usage_context` (`{ purpose, conversation_id? }`).
- `call_model` accepts an optional `usage_context` (`{ purpose, conversation_id? }`).
- When `usage_context` is omitted, `request_otis_reply` applies the fallback purpose `single_shot`.
- When `usage_context` is omitted, `run_otis_tool_turn` applies the fallback purpose `tool_turn`.
- When `usage_context` is omitted, `call_model` applies the fallback purpose `call_model`.
- The conversation turn passes `conversation_turn` with its `conversation_id`.
- meet-Otis passes `meet_otis`.
- The sort proposal passes `sort_proposal` with its `conversation_id`.
- The side-calls default to `side_call` (`Side_call_shared_options.purpose`).
- A record, `Usage_record`, holds the raw counts exactly as the SDK returned them.
- A `Usage_record` has the fields `{ recorded_at, purpose, conversation_id?, round, model, message_id, usage }`.
- Records are appended without a cap.
- `record_model_usage` prints a one-line `[usage]` console verdict per response.
- The `[usage]` console verdict shows the four flat token counts.
- The `[usage]` console verdict shows the cache hit rate (`cache_read / (input + cache_read + cache_creation)`).
- The `[usage]` console verdict shows the input-side delta between the actual bill and the uncached counterfactual.
- The `[usage]` console verdict shows a `cold` marker whenever `cache_read_input_tokens` is 0.
- Interpretation is computed only at report time and is never stored.
- Interpretation is computed from `model_prices`, a USD-per-million-token price table, and the cache multipliers.
- `model_prices` is matched to a record's model id by prefix, the same convention the catalog lookup `missing_configured_model_ids` uses.
- The catalog lookup `missing_configured_model_ids` matches model ids by prefix.
- A model that `model_prices` does not match contributes token counts but no USD.
- `cache_read_multiplier` is 0.1, the same regardless of which TTL wrote the entry it hit.
- `cache_creation_1h_multiplier` is 2.0.
- `cache_creation_5m_multiplier` is 1.25.
- A cache write's own TTL, not a blanket assumption, decides which multiplier applies.
- The response's `usage.cache_creation` breakdown (`ephemeral_1h_input_tokens` / `ephemeral_5m_input_tokens`) is the source of truth for a cache write's TTL.
- `weighted_cache_creation_tokens` reads the `usage.cache_creation` breakdown.
- The `[usage]` console verdict's delta uses the `usage.cache_creation` breakdown.
- `compute_record_cost` uses the `usage.cache_creation` breakdown.
- When a record has no breakdown at all, its flat `cache_creation_input_tokens` is treated as a 1h write.
- The flat `cache_creation_input_tokens` / `cache_read_input_tokens` fields still drive the hit-rate reporting, unaffected by the split.
- The flat `cache_creation_input_tokens` / `cache_read_input_tokens` fields still drive the token-sum reporting, unaffected by the split.
- The token-sum reporting totals input tokens as the sum of `input_tokens`, `cache_creation_input_tokens`, and `cache_read_input_tokens`.
- `otis.usage_report()` prints the per-conversation and overall aggregation (request count, token sums, hit rate, actual vs. baseline input cost, savings percentage, total estimated USD).
- `otis.usage_report()` returns the summary object.
- `otis.usage_export()` returns the raw records as a JSON string.
- `otis.usage_reset()` clears the store.

## Response classification

- Two classifiers, `classify_model_response` and `classify_request_failure`, form the shared resolve layer for model calls.
- `classify_model_response(message)` reads only `stop_reason` / `stop_details`, never content.
- `classify_model_response(message)` answers one of `completed`, `refused`, `truncated`, `context_exhausted`, `tool_use`, `pause`.
- When the response has `stop_reason: "refusal"`, `classify_model_response` answers `refused`.
- `refused` carries the provider's `category` / `explanation` when present.
- A refusal is never retried.
- A refusal is detected once in `classify_model_response` and interpreted per caller.
- If the server sends the stop reason `compaction`, `classify_model_response` throws from its default case.
- `classify_request_failure(caught_error)` classifies a thrown SDK call into `request_unreachable`, `access_rejected`, `provider_transient`, or `request_invalid`.
- When the thrown error has no HTTP status (the CORS/offline signature), `classify_request_failure` answers `request_unreachable`.
- When the HTTP status is 401 or 403, `classify_request_failure` answers `access_rejected`.
- When the HTTP status is 429 or 5xx, `classify_request_failure` answers `provider_transient`.
- When the HTTP status is any other status, 400, 404, and 413 among them, `classify_request_failure` answers `request_invalid`.
- Each classification of `classify_request_failure` carries `{http_status?, error_type?, message, request_id?}`.
- The main turn (`drive_tool_loop`) resolves into a ready reply or one of the failure states, each carrying only its own payload.
- The side-calls (`request_otis_reply` → `request_side_call`) map a refusal to their fallback.
- When `stop_reason` is `"model_context_window_exceeded"`, `classify_model_response` answers `context_exhausted`.
- `classify_model_response` reads `stop_reason: "model_context_window_exceeded"` as a real discriminant, not a widened string check.

## Refusals on Fable

- The description of `person_information_write` is worded to pass the classifier.

## Custom tools and structured outputs

- Custom tools are code-first: the method plus its `strict: true` JSON schema in the tool definition is the single source of truth.
- The prompt-facing text of a custom tool is the tool `description`.
- Every one of Otis's custom tools is `strict: true`.
- Every one of Otis's custom tools is direct-only.
- Structured outputs use `output_config.format` (JSON schema).
- `strict: true` constrains tool inputs.
- Structured-output schemas require `additionalProperties: false`.
- A document-citations fact-gathering call and a structured-output verification call are separate calls.
- Each `ruse_generator` audit step is one call.

## Server-side online tools

- `web_search` and `web_fetch` are enabled per request.
- `web_search` and `web_fetch` are executed on Anthropic's side.
- The tool types of `web_search` and `web_fetch` are declared in `online_native_tools`, with dynamic filtering.
- `web_search` and `web_fetch` return citations.
- `encrypted_content` of a `web_search_result` entry is round-tripped back to Anthropic verbatim on the next call.
- `encrypted_content` is never rendered.
- Assembling the display text joins the `text` blocks while iterating over each block's own citations, and does not citation-annotate one flat string.
- `encrypted_index` of a citation is opaque and round-trip-only, like `encrypted_content`.
- On `stop_reason: "pause_turn"`, `drive_tool_loop` re-appends the assistant content and re-calls with no new user message.
- Replaying assistant content with a `web_search_tool_result` block round-trips cleanly.
- The `pause_turn` handling is bounded by the same round cap as ordinary tool use.
- Native tools are carried in a dispatch-less `Tool_bundle`.
- In a `Tool_bundle`, `dispatch` is optional.
- `compose_tool_bundles` merges the tools of a dispatch-less `Tool_bundle` into the request without registering a handler for them.
- Native tools use the same channel the custom tool bundles use, so the main turn's tool composition has one channel for both kinds.
- A native tool never arrives as a `tool_use` block to route; it resolves via `server_tool_use` / `web_search_tool_result` blocks instead.
- The online tool versions in `online_native_tools` require the online tier.
- The online-tier requirement is enforced at compile time, not by a runtime check.
- The model catalog is typed as a union (`Online_model_id`, `Auxiliary_model_id`, `Model_id` = either).
- In the main turn, every path that carries online tools takes an `Online_model_id`.
- In the `ruse_generator`'s audit steps through `call_model`, every path that carries online tools takes an `Online_model_id`.
- An auxiliary-plus-online request does not type-check.
- The online tools are carried with a governing realm.
- The ground-rules prose and the tool specs are composed as one unit.
- A request never holds the online tools without the rules that discipline them.
- Consent is soft-prose: the realm body tells Otis to go online only when the person asks it to or wants a citation.
- The realm body tells Otis to ask first.

## Server-side code execution

- `code_execution` runs code in a sandbox on Anthropic's side, so Otis computes numbers exactly.
- The tool type of `code_execution` is declared in `code_execution_native_tools`.
- The app sends only the name and the type of `code_execution`.
- The description Otis reads for `code_execution` is Anthropic's own.
- `code_execution` is carried in a dispatch-less bundle, like the online tools.
- The conversation turn alone carries `code_execution`.

## Documents intake

- A PDF attached in the prompt box is carried in the turn's user message as the Messages API's `document` block (`compose_new_user_message`).
- The `document` block has a base64 source.
- The `document` block has the file's name as its `title`.
- The `document` block comes ahead of the text block.
- A prompt without documents stays one string.
- The `document` block is stored in the turn's transcript.
- The `document` block is replayed with the turn's transcript.
- The file stays in the browser.
- The file reaches the model byte-identical on every later turn.
- The file goes into the Backup with its conversation.
- The page shows a turn's document names from the transcript (`document_titles_of_transcript`).
- The API's limits of 32 MB and 600 pages apply per request, and so to all documents of a conversation together.
- The diagnostics log records the number of documents at turn start.
- The diagnostics log never records a block's data.

## API key and cost

- Cost is controlled by the spending limits of the Anthropic account behind the API key.
- The API key lives in localStorage, `otis_dio_anthropic_api_key`.
- The API key is per-install.
- The technical config page collects the API key in a plain text field.
- The field has spellcheck off.
- The technical config page offers a test-connection check.
- The field is a `textarea` of 3 rows of 38 characters.
- The field is set in the code font.
- A whole API key shows at once in the field.
- The field wraps at any character.
- The field never holds a line break.
- Enter in the field runs the connection test.
- `Ctrl+Enter` in the field runs the connection test.
- The `textarea` is marked `data-single-line`.
- Line breaks in pasted text are removed.
- On every change, `check_API_key_input` sorts the trimmed content into `empty`, `leading_part_of_prefix`, `OpenAI_API_key`, `not_Anthropic_API_key`, `wrong_length`, or `well_formed`.
- `OpenAI_API_key` shows a check message under the field.
- `not_Anthropic_API_key` shows a check message under the field.
- `wrong_length` shows a check message under the field.
- `OpenAI_API_key` gives the field the `--color-danger` border.
- `not_Anthropic_API_key` gives the field the `--color-danger` border.
- `wrong_length` gives the field the `--color-danger` border.
- The length message names the expected length.
- The connection test is enabled only for `well_formed`.
- The checks name only what copying the key again can fix.
- Everything else, the version tag and the characters included, is Anthropic's answer to the connection test.
- The connection test resolves into a `Connection_test_outcome`: `connection_ok`, `models_missing`, `invalid_api_key`, or `request_failed`.
- The connection test resolves into `invalid_api_key` on HTTP 401.
- A confirmed-invalid API key is removed.
- `request_otis_reply` calls `remove_confirmed_invalid_API_key` after logging the error.
- The message creator inside `run_otis_tool_turn` calls `remove_confirmed_invalid_API_key` after logging the error.
- `call_model` calls `remove_confirmed_invalid_API_key` after logging the error.
- On HTTP 401, and only while the stored entry holds the API key the failed request was made with, `remove_confirmed_invalid_API_key` removes the entry with `clear_stored_api_key`.
- On HTTP 401, and only while the stored entry holds the API key the failed request was made with, `remove_confirmed_invalid_API_key` shows the native alert `technical_config.API_key_removed_alert` in the interface language.
- Concurrent failures of one API key remove it once.
- Concurrent failures of one API key alert once.
- The same removal that clears the stored entry also sets the API key removal flag, `otis_dio_API_key_removal_flag`.
- While the API key removal flag is set and the field is empty, the technical config page shows the removal notice `technical_config.API_key_removal_notice` under the field.
- A check message replaces the removal notice while one applies.
- The connection test's outcome replaces the removal notice while one applies.
- Storing an API key removes the API key removal flag.
- Every other failure, HTTP 403 included, removes nothing: the stored API key stays in place.
- A catch site returns the same outcome with or without the removal of the stored API key.
- The connection test checks the field's content, not the stored API key.
- The connection test never reaches the removal of the stored API key.
- The page that made the request navigates to the technical config page once its own handling of the request has finished.

## Context window

- The whole conversation is replayed on every request, as one context.
- Context-window overflow surfaces as `context_exhausted` (`model_context_window_exceeded`).
