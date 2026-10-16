# custom_tool_named_web_fetch

The **name experiment**: may a custom tool carry the name `web_fetch` in a request that has no native `web_fetch` tool? Nothing here ships.

## The question

One request, one custom tool named `web_fetch`, no native tools. Three outcomes are possible:

1. **Rejected** — HTTP 400 naming the tool: the name is reserved.
2. **Accepted, client call** — the reply carries a `tool_use` block named `web_fetch`: the name is free and the call comes back to the client.
3. **Claimed by the server** — the reply carries a `server_tool_use` block: the server took the name for its own tool.

## Build

One script — `run_experiment.mjs`, run with Node from the repo root against the installed `@anthropic-ai/sdk`, through `client.messages.create`.

Request 1:

- `model`: `claude-fable-5-1` (the default of `../thinking_block_binding/run_experiment.mjs`); an optional first argument overrides it.
- `max_tokens`: 300. No `thinking`, no `system`, no `tool_choice`.
- `tools`: exactly one custom tool:
  ```json
  {
    "name": "web_fetch",
    "description": "Fetches a web page by its URL and returns its text.",
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": { "url": { "type": "string" } },
      "required": ["url"]
    }
  }
  ```
- `messages`: one user message, "Please fetch https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html and tell me its title."

No tool result is sent back. Request 2 depends on request 1:

- request 1 returned 200: the same request with `strict: true` on the tool;
- request 1 returned 400: the same request with the tool named `fetch_web_page`, to show the rejection was about the name;
- any other status: no second request.

At most two requests per run. The key is read from `ANTHROPIC_API_KEY`, then from `api_key.local` beside the script, then from `../fable_refusal_source/api_key.local` (all gitignored through the `*.local` rule). It is never printed or written. Every request and its full response or error land in `results.json` beside the script.

## How to run

```
node anthropic_experiments/custom_tool_named_web_fetch/run_experiment.mjs
node anthropic_experiments/custom_tool_named_web_fetch/run_experiment.mjs claude-sonnet-5
```

## Findings

**Run 1 (2026-10-16): unanswered. Both requests were rejected with HTTP 401 for the key, before the request body was judged.** The key read was `../fable_refusal_source/api_key.local` (no `ANTHROPIC_API_KEY` in the environment, no `api_key.local` here); the API answered `invalid x-api-key`. The first version of the script sent request 2 on any failure, so the `fetch_web_page` control went out as well and got the same 401. The script now sends request 2 only after a 200 or a 400.

Request 1 — `web_fetch`, not strict — error:

```json
{
  "status": 401,
  "request_id": "req_011Cg6WsZ1DozAaPLGbWJ3Yr",
  "body": {
    "type": "error",
    "error": {
      "type": "authentication_error",
      "message": "invalid x-api-key"
    },
    "request_id": "req_011Cg6WsZ1DozAaPLGbWJ3Yr"
  },
  "message": "401 {\"type\":\"error\",\"error\":{\"type\":\"authentication_error\",\"message\":\"invalid x-api-key\"},\"request_id\":\"req_011Cg6WsZ1DozAaPLGbWJ3Yr\"}"
}
```

Request 2 — `fetch_web_page`, not strict — error:

```json
{
  "status": 401,
  "request_id": "req_011Cg6WsZn7gBRKWHH4EGjEh",
  "body": {
    "type": "error",
    "error": {
      "type": "authentication_error",
      "message": "invalid x-api-key"
    },
    "request_id": "req_011Cg6WsZn7gBRKWHH4EGjEh"
  },
  "message": "401 {\"type\":\"error\",\"error\":{\"type\":\"authentication_error\",\"message\":\"invalid x-api-key\"},\"request_id\":\"req_011Cg6WsZn7gBRKWHH4EGjEh\"}"
}
```

**Answer:** not yet known; a 401 is decided before the tools are read, so this run says nothing about the name `web_fetch`. A re-run with a valid key in `api_key.local` here, or in `ANTHROPIC_API_KEY`, answers it.
