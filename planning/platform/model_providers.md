# Model providers — Anthropic

How Otis talks to a model, which models are used, and how the key is configured. Otis is built directly on the Anthropic Messages API via the official SDK (`@anthropic-ai/sdk`), used browser-direct. Web search and fact-checking are native to Anthropic (server-side `web_search` / `web_fetch` / citations), which is the reason for choosing it.

## Models

Two constants in `src/anthropic/anthropic_models.ts` select every model, edited by hand — there is no environment detection and no automatic switching:

- `otis_model` — the main conversation turn and onboarding (the meet-Otis turn). Opus 4.8 (`claude-opus-4-8`) in production; Sonnet 5 (`claude-sonnet-5`) in testing and development.
- `auxiliary_model` — the API-key connection test and the quick thinking-time side-calls. Haiku 4.5 (`claude-haiku-4-5`) throughout.

Opus 4.8 gives a 1M context window, 128K max output, adaptive thinking only (`thinking: {type: "adaptive"}`, no `budget_tokens`), the `output_config.effort` control, structured outputs, and native web tools. Haiku 4.5 is 200K context, cheap and fast. The committed value of `otis_model` is the development one (Sonnet); a human changes it to Opus for production.

With the online-tools feature the model ids become a typed union rather than bare strings — `Online_model_id` for the Sonnet/Opus tier that can carry online tools, `Auxiliary_model_id` for Haiku — so a call that needs online tools cannot be handed a model that does not support them (see Server-side online tools).

The connection test is a `GET /v1/models` call: it confirms both `otis_model` and `auxiliary_model` are available on the account — a missing one fails the test with a browser `alert` — and keeps the fetched catalog in memory for the session. Nothing is persisted (no store holds a model catalog). The dev helper `otis.list_anthropic_models()` prints the live list to the console; the endpoint carries context windows and capabilities but not pricing.

## The call seam

`src/anthropic/anthropic_client_seam.ts` owns every call. The client is constructed with `dangerouslyAllowBrowser: true`.

- `request_otis_reply` — a single non-tool request (the side-calls' single-shot path). It classifies the 200 through `interpret_single_shot_reply`: a provider refusal surfaces as its own `refused` outcome so a caller falls back rather than answering with the decline prose, and every other 200 yields its concatenated text. A thrown request resolves through `classify_request_failure` (see Response classification).
- `run_otis_tool_turn` / `drive_tool_loop` — the hand-rolled, tool-agnostic tool loop: create the message, classify it, and while the model asks for tools run each `tool_use` block through the dispatch function (one at a time, so tools in a round that write the same store cannot race), append the `tool_result` blocks, and re-call. Capped at 10 rounds. It returns one resolved `Otis_reply_outcome` — a ready reply or one of the failure states — carrying the tool entries dispatched so far. Non-streaming.
- `verify_api_key_connection` — the test-connection call: lists models via `GET /v1/models`, confirms `otis_model` and `auxiliary_model` are present (else `models_missing`), and remembers the catalog.
- `fetch_available_models` — lists models; backs both the connection test and the dev helper.
- `call_model` (`src/anthropic/call_model.ts`, beside `side_call`) — one request/response for the deterministic ruse_generator steps; returns the full `Anthropic.Message`, or `refused`, or `request_failed`. It reuses the seam's `create_anthropic_client` and `describe_request_failure`, and deliberately does not loop on `pause_turn` — a non-final response is the caller's own transient failure.

No streaming on the topic turn: the reply is hidden behind the thinking-time wait and the "Show me" gate, so the loop's round-trips run inside the wait and only the final text is stored and revealed.

## Response classification

`src/anthropic/model_response_outcome.ts` is the shared resolve layer for model calls — detect once, interpret per situation (`otis/resolve_and_assemble.md`). Two classifiers back every call seam:

- `classify_model_response(message)` reads only `stop_reason` / `stop_details`, never content: `completed`, `refused` (carrying the provider's `category` / `explanation` when present), `truncated`, `context_exhausted`, `tool_use`, `pause`. A refusal is deterministic — retrying the identical request declines again — so it is never retried; it is detected once here and interpreted per caller.
- `classify_request_failure(caught_error)` classifies a thrown SDK call into `request_unreachable` (no HTTP status — the CORS/offline signature), `access_rejected` (401/403), `provider_transient` (429/5xx), or `request_invalid` (400/404/413), each carrying `{http_status?, error_type?, message, request_id?}`.

Both are consumed across the seams: the main turn (`drive_tool_loop`) resolves into a ready reply or one of nine failure states, each carrying the tool entries already shown; the side-calls (`request_otis_reply` → `request_side_call`) map a refusal to their fallback. How those states become the person's chat notice and Otis's background is the transparency design (`otis/resolve_and_assemble.md`).

One SDK gotcha: `context_exhausted`'s trigger, `stop_reason: "model_context_window_exceeded"`, is declared only on the SDK's `BetaStopReason`, not the stable `StopReason` this app's non-beta calls are typed against — so on this integration a context overrun more plausibly surfaces first as an HTTP 400 (`request_invalid`). The arm is implemented anyway, via a widened string check — forward-compatible at zero cost to a green build.

## Custom tools and structured outputs

Custom tools are code-first: the method plus its `strict: true` JSON schema in the tool definition is the single source of truth, and the prompt-facing text is the tool `description`. `strict: true` and direct-only is deliberate for every one of Otis's client tools (notebook, person-information, realm) — none are candidates for programmatic tool calling: low call volume per turn, reasoning-between-calls (read, then decide what to write), and visible one-at-a-time entries in chat all argue against it. Structured outputs use `output_config.format` (JSON schema); `strict: true` constrains tool inputs. Verified against the browser-direct spike on Haiku: the notebook tool round-trip (plain-language string result plus `is_error`) and structured output both work. Structured-output schema limits: `additionalProperties: false` required (a missing one 400s: "For 'object' type, 'additionalProperties' must be explicitly set to false"); `enum`, arrays, and nested objects are fine. `minLength` / `maxLength` / `minItems` were found rejected in the original Haiku-only spike; re-verified against `anthropic_experiments/citations_and_structured_outputs/` on Haiku 4.5, Sonnet 5, and Opus 4.8 — that rejection no longer holds, `minLength` and `minItems` are now accepted (200) on all three. Whether the constraint value is actually enforced at generation time, as opposed to the keyword being silently accepted but ignored, is untested — the probes never forced a response that would violate it.

Citations and structured outputs are mutually exclusive in one call for *document* citations (the `citations: {enabled: true}` block on a `document` content block) — combining them returns 400. This does **not** extend to server-tool citations: `web_search` (citations always on, no toggle) and `web_fetch` (either citations state) both combine cleanly with `output_config.format` in one call, confirmed by the M6 spike (`anthropic_experiments/citations_and_structured_outputs/`). A document-citations fact-gathering call and a structured-output verification call must still be separate calls; an online-tool audit does not need to be — each `ruse_generator` audit step is one call.

## Server-side online tools

`web_search` and `web_fetch` — enabled per request, executed on Anthropic's side (tool types declared in `online_native_tools`, `src/anthropic/anthropic_models.ts` — the current versions, dynamic filtering, no beta header), returning citations. Because they run server-side the moment Otis calls them, the app never sees the call before it executes — there is no way to interpose on an individual search. Built ahead of and decoupled from M5 (soundscapes no longer needs online tools — see `soundscapes/Soundscapes.md`). The ruse_generator (M6) reuses the finding.

Verified against the feasibility spike (`anthropic_experiments/online_tools/`, `claude-sonnet-5`): a search resolves **inline, within the same API round-trip** — one response can carry a `server_tool_use` block (the model's search call), a `web_search_tool_result` block (the resolved results), ordinary `text`, and a pending client `tool_use`, all together, with `stop_reason: "tool_use"` driven by the client tool rather than the server one. Each `web_search_result` entry is `{ type, title, url, encrypted_content, page_age }`; `encrypted_content` is opaque and large (hundreds to several thousand characters) and is never rendered, only round-tripped back to Anthropic verbatim on the next call — confirmed accepted with no error. `page_age` is a relative string, an absolute date, or `null`.

The reply text arrives split across multiple `text` blocks, and only the block carrying a grounded claim has a non-empty `citations` array — assembling the display text means joining blocks while walking each one's own citations, not citation-annotating one flat string. A citation is `{ type: "web_search_result_location", cited_text, url, title, encrypted_index }`: `cited_text` and `url`/`title` are renderable directly, `encrypted_index` is opaque/round-trip-only like `encrypted_content`.

`pause_turn` was not observed in the spike's single-search run (resolved in two rounds, ~8.6s) — not proof it can't happen, just that it isn't the common case for a light turn. `drive_tool_loop` handles it defensively regardless: on `stop_reason: "pause_turn"` it re-appends the assistant content and re-calls with no new user message, the same shape the spike confirmed the API accepts (replaying assistant content with a `web_search_tool_result` block round-trips cleanly), bounded by the same round cap as ordinary tool use.

Native tools ride a dispatch-less `Tool_bundle` (`dispatch` is optional; `compose_tool_bundles` merges its tools into the request without registering a handler for them) — the same channel the custom notebook/person-information/realm bundles already use, so the main turn's tool composition has one seam for both kinds. A server tool never arrives as a `tool_use` block to route in the first place (it resolves via `server_tool_use` / `web_search_tool_result` blocks instead), so the missing dispatcher is never exercised in practice; it only guards a call that shouldn't happen.

Sonnet and Opus only. The dynamic-filtering-capable web tool versions (see `online_native_tools`) require a Sonnet/Opus-tier model; Haiku is excluded and there is no Haiku fallback. This is enforced at compile time, not by a runtime check: the model catalog is typed as a union (`Online_model_id` = Sonnet/Opus, `Auxiliary_model_id` = Haiku, `Model_id` = either), and every path that carries online tools — the main turn and the auxiliary side-call — takes an `Online_model_id`, so a Haiku-plus-online request does not type-check.

Gated by one hand-edited config flag, `enable_online_mode` (default `true`, not exposed in the UI) — the on/off for the whole capability. There is deliberately no user-facing control: Otis is trusted to reach for the web only when it fits, the same way it is trusted elsewhere.

Coupled, never bare. The online tools travel with a governing realm: the ground-rules prose and the tool specs are composed as one unit, so the request can never hold the tools without the rules that discipline them (see `otis/realms/realms.md`, the online realm). Consent is soft-prose — the realm body tells Otis to go online only when the person asks it to or wants a citation, and to ask first; followed, not enforced. Per-search hard consent is impossible for server-side tools anyway (they execute before the app sees them), so the config flag is the only hard on/off.

## Documents intake (planned)

Two native paths, neither built: upload a file (PDF, image, markdown, text) via the Files API (upload once, reference by `file_id`), and provide a URL that the model retrieves with `web_fetch`. Claude reads PDFs and images directly. The only acceptable limits are gentle silly-mistake safeguards (a size or character cap); the app does not defend against the user.

## API key and cost

Cost is controlled by provider-side budgets (a silent hard wall), never an in-app meter. The key lives in localStorage (`src/storage/technical_config_storage.ts`) and is per-install. The technical config page collects it and offers a test-connection check; a format guard (`src/anthropic/api_key_format.ts`) rejects malformed keys before the network test. `src/anthropic/connection_outcome.ts` maps the result to `connection_ok`, `invalid_api_key` (HTTP 401), or `request_failed`; a missing HTTP status is the CORS/offline signature.

## Context window

The 1M window is the default ("one big-fat context" — the whole conversation fits). When a conversation eventually needs trimming, Anthropic's server-side compaction (beta) does it natively.
