# Model providers — Anthropic

How Otis talks to a model, which models are used, and how the key is configured. Otis is built directly on the Anthropic Messages API via the official SDK (`@anthropic-ai/sdk`), used browser-direct. Web search and fact-checking are native to Anthropic (server-side `web_search` / `web_fetch` / citations), which is the reason for choosing it.

## Models

Two constants in `src/anthropic/anthropic_models.ts` select every model, edited by hand — there is no environment detection and no automatic switching:

- `otis_model` — the main conversation turn and onboarding (the meet-Otis turn).
- `auxiliary_model` — the API-key connection test and the quick thinking-time side-calls.

Which models these are, and which reasoning effort `otis_model` runs with, is out of scope of the documentation: it changes quickly, is decided only by real-world testing, and the constants are the only truth. The standing rule during development is low-cost, low-reasoning models.

The model ids are a typed union rather than bare strings — `Online_model_id` for the tier that carries online tools, `Auxiliary_model_id` for the tier that does not — so a call that needs online tools cannot be handed a model that does not support them (see Server-side online tools).

The connection test is a `GET /v1/models` call: it confirms both `otis_model` and `auxiliary_model` are available on the account — a missing one fails the test with a browser `alert` — and keeps the fetched catalog in memory for the session. Nothing is persisted (no store holds a model catalog). The dev helper `otis.list_anthropic_models()` prints the live list to the console; the endpoint carries context windows and capabilities but not pricing.

## Thinking

### Configuration

- `otis_thinking_config` (`anthropic_models.ts`) is the one shared builder for the `thinking` object — otis_model's own turns (`otis_prompt_assembler.ts`) and the ruse_generator's `call_model` steps (`ruse_generator_flow.ts`) alike go through it, never inline.
- `otis_thinking_type` selects `"adaptive"` or `"disabled"`.
- `display` only applies alongside `"adaptive"`, and is always stamped explicitly via `otis_thinking_display` rather than left to the API's own per-model default — a future default change on Anthropic's side then has nothing to silently alter here.
- The auxiliary-tier side-calls (`side_call.ts`, `call_model.ts`'s auxiliary-model branch) carry no thinking parameter at all — that tier has no adaptive-thinking mode to configure.
- `otis_thinking_display` is hard-set to `"omitted"` — a deliberate, standing choice, not a placeholder, for reasons out of scope here.

### Round-trip handling

`display` only gates whether the sibling `thinking` text field carries prose — the `signature` field (an opaque, Anthropic-verified token proving the block came from the model) is present either way and must still round-trip byte-identical. `redacted_thinking` blocks — safety-redacted reasoning with no plaintext field at all — are a separate block type from `thinking` and appear independently of the `display` setting; a `type === "thinking"` filter would silently drop them and break the round-trip. Both block types already round-trip correctly as a side effect of the transcript-replay path (`drive_tool_loop`, `replayed_prefix_from_turns`) being block-type-agnostic: response content is re-appended and re-stored as one opaque array, never filtered or rebuilt block-by-block.

## The call seam

`src/anthropic/anthropic_client_seam.ts` owns every call, through the SDK's `beta.messages` namespace — the endpoint that carries the `model_context_window_exceeded` stop reason (see Response classification, below). `src/anthropic/anthropic_types.ts` is the one seam every other module imports the message/tool/content/stop-reason surface from (`Message_param`, `Message`, `Tool_union`, `Message_create_params`, `Stop_reason`, …) rather than from the SDK directly, so the eventual promotion out of beta is a one-file change. The client is constructed with `dangerouslyAllowBrowser: true`.

- `request_otis_reply` — a single non-tool request (the side-calls' single-shot path). It classifies the 200 through `interpret_single_shot_reply`: a provider refusal surfaces as its own `refused` outcome so a caller falls back rather than answering with the decline prose, and every other 200 yields its concatenated text. A thrown request resolves through `classify_request_failure` (see Response classification).
- `run_otis_tool_turn` / `drive_tool_loop` — the hand-rolled, tool-agnostic tool loop: create the message, classify it, and while the model asks for tools run each `tool_use` block through the dispatch function (one at a time, so tools in a round that write the same store cannot race), append the `tool_result` blocks, and re-call. Capped at 10 rounds. It returns one resolved `Otis_reply_outcome` — a ready reply or one of the failure states — carrying the tool entries dispatched so far, plus `messages`: everything the loop appended beyond the caller-supplied prefix, and `message_id`: the terminal response's own id (`null` when no response came back at all). `pause_turn` is a non-final stop reason handled by re-appending the assistant content and re-calling with no new user message — the same shape a native tool's server-side pause resumes with. Non-streaming.
- `verify_api_key_connection` — the test-connection call: lists models via `GET /v1/models`, confirms `otis_model` and `auxiliary_model` are present (else `models_missing`), and remembers the catalog.
- `fetch_available_models` — lists models; backs both the connection test and the dev helper.
- `call_model` (`src/anthropic/call_model.ts`, beside `side_call`) — one request/response for the deterministic ruse_generator steps; returns the full `Anthropic.Message`, or `refused`, or `request_failed`. It reuses the seam's `create_anthropic_client` and `describe_request_failure`, and deliberately does not loop on `pause_turn` — a non-final response is the caller's own transient failure.

No streaming on the conversation turn: the reply is hidden behind the thinking-time wait and the "Show me" gate, so the loop's round-trips run inside the wait and only the final text is stored and revealed.

## Caching

Caching is user-configurable: `cache_enabled` (bool) and `cache_TTL` (`"5m" | "1h"`, `Cache_TTL` in `src/storage/technical_config_storage.ts`, derived from the SDK's own `Cache_control["ttl"]` the same way `Otis_reasoning_effort` is derived from `Output_config["effort"]`) are two independent localStorage entries, each with its own read/write pair — toggling one never disturbs the other, so switching caching off and back on preserves whichever TTL was last chosen. Defaults are `enabled` / `"1h"`. The technical config page merges the two into one three-way dropdown — 5 minutes / 1 hour / No caching — the only place they present as a single choice.

`run_otis_turn` (`src/otis/run_otis_turn.ts`) reads both settings fresh on every turn and hands them to `assemble_otis_prompt` (`src/otis/otis_prompt_assembler.ts`), which is otherwise unaware of storage. When enabled, it stamps `{ type: "ephemeral", ttl: cache_TTL }` on two markers: a per-block marker on the last `system` block, the stable-prefix marker — a recovery point behind the system prompt and tools, shared by every conversation whose tools and system prose are byte-identical — and the top-level `cache_control` field, the travelling marker; the API places it on the last cacheable block of the request, so the next request reads the whole conversation from cache. Keeping that prefix stable — what moves it, and how rarely — is a prompt-composition concern (`otis/prompt_composition.md`). When disabled, both markers are omitted outright — no cache write, no cache read, on that request.

Cache config is assumed, but not enforced, to stay fixed for the lifetime of a conversation — changing it mid-chat is a user footgun the app does not guard against, since the token/cost interpretation below reads each response's own usage breakdown rather than assuming a TTL, but reasoning about a conversation's cache behaviour as a whole gets confusing if the setting moved underneath it.

No `context_management` is sent. If a conversation ever genuinely needs server-side trimming, that is a design decision to make then; nothing is scheduled.

### Token usage tracking

Every response's `usage` block is recorded verbatim, at the seam, by `record_model_usage` (`src/anthropic/record_model_usage.ts`) — called right after each of the three response sites (`request_otis_reply`, `run_otis_tool_turn`, `call_model`) logs the response. Recording is entirely guarded: a failure anywhere in the path, including a localStorage quota error on the write, is caught and reported via `console.warn` without affecting the turn it observes. Each call site accepts an optional `usage_context` (`{ purpose, conversation_id? }`); when omitted, a fallback purpose applies (`single_shot`, `tool_turn`, `call_model`). The conversation turn passes `conversation_turn` with its `conversation_id`; meet-Otis passes `meet_otis`; the sort proposal passes `sort_proposal` with its `conversation_id` (`src/conversation_history/sort_proposal.ts`); side-calls default to `side_call` (`Side_call_shared_options.purpose`).

A record (`src/storage/usage_records_store.ts`) holds the raw counts exactly as the SDK returned them — `{ recorded_at, purpose, conversation_id?, round, model, message_id, usage }` — appended without a cap. No cost is computed at write time.

`record_model_usage` also prints a one-line `[usage]` console verdict per response: the four flat token counts, the cache hit rate (`cache_read / (input + cache_read + cache_creation)`), the input-side delta between the actual bill and the uncached counterfactual (`input + cache_read + cache_creation`, billed at 1×), and a `cold` marker whenever `cache_read_input_tokens` is 0.

Interpretation — USD pricing, per-conversation aggregation, and the savings verdict — is computed only at report time, never stored: `src/anthropic/usage_analysis.ts` holds a hand-edited USD-per-million-token price table (matched to a record's model id by prefix, the same convention `anthropic_models.ts` uses for catalog lookups; an unmatched model contributes token counts but no USD) plus three multipliers — `cache_read_multiplier` (0.1, the same regardless of which TTL wrote the entry it hit), `cache_creation_1h_multiplier` (2.0), and `cache_creation_5m_multiplier` (1.25). A cache write's own TTL, not a blanket assumption, decides which multiplier applies: the response's `usage.cache_creation` breakdown (`ephemeral_1h_input_tokens` / `ephemeral_5m_input_tokens`) is the source of truth, read by `weighted_cache_creation_tokens` and used by both the console line's delta and `compute_record_cost`; a record with no breakdown at all falls back to treating its flat `cache_creation_input_tokens` as a 1h write — a known, accepted inexactness for a 5m write whose response carries no breakdown, deliberately not special-cased. The flat `cache_creation_input_tokens` / `cache_read_input_tokens` fields still drive the hit-rate and token-sum reporting, unaffected by the split — matching the API's own definition that total input tokens is the sum of `input_tokens`, `cache_creation_input_tokens`, and `cache_read_input_tokens`. `otis.usage_report()` (`src/dev/usage_report_console_helper.ts`) prints the per-conversation and overall aggregation (request count, token sums, hit rate, actual vs. baseline input cost, savings percentage, total estimated USD) and returns the summary object; `otis.usage_export()` returns the raw records as a JSON string; `otis.usage_reset()` clears the store.

## Response classification

`src/anthropic/model_response_outcome.ts` is the shared resolve layer for model calls — detect once, interpret per situation (`otis/resolve_and_assemble.md`). Two classifiers back every call seam:

- `classify_model_response(message)` reads only `stop_reason` / `stop_details`, never content: `completed`, `refused` (carrying the provider's `category` / `explanation` when present), `truncated`, `context_exhausted`, `tool_use`, `pause`. A refusal is deterministic — retrying the identical request declines again — so it is never retried; it is detected once here and interpreted per caller. `compaction` is not a handled stop reason: if the server ever sends it, `classify_model_response` throws from its default case.
- `classify_request_failure(caught_error)` classifies a thrown SDK call into `request_unreachable` (no HTTP status — the CORS/offline signature), `access_rejected` (401/403), `provider_transient` (429/5xx), or `request_invalid` (400/404/413), each carrying `{http_status?, error_type?, message, request_id?}`.

Both are consumed across the seams: the main turn (`drive_tool_loop`) resolves into a ready reply or one of nine failure states, each carrying the tool entries already shown; the side-calls (`request_otis_reply` → `request_side_call`) map a refusal to their fallback. How those states become the person's chat notice and Otis's background is the transparency design (`otis/resolve_and_assemble.md`).

`context_exhausted`'s trigger, `stop_reason: "model_context_window_exceeded"`, is declared on the SDK's `BetaStopReason` — the beta endpoint every call now goes through (see The call seam) — so `classify_model_response` reads it as a real discriminant, not a widened string check.

## Custom tools and structured outputs

Custom tools are code-first: the method plus its `strict: true` JSON schema in the tool definition is the single source of truth, and the prompt-facing text is the tool `description`. `strict: true` and direct-only is deliberate for every one of Otis's client tools (notebook, person-information, realm) — none are candidates for programmatic tool calling: low call volume per turn, reasoning-between-calls (read, then decide what to write), and visible one-at-a-time entries in chat all argue against it. Structured outputs use `output_config.format` (JSON schema); `strict: true` constrains tool inputs. Structured-output schema limits: `additionalProperties: false` required (a missing one 400s: "For 'object' type, 'additionalProperties' must be explicitly set to false"); `enum`, arrays, nested objects, `minLength`, and `minItems` are accepted. Whether a constraint value is actually enforced at generation time, as opposed to the keyword being silently accepted but ignored, is untested.

Citations and structured outputs are mutually exclusive in one call for *document* citations (the `citations: {enabled: true}` block on a `document` content block) — combining them returns 400. This does **not** extend to server-tool citations: `web_search` (citations always on, no toggle) and `web_fetch` (either citations state) both combine cleanly with `output_config.format` in one call (evidence: `anthropic_experiments/citations_and_structured_outputs/`). A document-citations fact-gathering call and a structured-output verification call must still be separate calls; an online-tool audit does not need to be — each `ruse_generator` audit step is one call.

## Server-side online tools

`web_search` and `web_fetch` — enabled per request, executed on Anthropic's side (tool types declared in `online_native_tools`, `src/anthropic/anthropic_models.ts` — the current versions, dynamic filtering, no beta header), returning citations. Because they run server-side the moment Otis calls them, the app never sees the call before it executes — there is no way to interpose on an individual search.

Observed behaviour (evidence: `anthropic_experiments/online_tools/`): a search resolves **inline, within the same API round-trip** — one response can carry a `server_tool_use` block (the model's search call), a `web_search_tool_result` block (the resolved results), ordinary `text`, and a pending client `tool_use`, all together, with `stop_reason: "tool_use"` driven by the client tool rather than the server one. Each `web_search_result` entry is `{ type, title, url, encrypted_content, page_age }`; `encrypted_content` is opaque and large (hundreds to several thousand characters) and is never rendered, only round-tripped back to Anthropic verbatim on the next call — confirmed accepted with no error. `page_age` is a relative string, an absolute date, or `null`.

The reply text arrives split across multiple `text` blocks, and only the block carrying a grounded claim has a non-empty `citations` array — assembling the display text means joining blocks while walking each one's own citations, not citation-annotating one flat string. A citation is `{ type: "web_search_result_location", cited_text, url, title, encrypted_index }`: `cited_text` and `url`/`title` are renderable directly, `encrypted_index` is opaque/round-trip-only like `encrypted_content`.

`pause_turn` is not the common case for a light turn, but not excluded. `drive_tool_loop` handles it regardless: on `stop_reason: "pause_turn"` it re-appends the assistant content and re-calls with no new user message — replaying assistant content with a `web_search_tool_result` block round-trips cleanly — bounded by the same round cap as ordinary tool use.

Native tools ride a dispatch-less `Tool_bundle` (`dispatch` is optional; `compose_tool_bundles` merges its tools into the request without registering a handler for them) — the same channel the custom notebook/person-information/realm bundles already use, so the main turn's tool composition has one seam for both kinds. A server tool never arrives as a `tool_use` block to route in the first place (it resolves via `server_tool_use` / `web_search_tool_result` blocks instead), so the missing dispatcher is never exercised in practice; it only guards a call that shouldn't happen.

Online tier only. The web tool versions in `online_native_tools` require the online tier; the auxiliary tier is excluded and there is no fallback. This is enforced at compile time, not by a runtime check: the model catalog is typed as a union (`Online_model_id`, `Auxiliary_model_id`, `Model_id` = either), and every path that carries online tools — the main turn and the online side-call — takes an `Online_model_id`, so an auxiliary-plus-online request does not type-check.

Gated by one hand-edited config flag, `enable_online_mode` (default `true`, not exposed in the UI) — the on/off for the whole capability. There is deliberately no user-facing control: Otis is trusted to reach for the web only when it fits, the same way it is trusted elsewhere.

Coupled, never bare. The online tools travel with a governing realm: the ground-rules prose and the tool specs are composed as one unit, so the request can never hold the tools without the rules that discipline them (see `otis/realms/realms.md`, the online realm). Consent is soft-prose — the realm body tells Otis to go online only when the person asks it to or wants a citation, and to ask first; followed, not enforced. Per-search hard consent is impossible for server-side tools anyway (they execute before the app sees them), so the config flag is the only hard on/off.

## Documents intake (planned)

Two native paths, neither built: upload a file (PDF, image, markdown, text) via the Files API (upload once, reference by `file_id`), and provide a URL that the model retrieves with `web_fetch`. Claude reads PDFs and images directly. The only acceptable limits are gentle silly-mistake safeguards (a size or character cap); the app does not defend against the user.

## API key and cost

Cost is controlled by provider-side budgets (a silent hard wall), never an in-app meter. The key lives in localStorage (`src/storage/technical_config_storage.ts`) and is per-install. The technical config page collects it and offers a test-connection check; a format guard (`src/anthropic/api_key_format.ts`) rejects malformed keys before the network test. `src/anthropic/connection_outcome.ts` maps the result to `connection_ok`, `invalid_api_key` (HTTP 401), or `request_failed`; a missing HTTP status is the CORS/offline signature.

## Context window

The whole conversation is replayed on every request — one big context, no trimming. Context-window overflow surfaces as `context_exhausted` (`model_context_window_exceeded`, see Response classification, above). If a conversation ever genuinely needs trimming, that is a design decision to make then — nothing is scheduled.
