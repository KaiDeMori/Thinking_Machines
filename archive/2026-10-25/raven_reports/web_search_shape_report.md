# web_search result shape

Sources: `node_modules/@anthropic-ai/sdk/resources/messages/messages.d.ts` and its Beta twin in `resources/beta/messages/messages.d.ts`. The app uses the Beta types, which match the non-Beta ones. I skipped the online realm's `.realm.md` file and did not read it.

## a) Tool parameters (`WebSearchTool20260318`, the version in `online_native_tools`)

- `name: 'web_search'`: "Name of the tool. This is how the tool will be called by the model and in `tool_use` blocks."
- `type: 'web_search_20260318'`: no doc comment.
- `allowed_callers?: Array<'direct' | 'code_execution_20250825' | 'code_execution_20260120' | 'code_execution_20260521'>`: no doc comment.
- `allowed_domains?: Array<string> | null`: "If provided, only these domains will be included in results. Cannot be used alongside `blocked_domains`."
- `blocked_domains?: Array<string> | null`: "If provided, these domains will never appear in results. Cannot be used alongside `allowed_domains`."
- `cache_control?: CacheControlEphemeral | null`: "Create a cache control breakpoint at this content block."
- `defer_loading?: boolean`: "If true, tool will not be included in initial system prompt. Only loaded when returned via tool_reference from tool search."
- `max_uses?: number | null`: "Maximum number of times the tool can be used in the API request."
- `response_inclusion?: 'full' | 'excluded'`: "...'full' returns the complete content (default). 'excluded' drops the nested server_tool_use and result block pair entirely. Results from direct calls ... are always returned in full so they can be sent back on the next turn."
- `strict?: boolean`: "When true, guarantees schema validation on tool names and inputs".
- `user_location?: UserLocation | null`: "Parameters for the user's location. Used to provide more relevant search results." `UserLocation` holds `type: 'approximate'`, `city`, `country`, `region` and `timezone`.
- `WebSearchTool20250305` and `WebSearchTool20260209` have the same parameters without `response_inclusion`.

## b) Result block shapes

- `WebSearchToolResultBlock`: `caller` (comment: "Tool invocation directly from the model."), `content: WebSearchToolResultBlockContent`, `tool_use_id: string`, `type: 'web_search_tool_result'`.
- `WebSearchToolResultBlockContent` = `WebSearchToolResultError | Array<WebSearchResultBlock>`.
- `WebSearchResultBlock`: `encrypted_content: string`, `page_age: string | null`, `title: string`, `type: 'web_search_result'`, `url: string`. **None of these fields has a doc comment.**
- `WebSearchToolResultError` / `WebSearchToolRequestError`: `error_code`, `type: 'web_search_tool_result_error'`.
- `WebSearchToolResultErrorCode`: `invalid_tool_input`, `unavailable`, `max_uses_exceeded`, `too_many_requests`, `query_too_long`, `request_too_large`.
- Param forms (`WebSearchToolResultBlockParam`, `WebSearchResultBlockParam`) mirror these, with `page_age` and `caller` optional. So the block can be sent back in a request.
- The SDK says nothing about how `encrypted_content` is used. The other `encrypted_content` fields in Beta (advisor, compaction) say "round-tripped verbatim", but those comments are not on the search result.
- Citations: `CitationsWebSearchResultLocation` holds `cited_text: string`, `encrypted_index: string`, `title: string | null`, `type: 'web_search_result_location'`, `url: string`. It has no doc comments. It sits on `text` blocks, not inside the result block.

## c) Plain text

- **No field of `WebSearchResultBlock` holds the plain text of a found page or snippet.** The only readable fields are `title`, `url` and `page_age`. The content is in `encrypted_content`, which is opaque.
- The only plain excerpt is `cited_text` in a `web_search_result_location` citation. It appears on the model's own reply `text` blocks, and only on the blocks that carry a grounded claim.
- Experiment evidence (`anthropic_experiments/online_tools/README.md`): `encrypted_content` "is opaque and large (300–7,300+ characters ...) — it is not meant to be read, only round-tripped back to Anthropic verbatim". Sending it back was accepted (`REPLAY OK`). The citation example had `"cited_text": ") and atomic number 79. "`. `anthropic_experiments/citations_and_structured_outputs/README.md` found the same shape unchanged.

## d) What the app reads, and where search is used

- `online_native_tools` (`src/anthropic/anthropic_models.ts`): `{ name: "web_search", type: "web_search_20260318" }` and `web_fetch_20260318`, with no parameters set.
- `log_web_tool_hits` / `format_web_tool_line` (`src/anthropic/log_web_tool_hits.ts`): for each search block, logs `N hits` or `✗ error_code`.
- `harvest_sources` (`src/otis/ruse_generator_flow.ts`): reads only `title` and `url`, then removes duplicate URLs.
- Nothing in `src/` reads `cited_text`, `citations` or `encrypted_content`.
- Where search is part of a call:
  - The main turn: `realm_tool_bundle` (`src/otis/realm_tools.ts`, `build_online_coupled_bundle`) adds `online_native_tools` when the `online` realm exists and `enable_online_mode` is true. It is used in `src/otis/conversation_turn.ts` and `src/pages/onboarding/meet_otis_step.ts`.
  - The ruse_generator audit steps: `call_model` with `online: true`, in `attempt_audit_input` and `attempt_audit_delta`.
  - `side_call` supports `online`, but no caller using it was found.

## e) Documentation (`documentation/platform/model_providers.md`)

- "Web search and fact-checking are native to Anthropic: the online tools `web_search` and `web_fetch` run on Anthropic's servers."
- "Because they run server-side the moment Otis calls them, the app never sees the call before it executes — there is no way to interpose on an individual search."
- "Each `web_search_result` entry is `{ type, title, url, encrypted_content, page_age }`; `encrypted_content` is opaque and large ... and is never rendered, only round-tripped back to Anthropic verbatim on the next call — confirmed accepted with no error."
- "`cited_text` and `url`/`title` are renderable directly, `encrypted_index` is opaque/round-trip-only like `encrypted_content`."
- "`web_search` (citations always on, no toggle)".
