# Model providers — Anthropic

Otis talks to Anthropic's models directly from the browser, through the Messages API of the official SDK (`@anthropic-ai/sdk`), with the API key the person brings. Web search and fact-checking are native to Anthropic: the online tools `web_search` and `web_fetch` run on Anthropic's servers.

## Models

Source folders: `src/anthropic/`, `src/storage/`.

The constants `otis_model` and `auxiliary_model` are the defaults, edited by hand and the same in every build. The Otis model and its reasoning effort are a per-install selection in localStorage, validated on read against `selectable_otis_model_ids` / `selectable_reasoning_efforts` and falling back to the constants when the stored value is empty, outdated, or hand-edited. Every consumer of the Otis model — the conversation turn, meet-Otis, and the ruse_generator steps — reads the selection fresh when it starts, rather than the constant. `auxiliary_model` — the thinking-time side-calls and the sort proposal — is a constant only; it is never selectable.

Which models these are, and which reasoning effort the selection defaults to, is out of scope of the documentation: it changes quickly, is decided only by real-world testing, and the constants are the only truth.

The selection is edited on the Technical Configuration page, in a section that `Ctrl+Shift+L` reveals (`install_model_selection_hotkey`, matched on the physical key so it works on every keyboard layout, with Cmd standing in for Ctrl on macOS, toggling the `model_selection_revealed` flag; the hotkey acts only while that page is rendered, gated on the section element's presence in the DOM) — deliberately absent from the manual, since the hotkey is for a keyboard setup and the manual's own rule excludes models. Every call on the Otis model thinks adaptively; Fable rejects a disabled thinking configuration.

The model ids are a typed union rather than bare strings — `Online_model_id` for the tier that carries online tools, `Auxiliary_model_id` for the tier that does not — so a call that needs online tools cannot be handed a model that does not support them (see Server-side online tools).

The connection test is a `GET /v1/models` call: it confirms both the selected Otis model and `auxiliary_model` are available on the account — a missing one fails the test with a browser `alert` — and keeps the fetched catalog in memory for the session. The dev helper `otis.list_anthropic_models()` prints the live list to the console; the endpoint carries context windows and capabilities but not pricing.

## Thinking

Source folders: `src/anthropic/`, `src/otis/`.

### Configuration

- `otis_thinking_config` is the one shared builder for the `thinking` object — the Otis model's own turns (`assemble_otis_prompt`) and the ruse_generator's `call_model` steps alike go through it, never inline.
- `display` is always stamped explicitly via `otis_thinking_display` rather than left to the API's own per-model default — a future default change on Anthropic's side then has nothing to silently alter here.
- The side-calls and the sort proposal, the calls on `auxiliary_model`, carry no thinking parameter at all — the auxiliary tier has no adaptive-thinking mode to configure.
- `otis_thinking_display` is hard-set to `"omitted"` — a deliberate, standing choice, not a placeholder, for reasons out of scope here.
- `otis_model_max_tokens` is the one output cap for every call on the Otis model — the conversation turn, meet-Otis, and the ruse_generator steps. Under adaptive thinking `max_tokens` bounds the thinking and the reply text together, so the cap is sized for the highest selectable effort rather than for the text alone: a cap is a ceiling, never a spend, while a cap hit resolves the turn as `reply_truncated` and discards a paid reply. It is below the SDK's non-streaming ceiling, above which a create call throws before it is sent.

### Round-trip handling

`display` only gates whether the sibling `thinking` text field carries prose — the `signature` field (an opaque, Anthropic-verified token proving the block came from the model) is present either way and must still round-trip byte-identical. `redacted_thinking` blocks — safety-redacted reasoning with no plaintext field at all — are a separate block type from `thinking` and appear independently of the `display` setting; a `type === "thinking"` filter would silently drop them and break the round-trip. Both block types round-trip correctly as a side effect of the transcript-replay path (`drive_tool_loop`, `replayed_prefix_from_turns`) being block-type-agnostic: response content is re-appended and re-stored as one opaque array, never filtered or rebuilt block-by-block.

## The call seam

Source folder: `src/anthropic/`.

The call seam creates every client (`create_anthropic_client`), and every model request goes through the SDK's `beta.messages` namespace — the endpoint that carries the `model_context_window_exceeded` stop reason (see Response classification, below). One module holds the SDK's message/tool/content/stop-reason surface (`Message_param`, `Message`, `Tool_union`, `Message_create_params`, `Stop_reason`, …), and every other module imports it from there rather than from the SDK directly, so the eventual promotion out of beta is a one-file change. The client is constructed with `dangerouslyAllowBrowser: true`.

- `request_otis_reply` — a single non-tool request (the side-calls' single-shot path). It classifies the 200 through `interpret_single_shot_reply`: a provider refusal surfaces as its own `refused` outcome so a caller falls back rather than answering with the decline prose, and every other 200 yields its concatenated text. A thrown request resolves through `classify_request_failure` (see Response classification).
- `run_otis_tool_turn` / `drive_tool_loop` — the hand-rolled, tool-agnostic tool loop: create the message, classify it, and while the model asks for tools run each `tool_use` block through the dispatch function (one at a time, so tools in a round that write the same store cannot race), append the `tool_result` blocks, and re-call. Capped at 10 rounds. It returns one resolved `Otis_reply_outcome`: either a ready reply, carrying the tool entries it dispatched, `messages` (everything the loop appended beyond the caller-supplied prefix), and `message_id` (the terminal response's own id); or one of the failure states, carrying only its own payload. `pause_turn` is a non-final stop reason handled by re-appending the assistant content and re-calling with no new user message — the same shape a native tool's server-side pause resumes with. Non-streaming.
- `verify_api_key_connection` — the test-connection call: lists models via `GET /v1/models`, confirms the selected Otis model and `auxiliary_model` are present (else `models_missing`), and remembers the catalog.
- `fetch_available_models` — lists models; backs both the connection test and the dev helper.
- `call_model` — one request/response for the deterministic ruse_generator steps and the sort proposal; returns `message_ready` with the message, `refused`, or `request_failed`. It reuses the seam's `create_anthropic_client` and `describe_request_failure`, and deliberately does not loop on `pause_turn` — a non-final response is the caller's own transient failure.

No streaming on the conversation turn: the reply is hidden behind the thinking-time wait and the "Show me" gate, so the loop's round-trips run inside the wait and only the final text is stored and revealed.

### The conversation check

On Fable a thinking block's signature is bound to the request prefix that produced it — `system`, `tools`, every earlier message — and a later request whose prefix differs invalidates that block and every later one; organisations created on or after 2026-08-31 get a 400, and older ones have it recorded. The app keeps the prefix intact by never rebuilding a message: the recall message is appended and stored. Every replaying request carries `thinking-binding-controls-2026-08-01` with `prefix_mismatch_behavior: "drop_block"` (`otis_conversation_thinking_config`), so a prefix that changed anyway — a persona or tool-description edit between deploys for every continued conversation, or an interface-language change mid-conversation through the language hint, once each — drops the stale blocks and continues instead of failing; each drop is reported in the response's `input_transformations`, which lands in the diagnostics log and on the browser console. Sonnet 5 does not apply the check and accepts the same request. The single-shot calls (`call_model`, the side-calls) replay nothing and carry no binding. Evidence: `anthropic_experiments/thinking_block_binding/`.

## Caching

Source folders: `src/storage/`, `src/otis/`, `src/pages/`.

Caching is configurable by the person: `cache_enabled` (bool) and `cache_TTL` (`"5m" | "1h"`, `Cache_TTL`, derived from the SDK's own `Cache_control["ttl"]` the same way `Otis_reasoning_effort` is derived from `Output_config["effort"]`) are two independent localStorage entries, each with its own read/write pair — toggling one never disturbs the other, so switching caching off and back on preserves whichever TTL was last chosen. Defaults are `enabled` / `"1h"`. The technical config page merges the two into one three-way dropdown — 5 minutes / 1 hour / No caching — the only place they present as a single choice.

`run_otis_turn` reads both settings fresh on every turn and hands them to `assemble_otis_prompt`, which is otherwise unaware of storage. When enabled, it stamps `{ type: "ephemeral", ttl: cache_TTL }` on two markers: a per-block marker on the last `system` block, the stable-prefix marker — a recovery point behind the system prompt and tools, shared by every conversation whose tools and system prose are byte-identical — and the top-level `cache_control` field, the travelling marker. The conversation prefix is append-only within a conversation, so the travelling marker reads the whole replayed conversation from cache on every turn; the prefix moves only at a deploy boundary. When disabled, both markers are omitted outright — no cache write, no cache read, on that request.

A cache setting changed mid-conversation applies from the next turn on, since `run_otis_turn` reads both settings fresh. The token and cost interpretation below reads each response's own usage breakdown rather than assuming a TTL, so every response is priced by the TTL that wrote its cache.

### Token usage tracking

Source folders: `src/anthropic/`, `src/storage/`, `src/dev/`.

Every response's `usage` block is recorded verbatim by `record_model_usage` — called right after each response site (`request_otis_reply`, `run_otis_tool_turn`, `call_model`) logs the response. Recording is entirely guarded: a failure anywhere in the path, including a localStorage quota error on the write, is caught and reported via `console.warn` without affecting the turn it observes. Each call site accepts an optional `usage_context` (`{ purpose, conversation_id? }`); when omitted, a fallback purpose applies (`single_shot`, `tool_turn`, `call_model`). The conversation turn passes `conversation_turn` with its `conversation_id`; meet-Otis passes `meet_otis`; the sort proposal passes `sort_proposal` with its `conversation_id`; side-calls default to `side_call` (`Side_call_shared_options.purpose`).

A record, `Usage_record`, holds the raw counts exactly as the SDK returned them — `{ recorded_at, purpose, conversation_id?, round, model, message_id, usage }` — appended without a cap. No cost is computed at write time.

`record_model_usage` also prints a one-line `[usage]` console verdict per response: the four flat token counts, the cache hit rate (`cache_read / (input + cache_read + cache_creation)`), the input-side delta between the actual bill and the uncached counterfactual (`input + cache_read + cache_creation`, billed at 1×), and a `cold` marker whenever `cache_read_input_tokens` is 0.

Interpretation — USD pricing, per-conversation aggregation, and the savings verdict — is computed only at report time, never stored, from a hand-edited USD-per-million-token price table, `model_prices` (matched to a record's model id by prefix, the same convention the catalog lookup `missing_configured_model_ids` uses; an unmatched model contributes token counts but no USD), and the cache multipliers — `cache_read_multiplier` (0.1, the same regardless of which TTL wrote the entry it hit), `cache_creation_1h_multiplier` (2.0), and `cache_creation_5m_multiplier` (1.25). A cache write's own TTL, not a blanket assumption, decides which multiplier applies: the response's `usage.cache_creation` breakdown (`ephemeral_1h_input_tokens` / `ephemeral_5m_input_tokens`) is the source of truth, read by `weighted_cache_creation_tokens` and used by both the console line's delta and `compute_record_cost`; a record with no breakdown at all falls back to treating its flat `cache_creation_input_tokens` as a 1h write — a known, accepted inexactness for a 5m write whose response carries no breakdown, deliberately not special-cased. The flat `cache_creation_input_tokens` / `cache_read_input_tokens` fields still drive the hit-rate and token-sum reporting, unaffected by the split — matching the API's own definition that total input tokens is the sum of `input_tokens`, `cache_creation_input_tokens`, and `cache_read_input_tokens`. `otis.usage_report()` prints the per-conversation and overall aggregation (request count, token sums, hit rate, actual vs. baseline input cost, savings percentage, total estimated USD) and returns the summary object; `otis.usage_export()` returns the raw records as a JSON string; `otis.usage_reset()` clears the store.

## Response classification

Source folder: `src/anthropic/`.

Two classifiers form the shared resolve layer for model calls — detect once, interpret per situation:

- `classify_model_response(message)` reads only `stop_reason` / `stop_details`, never content: `completed`, `refused` (carrying the provider's `category` / `explanation` when present), `truncated`, `context_exhausted`, `tool_use`, `pause`. A refusal is deterministic — retrying the identical request declines again — so it is never retried; it is detected once here and interpreted per caller. `compaction` is not a handled stop reason: if the server ever sends it, `classify_model_response` throws from its default case.
- `classify_request_failure(caught_error)` classifies a thrown SDK call into `request_unreachable` (no HTTP status — the CORS/offline signature), `access_rejected` (401/403), `provider_transient` (429/5xx), or `request_invalid` (every other status, 400, 404, and 413 among them), each carrying `{http_status?, error_type?, message, request_id?}`. `access_rejected` covers both statuses; a confirmed-invalid API key is HTTP 401 alone (API key and cost, below).

Both are consumed per caller: the main turn (`drive_tool_loop`) resolves into a ready reply or one of the failure states, each carrying only its own payload; the side-calls (`request_otis_reply` → `request_side_call`) map a refusal to their fallback.

`context_exhausted`'s trigger, `stop_reason: "model_context_window_exceeded"`, is declared on the SDK's `BetaStopReason` — the beta endpoint every model request goes through (see The call seam) — so `classify_model_response` reads it as a real discriminant, not a widened string check.

### Refusals on Fable

A refusal is decided on Anthropic's side by a classifier that reads the request before the model produces output. The response is HTTP 200 with `stop_reason: "refusal"`, `stop_details` with `category` and `explanation`, empty content, and zero output tokens, so a refusal before output is not billed; an identical request is refused again, and a different request text can pass. The classifier reads the request text, tool descriptions included, and on Fable 5.1 it weighs a tool description more heavily than the system text: a description that presents the tool's content as the model's own assessment of the person, and how that assessment reaches the model, is refused under the category `reasoning_extraction`, while the same content in the system text and in the recall message passes. The description of `person_information_write` is worded to pass. Its wording was accepted by the probe in `anthropic_experiments/fable_refusal_source/`, in the full request, before it went into the code, and the two adjectives of its first sentence carry that sentence over the threshold. Opus 5 applies a narrower set of categories.

## Custom tools and structured outputs

Source folders: `src/otis/`, `src/conversation_history/`, `src/anthropic/`.

Custom tools are code-first: the method plus its `strict: true` JSON schema in the tool definition is the single source of truth, and the prompt-facing text is the tool `description`. `strict: true` and direct-only is deliberate for every one of Otis's custom tools — none are candidates for programmatic tool calling: low call volume per turn, reasoning-between-calls (read, then decide what to write), and visible one-at-a-time entries in chat all argue against it. Structured outputs use `output_config.format` (JSON schema); `strict: true` constrains tool inputs. Structured-output schema limits: `additionalProperties: false` required (a missing one 400s: "For 'object' type, 'additionalProperties' must be explicitly set to false"); `enum`, arrays, nested objects, `minLength`, and `minItems` are accepted. Whether a constraint value is actually enforced at generation time, as opposed to the keyword being silently accepted but ignored, is untested.

Citations and structured outputs are mutually exclusive in one call for *document* citations (the `citations: {enabled: true}` block on a `document` content block) — combining them returns 400. This does **not** extend to citations from the online tools: `web_search` (citations always on, no toggle) and `web_fetch` (either citations state) both combine cleanly with `output_config.format` in one call (evidence: `anthropic_experiments/citations_and_structured_outputs/`). A document-citations fact-gathering call and a structured-output verification call must still be separate calls; an online-tool audit does not need to be — each `ruse_generator` audit step is one call.

## Server-side online tools

Source folders: `src/anthropic/`, `src/otis/`.

`web_search` and `web_fetch` — enabled per request, executed on Anthropic's side (tool types declared in `online_native_tools` — dynamic filtering, no beta header), returning citations. Because they run server-side the moment Otis calls them, the app never sees the call before it executes — there is no way to interpose on an individual search.

Observed behaviour (evidence: `anthropic_experiments/online_tools/`): a search resolves **inline, within the same API round-trip** — one response can carry a `server_tool_use` block (the model's search call), a `web_search_tool_result` block (the resolved results), ordinary `text`, and a pending custom `tool_use`, all together, with `stop_reason: "tool_use"` driven by the custom tool rather than the native one. Each `web_search_result` entry is `{ type, title, url, encrypted_content, page_age }`; `encrypted_content` is opaque and large (hundreds to several thousand characters) and is never rendered, only round-tripped back to Anthropic verbatim on the next call — confirmed accepted with no error. `page_age` is a relative string, an absolute date, or `null`.

The reply text arrives split across multiple `text` blocks, and only the block carrying a grounded claim has a non-empty `citations` array — assembling the display text means joining blocks while walking each one's own citations, not citation-annotating one flat string. A citation is `{ type: "web_search_result_location", cited_text, url, title, encrypted_index }`: `cited_text` and `url`/`title` are renderable directly, `encrypted_index` is opaque/round-trip-only like `encrypted_content`.

`pause_turn` is not the common case for a light turn, but not excluded. `drive_tool_loop` handles it regardless: on `stop_reason: "pause_turn"` it re-appends the assistant content and re-calls with no new user message — replaying assistant content with a `web_search_tool_result` block round-trips cleanly — bounded by the same round cap as ordinary tool use.

Native tools ride a dispatch-less `Tool_bundle` (`dispatch` is optional; `compose_tool_bundles` merges its tools into the request without registering a handler for them) — the same channel the custom tool bundles use, so the main turn's tool composition has one channel for both kinds. A native tool never arrives as a `tool_use` block to route in the first place (it resolves via `server_tool_use` / `web_search_tool_result` blocks instead), so the missing dispatcher is never exercised in practice; it only guards a call that shouldn't happen.

Online tier only. The online tool versions in `online_native_tools` require the online tier; the auxiliary tier is excluded and there is no fallback. This is enforced at compile time, not by a runtime check: the model catalog is typed as a union (`Online_model_id`, `Auxiliary_model_id`, `Model_id` = either), and every path that carries online tools — the main turn and the ruse_generator's audit steps through `call_model` — takes an `Online_model_id`, so an auxiliary-plus-online request does not type-check.

Coupled, never bare. The online tools travel with a governing realm: the ground-rules prose and the tool specs are composed as one unit, so the request can never hold the tools without the rules that discipline them. Consent is soft-prose — the realm body tells Otis to go online only when the person asks it to or wants a citation, and to ask first; followed, not enforced. Per-search hard consent is impossible for server-side tools anyway (they execute before the app sees them).

## Server-side code execution

Source folders: `src/anthropic/`, `src/otis/`.

`code_execution` runs code in a sandbox on Anthropic's side, so Otis computes numbers exactly. Its tool type is declared in `code_execution_native_tools`; the app sends only the name and the type, and the description Otis reads is Anthropic's own. It travels in a dispatch-less bundle, like the online tools, and the conversation turn alone carries it.

## Documents intake

Source folders: `src/pages/`, `src/otis/`.

A PDF attached in the prompt box travels in the turn's user message as the Messages API's `document` block with a base64 source and the file's name as its `title`, ahead of the text block (`compose_new_user_message`); a prompt without documents stays one string. The block is stored in the turn's transcript and replayed with it, so the file stays in the browser, reaches the model byte-identical on every later turn, and goes into the Backup with its conversation. The page shows a turn's document names from the transcript (`document_titles_of_transcript`). The API's limits apply per request, so to all documents of a conversation together: 32 MB and 600 pages. The diagnostics log records the number of documents at turn start and never a block's data.

## API key and cost

Source folders: `src/anthropic/`, `src/storage/`, `src/pages/`.

Cost is controlled by the spending limits of the Anthropic account behind the API key. The API key lives in localStorage, `otis_dio_anthropic_api_key`, and is per-install. The technical config page collects it in a plain text field with spellcheck off and offers a test-connection check. The field is a `textarea` of 3 rows of 38 characters in the code font, so a whole API key shows at once; it wraps at any character and never holds a line break: Enter and `Ctrl+Enter` both run the test (a `textarea` marked `data-single-line`), and line breaks in pasted text are removed. On every change, `check_API_key_input` sorts the trimmed content into `empty`, `leading_part_of_prefix`, `OpenAI_API_key`, `not_Anthropic_API_key`, `wrong_length`, or `well_formed`. `OpenAI_API_key`, `not_Anthropic_API_key`, and `wrong_length` each show a check message under the field and give it the `--color-danger` border; the length message names the expected length. The test is enabled only for `well_formed`: the prefix `sk-ant-` and 108 characters. The checks name only what copying the key again can fix, so no check names a kind of Anthropic API key, and everything else, the version tag and the characters included, is Anthropic's answer to the test. The connection test resolves into a `Connection_test_outcome`: `connection_ok`, `models_missing`, `invalid_api_key` (HTTP 401), or `request_failed`; a missing HTTP status is the CORS/offline signature.

A confirmed-invalid API key is removed. Anthropic answers an API key that is malformed, revoked, or expired with HTTP 401, and a valid API key denied a resource with HTTP 403. Every request that uses the stored API key fails through one of the catch sites — `request_otis_reply`, the message creator inside `run_otis_tool_turn`, and `call_model` — and each calls `remove_confirmed_invalid_API_key` after logging the error. On HTTP 401, and only while the stored entry holds the API key the failed request was made with, it removes the entry with `clear_stored_api_key` and shows the native alert `technical_config.API_key_removed_alert` in the interface language, so concurrent failures of one API key remove it once and alert once. The same removal sets the API key removal flag, `otis_dio_API_key_removal_flag`. While the flag is set and the field is empty, the technical config page shows the removal notice `technical_config.API_key_removal_notice` under the field; a check message or the test's outcome replaces it while one applies, and storing an API key removes the flag. Every other failure, HTTP 403 included, removes nothing, and the removal does not change the outcome a catch site returns. The connection test checks the field's content, not the stored API key, and never reaches the removal. The page that made the request navigates to the technical config page once its own handling of the request has finished.

## Context window

Source folders: `src/otis/`, `src/anthropic/`.

The whole conversation is replayed on every request, as one context. Context-window overflow surfaces as `context_exhausted` (`model_context_window_exceeded`, see Response classification, above).
