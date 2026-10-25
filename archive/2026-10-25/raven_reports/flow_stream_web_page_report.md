# flow_stream web_page: what a side-call gives back

No `.realm.md` or `.intent.md` file was met or read.

## a) What a side-call returns

- `request_side_call` (`src/anthropic/side_call.ts`) returns `Promise<string | null>`. That is text only.
- It calls `request_otis_reply` (`src/anthropic/anthropic_client_seam.ts`). That function calls `interpret_single_shot_reply`, which sets `reply_text` from `extract_all_text`. `extract_all_text` keeps only blocks of type `text` and joins them.
- `request_side_call` keeps `outcome.reply_text` and drops the rest. So the `web_fetch_tool_result` blocks are not in what its caller gets.
- The blocks do reach `request_otis_reply`: its `reply_ready` outcome carries `messages`, which holds `{ role: "assistant", content: message.content }`. `request_side_call` throws that away.
- `options.online` in `build_side_call_request` adds `online_native_tools` to `request.tools`. The type `Side_call_options` requires `model: Online_model_id` when `online: true`.
- `call_model` (`src/anthropic/call_model.ts`) returns `{ status: "message_ready"; message: Message }`, which is the whole response with every content block in it. Its `online` option works the same way, in `build_call_model_request`. It takes `api_key` as a parameter. `request_side_call` does not: it reads the key itself with `read_stored_api_key`.
- Neither function loops on `pause_turn`. `call_model` says so in a comment, and `request_otis_reply` is single-shot.

## b) Shape of a web_fetch_tool_result block

- The type is `Web_fetch_tool_result_block` (`src/anthropic/anthropic_types.ts`), which is the SDK's `BetaWebFetchToolResultBlock`.
- `block.content` is either `web_fetch_result` or `web_fetch_tool_result_error`.
- On success (`BetaWebFetchBlock`), `block.content.url` is the URL and `block.content.retrieved_at` is the fetch time. `block.content.content` is a `document` (`BetaDocumentBlock`) with `title` (string or null), `citations` and `source`.
- The page text is at `block.content.content.source.data` when `source` is `{ type: "text", media_type: "text/plain" }`. `source` can also be `BetaBase64PDFSource`, which holds base64 PDF data rather than text.
- An error is `block.content = { type: "web_fetch_tool_result_error", error_code }`. The SDK's error codes include `url_not_in_prior_context`, `url_not_accessible` and `unsupported_content_type`.
- `harvest_sources` (`src/otis/ruse_generator_flow.ts`) reads only `block.content.url` and `block.content.content.title`, and only when the type is `web_fetch_result`.
- `format_fetch_segment` (`src/anthropic/log_web_tool_hits.ts`) reads `url`, `content.title` and `error_code`.
- No code in `src/` reads `source.data`.

## c) Page itself or the side model's words

- `source.data` is the fetched page as the server returns it, not text the model wrote. The model's own words come in separate `text` blocks.
- Evidence: `anthropic_experiments/citations_and_structured_outputs/README.md`, Findings section 3, records the shape `source: { type: "text", media_type: "text/plain", data }`. The same file says the full Wikipedia Gold article (164,251 characters) was fetched into context until `max_content_tokens: 1000` was set.
- `online_native_tools` (`src/anthropic/anthropic_models.ts`) declares `{ name: "web_fetch", type: "web_fetch_20260318" }`. It sets no `max_content_tokens`, `citations` or `response_inclusion`. The SDK documents `response_inclusion` as defaulting to `full`.
- `model_providers.md` says the online tools run with dynamic filtering. The same README says the fetch is wrapped in a `code_execution` sub-call. The SDK says that, with `full`, results consumed by code_execution are still returned in full.

## d) What the handlers are given

- `evaluate_flow_stream(tool_use, active_conversation_id, write_set)`.
- `flow_stream_manual(key)` gets only the key.
- `flow_stream_notebook_page(page_title, write_set)`.
- `flow_stream_conversation(conversation_id, tool_use, active_conversation_id, write_set)`.
- `flow_streaming_tool_bundle(active_conversation_id, write_set)` is built in `run_conversation_turn` (`src/otis/conversation_turn.ts`). That function has `parts.api_key`, which it hands to `ruse_generator_tool_bundle(parts.api_key)` but not to the flow streaming bundle.
- `Turn_write_set` (`src/otis/turn_write_set.ts`) offers storage reads and staging: `read_notebook_pages`, `read_history_snapshot`, `stage_history_effect` and `staged_steps`. It offers no model call.
- `request_side_call` needs no key handed in, since it reads the stored key, so it can be called from a handler. But it returns text only, as in a).
- `call_model` needs `api_key` handed in. No API key reaches `evaluate_flow_stream` today.

## e) Existing tests for the three kinds

- None found. No file under `tests/` names `flow_stream`, `evaluate_flow_stream`, `flow_streaming_tool_bundle`, `followed_by_koan` or the koan.
- No test sits beside the source. The only test files are under `tests/experience/` and `tests/platform/`.
- Tests are organised one per documentation file, each with a `*.behaviours.md`, for example `tests/platform/model_providers.test.ts` with `tests/platform/model_providers.behaviours.md`.
- Flow streaming is documented in `documentation/otis/prompt_composition.md`, which has no test file.
- The nearest pattern is the side-call test in `tests/platform/model_providers.test.ts`. It calls `write_stored_api_key`, then `queue_answers(answer_message(...))`, then `expect(await request_side_call({...})).toBeNull()`.

## f) What the plan gets wrong

- "Take the page's text out of the response" cannot be done through `request_side_call`. It returns only the joined `text` blocks, which are the side model's words. The `web_fetch_tool_result` blocks are returned by `call_model` (`message`) and are inside `request_otis_reply`'s `messages`.
- In the documentation, "side-calls" means the calls on `auxiliary_model`, which is Haiku (`tests/platform/model_providers.behaviours.md`, Shorthands; `model_providers.md`). The auxiliary tier cannot carry the online tools. The online single calls in the code are `call_model` calls on `read_selected_otis_model()`, as in the ruse_generator.
- The handlers get no API key, so `call_model` cannot be reached from them as they stand.
- web_fetch fetches only URLs already in the request (`url_not_in_prior_context`). The URL has to be in the side-call's text.
- `source` can be a base64 PDF, not text.
- `online_native_tools` sets no `max_content_tokens`, so the whole page comes back. The README measured about 164k characters for one page.
- No test exists for the three built kinds to copy for the fourth.
