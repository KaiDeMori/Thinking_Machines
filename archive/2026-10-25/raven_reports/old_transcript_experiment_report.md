# Old transcript beside the custom web_fetch: experiment report

Folder: `anthropic_experiments/old_transcript_beside_custom_web_fetch/` (`run_experiment.mjs`, `README.md`, `results.json`).

## a) What was sent

- Key: from `anthropic_experiments/custom_tool_named_web_fetch/tmp.txt` (one line, non-empty), passed as `ANTHROPIC_API_KEY` to the one Node process only. No other key. Never printed or written.
- Model `claude-opus-5`: `otis_model`, the default in `anthropic_models.ts`. Not Fable.
- The shape `assemble_otis_prompt` builds, through `client.beta.messages.create`:
  - `betas: ["thinking-binding-controls-2026-08-01"]`.
  - `thinking: { type: "adaptive", display: "omitted", block_binding: { prefix_mismatch_behavior: "drop_block" } }`.
  - `output_config: { effort: "max" }`, the highest selectable effort.
  - One-block `system` (a stand-in line) and top-level `cache_control`, both `{ type: "ephemeral", ttl: "1h" }`.
  - `max_tokens` 2048. No `tool_choice`. SDK `maxRetries: 0`.
- Transcript: a user message asking to fetch the paper URL; an assistant turn with `text`, `server_tool_use` named `web_fetch`, `web_fetch_tool_result` (`web_fetch_result`: `url`, `retrieved_at`, a `document` with a `text` source of made-up page text and a `title`), and a closing `text` that does not restate the page; then "Thanks. In one sentence, what was that page about?"
- Request 1: `tools` = `web_fetch_tool` verbatim and `web_search_native_tool` (`web_search_20260318`).
- Request 2: the same, no `tools`.
- Two requests in total. No tool result sent back.

## b) What came back

- Request 1: HTTP 400 `invalid_request_error`, request id `req_011Cg6kJk8AVdkZqrYUvUPHr`:
  "messages.1.content.1: `server_tool_use` block references `web_fetch`, but `web_fetch` is not defined in `tools` as a server tool. Use a `tool_use` block for client-executed tools."
- Request 2: HTTP 200, `stop_reason: "end_turn"`, message id `msg_011Cg6kJnHu1LC9X7qBs293y`.
  - Blocks: `thinking` (empty, signed), `text`.
  - The text names the made-up page's content, which only the replayed `web_fetch_tool_result` held.
  - `input_transformations: []`. 415 input, 213 output, 86 thinking tokens. No cache write or read.
- Verbatim JSON in the README and `results.json`.

## c) The answer

Rejected: with the custom `web_fetch` and the native `web_search` in `tools`, the API answers HTTP 400 `invalid_request_error` at the replayed `server_tool_use` block, because `web_fetch` "is not defined in `tools` as a server tool". The same transcript with no tools at all is accepted, and the replayed page reaches the model.

## d) Anything unexpected

- The error path counts from zero (`messages.1.content.1` is the assistant message's second block); the binding error in `thinking_block_binding` counts from one.
- Only the first offending block is named, not the `web_fetch_tool_result`.
- A custom tool of the same name does not satisfy it.
- The real conversation turn carries more tools, `code_execution_20260521` among them; none is a native `web_fetch`. Only the two were sent.
- A meeting turn in the code carries notebook, person information, `read_realm` and `end_meeting` tools, not none. Tools with none named `web_fetch` were not tested.
- Not tested either: a fetch through `code_execution`, a PDF source, a replayed signed `thinking` block or `caller` fields.
- Request 2's reply ran to two paragraphs although one sentence was asked.
- `.realm.md` files appeared only as a glob in `realm_tools.ts`; I read no `.realm.md` or `.intent.md` file. Only the new folder and this report were written. No git, builds or tests.
