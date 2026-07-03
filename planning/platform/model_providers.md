# Model providers — Anthropic

How Otis talks to a model, which models are used, and how the key is configured. Otis is built directly on the Anthropic Messages API via the official SDK (`@anthropic-ai/sdk`), used browser-direct. Web search and fact-checking are native to Anthropic (server-side `web_search` / `web_fetch` / citations), which is the reason for choosing it.

## Models

Two constants in `src/anthropic/anthropic_models.ts` select every model, edited by hand — there is no environment detection and no automatic switching:

- `otis_model` — the main conversation turn and onboarding (the meet-Otis turn). Opus 4.8 (`claude-opus-4-8`) in production; Sonnet 5 (`claude-sonnet-5`) in testing and development.
- `auxiliary_model` — the API-key connection test and the quick thinking-time side-calls. Haiku 4.5 (`claude-haiku-4-5`) throughout.

Opus 4.8 gives a 1M context window, 128K max output, adaptive thinking only (`thinking: {type: "adaptive"}`, no `budget_tokens`), the `output_config.effort` control, structured outputs, and native web tools. Haiku 4.5 is 200K context, cheap and fast. The committed value of `otis_model` is the development one (Sonnet); a human changes it to Opus for production.

The connection test is a `GET /v1/models` call: it confirms both `otis_model` and `auxiliary_model` are available on the account — a missing one fails the test with a browser `alert` — and keeps the fetched catalog in memory for the session. Nothing is persisted (no store holds a model catalog). The dev helper `otis.list_anthropic_models()` prints the live list to the console; the endpoint carries context windows and capabilities but not pricing.

## The call seam

`src/anthropic/anthropic_client_seam.ts` owns every call. The client is constructed with `dangerouslyAllowBrowser: true`.

- `request_otis_reply` — a single non-tool request; returns `reply_ready` with the concatenated text blocks, or `request_failed` with a message. `otis_no_text_reply_notice` covers a reply with no text.
- `run_otis_tool_turn` / `drive_tool_loop` — the hand-rolled, tool-agnostic tool loop: create the message, and while `stop_reason === "tool_use"` run each tool block through the dispatch function (one at a time, so tools in a round that write the same store cannot race), append the `tool_result` blocks, and re-call. Capped at 10 rounds. Non-streaming.
- `verify_api_key_connection` — the test-connection call: lists models via `GET /v1/models`, confirms `otis_model` and `auxiliary_model` are present (else `models_missing`), and remembers the catalog.
- `fetch_available_models` — lists models; backs both the connection test and the dev helper.

No streaming on the topic turn: the reply is hidden behind the thinking-time wait and the "Show me" gate, so the loop's round-trips run inside the wait and only the final text is stored and revealed.

## Custom tools and structured outputs

Custom tools are code-first: the method plus its `strict: true` JSON schema in the tool definition is the single source of truth, and the prompt-facing text is the tool `description`. Structured outputs use `output_config.format` (JSON schema); `strict: true` constrains tool inputs. Verified against the browser-direct spike on Haiku: the notebook tool round-trip (plain-language string result plus `is_error`) and structured output both work. Structured-output schema limits: `additionalProperties: false` required; `enum`, arrays, and nested objects are fine; `minLength` / `maxLength` / `minItems` are rejected.

Citations and structured outputs are mutually exclusive in one call (combining them returns 400). A find-the-error verification call (structured output) and a fact-gathering call (citations) must therefore be separate calls.

## Native server-side tools (planned)

Enabled per request, executed on Anthropic's side: `web_search` and `web_fetch` (current tool types `web_search_20260209` / `web_fetch_20260209`, with dynamic filtering on Opus 4.8), returning citations. The first web-tools spike rides M5 (the soundscape side-call); find-the-error reuses the finding. Not built yet.

## Documents intake (planned)

Two native paths, neither built: upload a file (PDF, image, markdown, text) via the Files API (upload once, reference by `file_id`), and provide a URL that the model retrieves with `web_fetch`. Claude reads PDFs and images directly. The only acceptable limits are gentle silly-mistake safeguards (a size or character cap); the app does not defend against the user.

## API key and cost

Cost is controlled by provider-side budgets (a silent hard wall), never an in-app meter. The key lives in localStorage (`src/storage/technical_config_storage.ts`) and is per-install. The technical config page collects it and offers a test-connection check; a format guard (`src/anthropic/api_key_format.ts`) rejects malformed keys before the network test. `src/anthropic/connection_outcome.ts` maps the result to `connection_ok`, `invalid_api_key` (HTTP 401), or `request_failed`; a missing HTTP status is the CORS/offline signature.

## Context window

The 1M window is the default ("one big-fat context" — the whole conversation fits). When a conversation eventually needs trimming, Anthropic's server-side compaction (beta) does it natively.
