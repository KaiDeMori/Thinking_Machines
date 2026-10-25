# Custom tool named web_fetch: experiment report (run 2)

Folder: `anthropic_experiments/custom_tool_named_web_fetch/` (`run_experiment.mjs`, `README.md`, `results.json`).

## a) What was sent

- Script unchanged. Run once with Node from the repo root.
- Key: read from `tmp.txt` in the experiment folder (one line, present, non-empty), passed as `ANTHROPIC_API_KEY` to that one Node process only. No other key used. Never printed or written.
- Model `claude-fable-5-1`. `max_tokens` 300. No `thinking`, no `system`, no `tool_choice`.
- One user message: the fetch request for the paper's title.
- **Request 1:** one custom tool named `web_fetch` (given description, `input_schema` with `url` string, required, `additionalProperties: false`). No `strict`.
- **Request 2:** sent because request 1 returned 200. Same request with `strict: true` on the tool.
- Two requests in total.

## b) What came back

- **Request 1** (`web_fetch`, not strict): HTTP 200. `stop_reason: "tool_use"`. Message id `msg_011Cg6YGHETdfj7N1DWYotHJ`.
  - Blocks: `thinking` (empty text, with signature), `text` "I'll fetch that page for you.", `tool_use` named `web_fetch` with `input.url` set to the paper URL and `caller: {"type": "direct"}`.
  - `container: null`. No `server_tool_use` block.
  - Usage: 431 input tokens, 122 output tokens, 27 thinking tokens.
- **Request 2** (`web_fetch`, `strict: true`): HTTP 200. `stop_reason: "tool_use"`. Message id `msg_011Cg6YGRmQQ5dCDbWhc4PWE`.
  - Same three blocks, same text, same `tool_use` name and input. Only ids and signature differ.
  - `container: null`. No `server_tool_use` block. Same usage numbers.
- The README has the verbatim JSON of both responses. `results.json` holds both requests and responses.

## c) The answer

Yes: a custom tool named `web_fetch` is accepted in a request with no native `web_fetch` tool, with and without `strict: true`, and the call comes back to the client as a plain `tool_use` block named `web_fetch`, not as a `server_tool_use` block.

## d) Anything unexpected

- A `thinking` block came back in both replies (empty text, with signature, 27 thinking tokens) although the request sent no `thinking` parameter.
- Each `tool_use` block carries a `caller: {"type": "direct"}` field. Each response also carries `stop_details: null` and `diagnostics: null`.
- The script still falls back to `api_key.local` files if `ANTHROPIC_API_KEY` is empty. It was not empty, so no fallback was read.
- `tmp.txt` is gitignored (`.gitignore` lists `tmp.txt`).
- I met no `.realm.md` or `.intent.md` files. Only `README.md` and `results.json` in the experiment folder and this report changed. No git, no builds, no tests.
