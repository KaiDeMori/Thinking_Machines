# web_fetch and PDFs: scout report

Question: can the request tell `web_fetch` not to fetch PDFs, or to return text only? If not, where can the app first see a PDF?

Short answer: no. No parameter restricts content type. The app first sees a PDF when `beta.messages.create` resolves. By then the server has already run the fetch and the model has already read the result inside that same response.

Sources: `node_modules/@anthropic-ai/sdk/resources/beta/messages/messages.d.ts` (`BetaWebFetchTool20260318`) and `node_modules/@anthropic-ai/sdk/resources/messages/messages.d.ts` (`WebFetchTool20260318`). The two declare the same parameters.

## a) Parameters of `BetaWebFetchTool20260318`

- `name: 'web_fetch'`: "Name of the tool. This is how the tool will be called by the model and in `tool_use` blocks."
- `type: 'web_fetch_20260318'`: no doc comment.
- `allowed_callers?: Array<'direct' | 'code_execution_20250825' | 'code_execution_20260120' | 'code_execution_20260521'>`: no doc comment.
- `allowed_domains?: Array<string> | null`: "List of domains to allow fetching from"
- `blocked_domains?: Array<string> | null`: "List of domains to block fetching from"
- `cache_control?: BetaCacheControlEphemeral | null`: "Create a cache control breakpoint at this content block."
- `citations?: BetaCitationsConfigParam | null`: "Citations configuration for fetched documents. Citations are disabled by default."
- `defer_loading?: boolean`: "If true, tool will not be included in initial system prompt. Only loaded when returned via tool_reference from tool search."
- `max_content_tokens?: number | null`: "Maximum number of tokens used by including web page text content in the context. The limit is approximate and does not apply to binary content such as PDFs."
- `max_uses?: number | null`: "Maximum number of times the tool can be used in the API request."
- `response_inclusion?: 'full' | 'excluded'`: "How this tool's result blocks appear in the API response when the result was consumed by a completed code_execution call in the same turn. 'full' returns the complete content (default). 'excluded' drops the nested server_tool_use and result block pair entirely. Results from direct calls, or from code_execution calls that paused before completing, are always returned in full so they can be sent back on the next turn."
- `strict?: boolean`: "When true, guarantees schema validation on tool names and inputs"
- `use_cache?: boolean`: "Whether to use cached content. Set to false to bypass the cache and fetch fresh content. Only set to false when the user explicitly requests fresh content or when fetching rapidly-changing sources."

## b) Content-type restriction

- None of these parameters restricts content type, excludes PDFs or asks for text only.
- The only parameter whose doc comment mentions PDFs is `max_content_tokens`, and it says the limit "does not apply to binary content such as PDFs".
- `allowed_domains` and `blocked_domains` filter by domain, not by content type.
- The SDK `CHANGELOG.md` only records "add support for 20260318 web fetch". No README or CHANGELOG text covers PDFs, content types or `unsupported_content_type`.

## c) Result shapes (beta types)

- `BetaWebFetchToolResultBlock`: `{ type: 'web_fetch_tool_result', tool_use_id, content: BetaWebFetchToolResultErrorBlock | BetaWebFetchBlock, caller? }`.
- `BetaWebFetchBlock`: `{ type: 'web_fetch_result', url, retrieved_at: string | null, content: BetaDocumentBlock }`.
- `BetaDocumentBlock`: `{ type: 'document', source: BetaBase64PDFSource | BetaPlainTextSource, title: string | null, citations: BetaCitationConfig | null }`.
- Text source, `BetaPlainTextSource`: `{ type: 'text', media_type: 'text/plain', data: string }`.
- PDF source, `BetaBase64PDFSource`: `{ type: 'base64', media_type: 'application/pdf', data: string }`.
- Error, `BetaWebFetchToolResultErrorBlock`: `{ type: 'web_fetch_tool_result_error', error_code: BetaWebFetchToolResultErrorCode }`.
- `BetaWebFetchToolResultErrorCode`: `'invalid_tool_input' | 'url_too_long' | 'url_not_allowed' | 'url_not_in_prior_context' | 'url_not_accessible' | 'unsupported_content_type' | 'too_many_requests' | 'max_uses_exceeded' | 'unavailable'`.
- PDF is a declared success source, not an error. The SDK does not say which content types lead to `unsupported_content_type`.

## d) Earliest point the app can see a PDF

- How the tool is declared: `src/anthropic/anthropic_models.ts`, `online_native_tools`, `{ name: "web_fetch", type: "web_fetch_20260318" }`. No other parameter is set.
- `web_fetch` is a server tool. The server runs the fetch, puts the result into the model's context and lets the model go on sampling, all within one API response. The app has no hook between the fetch and the model reading it.
- The app does not stream. It calls `anthropic_client.beta.messages.create` in `request_otis_reply` and `run_otis_tool_turn` (`src/anthropic/anthropic_client_seam.ts`) and in `src/anthropic/call_model.ts`.
- So the earliest point is when that `create` promise resolves: `message.content` holds a `web_fetch_tool_result` block whose `content.type === "web_fetch_result"` and whose `content.content.source.type === "base64"` (`media_type === "application/pdf"`).
- In the app, the first code that touches the resolved message is `log_model_response`, then `record_model_usage`. The first code that reads `web_fetch_tool_result` blocks is `log_web_tool_hits` (`src/anthropic/log_web_tool_hits.ts`). After that come `observe_response` and `drive_tool_loop`.
- No code in `src/` inspects `source.type` or `media_type` today. `log_web_tool_hits` reads only `title`, `url` and `error_code`. `harvest_sources` in `src/otis/ruse_generator_flow.ts` reads only `title` and `url`.
- `drive_tool_loop` pushes `message.content` into `messages` as an assistant turn, on `pause` and on `completed` alike. That means a PDF block is sent back on later rounds and turns.
- SDK fact: in streaming, `BetaRawContentBlockStartEvent.content_block` can carry a whole `BetaWebFetchToolResultBlock`. The app does not use streaming.

## e) Experiments folder

- No experiment records a PDF URL, a PDF result or `unsupported_content_type`. Searching for "pdf" and "unsupported" finds nothing about web_fetch.
- `anthropic_experiments/citations_and_structured_outputs/README.md`: used `web_fetch_20260209` with `max_content_tokens: 1000` on a Wikipedia page. It records the text shape `source: { type: "text", media_type: "text/plain", data }`.
- `anthropic_experiments/container_threading/README.md`: `web_fetch` called from nested `code_execution` with `caller: { type: "code_execution_20260120" }`. It says nothing about content types.
- No `.realm.md` or `.intent.md` file was found or read.
