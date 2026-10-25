# Custom tool named `web_fetch`: scout report

Skipped: the `*.realm.md` files under `otis/realms/`. `src/otis/realm_tools.ts` globs them, and none were opened.

## a) Constraints the SDK types put on a custom tool's name

- `BetaTool` (beta) and `Tool` (non-beta) declare `name: string` with this doc comment only:
  > "Name of the tool. This is how the tool will be called by the model and in `tool_use` blocks."
- `strict?: boolean`: "When true, guarantees schema validation on tool names and inputs".
- `type?: 'custom' | null`.
- The types and doc comments give no pattern, no length limit and no reserved words.
- A search of the SDK `.d.ts` files for "reserved", "collision" and a name regex found nothing about tool names.

## b) Is a native tool's name reserved?

- Nothing in the SDK says so. Nothing in `anthropic_experiments/` says so either.
- No experiment defined a custom tool that shares its name with a native tool. No experiment records an API error about a tool name.
- The native tool types fix their names as literals, for example `BetaWebFetchTool20260318` has `name: 'web_fetch'`. The custom `BetaTool.name` is a plain `string`, so `name: "web_fetch"` type-checks as a `BetaTool` inside `BetaToolUnion`.
- `BetaServerToolUseBlock.name` is a literal union that includes `'web_fetch'`. `BetaToolUseBlock.name` is a plain `string`.
- **Only a live request can settle this.** The smallest such request: one Messages call whose `tools` array holds a single custom tool. The tool has `name: "web_fetch"`, a one-property `input_schema` (`url`, string) and no native `web_fetch_*` entry. A short user message asks the model to fetch a given URL. Then watch for three outcomes. A 400 naming the tool means the name is rejected. A `tool_use` block named `web_fetch` means the name is accepted and the model routes the call to the client. A `server_tool_use` block means the server claimed the name. A second variant adds `strict: true`.

## c) The native `web_fetch` shapes, as the types declare them

**Input (what the model sends):**
- `BetaServerToolUseBlock`: `{ id, input: { [key: string]: unknown }, name: 'web_fetch' | ..., type: 'server_tool_use', caller? }`.
- The SDK does not declare the fields of a `web_fetch` input. The repository has no recorded `web_fetch` input either.
- One indirect clue: `BetaWebFetchToolResultErrorCode` includes `'url_too_long'`, `'url_not_allowed'`, `'url_not_in_prior_context'` and `'invalid_tool_input'`.

**Result:**
- `BetaWebFetchToolResultBlock`: `{ content: BetaWebFetchToolResultErrorBlock | BetaWebFetchBlock, tool_use_id, type: 'web_fetch_tool_result', caller? }`.
- `BetaWebFetchBlock`: `{ content: BetaDocumentBlock, retrieved_at: string | null, type: 'web_fetch_result', url }`.
- `BetaDocumentBlock`: `{ citations: BetaCitationConfig | null, source: BetaBase64PDFSource | BetaPlainTextSource, title: string | null, type: 'document' }`.
- `BetaPlainTextSource`: `{ data, media_type: 'text/plain', type: 'text' }`. `BetaBase64PDFSource`: `{ data, media_type: 'application/pdf', type: 'base64' }`.
- `BetaWebFetchToolResultErrorBlock`: `{ error_code: BetaWebFetchToolResultErrorCode, type: 'web_fetch_tool_result_error' }`. The codes are `invalid_tool_input`, `url_too_long`, `url_not_allowed`, `url_not_in_prior_context`, `url_not_accessible`, `unsupported_content_type`, `too_many_requests`, `max_uses_exceeded` and `unavailable`.
- `anthropic_experiments/citations_and_structured_outputs/README.md` confirms this result shape live: `{ type: "web_fetch_result", url, retrieved_at, content: { type: "document", source: { type: "text", media_type: "text/plain", data }, title, citations: { enabled } } }`.

**Tool definition:**
- The app uses `{ name: "web_fetch", type: "web_fetch_20260318" }` in `online_native_tools` (`src/anthropic/anthropic_models.ts`).
- The native tool types have config fields only: `allowed_domains`, `blocked_domains`, `citations`, `max_content_tokens`, `max_uses`, `strict` and others. They have no `input_schema`.

## d) How the app defines a custom tool and returns its result

**Definition:**
- `Tool` = `Anthropic.Beta.BetaTool` (`src/anthropic/anthropic_types.ts`).
- Example: `build_read_realm_tool` in `src/otis/realm_tools.ts` returns `{ name, description, strict: true, input_schema: { type: "object", additionalProperties: false, properties: { realm_name: { type: "string", enum } }, required: ["realm_name"] } }`.
- A `Tool_bundle` pairs `tools` with a `dispatch`. `build_online_coupled_bundle` appends `online_native_tools` to the realm bundle's `tools`.

**Result:**
- `drive_tool_loop` (`src/anthropic/anthropic_client_seam.ts`) dispatches only the blocks whose `type === "tool_use"`.
- A dispatch returns a `Text_tool_result` `{ text, is_error }`, optionally with an `entry`.
- The loop pushes a `Tool_result_block_param` (= `BetaToolResultBlockParam`): `{ type: "tool_result", tool_use_id: block.id, content: result.text, is_error }`. The text goes in `content` as a plain string.
- These go into a `user` message after the assistant content.
- The SDK allows `BetaToolResultBlockParam.content` to be `string | Array<BetaTextBlockParam | BetaImageBlockParam | BetaSearchResultBlockParam | BetaRequestDocumentBlock | BetaToolReferenceBlockParam>`. The type does not list `web_fetch_tool_result` as allowed tool_result content.
