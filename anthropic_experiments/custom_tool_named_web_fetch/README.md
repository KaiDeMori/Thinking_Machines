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

**Answer: yes; a custom tool named `web_fetch` is accepted in a request with no native `web_fetch` tool, with and without `strict: true`, and the call comes back to the client as a plain `tool_use` block named `web_fetch` (outcome 2), not as a `server_tool_use` block.**

**Run 2 (2026-10-16): answered. Both requests returned HTTP 200 with `stop_reason: "tool_use"`.** Model `claude-fable-5-1`, `max_tokens` 300. The key came from `tmp.txt` beside the script (gitignored), passed through `ANTHROPIC_API_KEY` for the one Node process only. Request 1 returned 200, so request 2 was the same request with `strict: true`. Two requests in total.

Both replies carry three blocks: `thinking` (empty text, with a signature), `text`, `tool_use`. A `thinking` block came back although the request sent no `thinking` parameter (`thinking_tokens`: 27). Neither reply carries a `server_tool_use` block; `container` is `null` in both. The two replies are identical apart from ids and signatures.

Request 1 — `web_fetch`, not strict — response:

```json
{
  "model": "claude-fable-5-1",
  "id": "msg_011Cg6YGHETdfj7N1DWYotHJ",
  "type": "message",
  "role": "assistant",
  "content": [
    {
      "type": "thinking",
      "thinking": "",
      "signature": "CAQSpQUKEAgSGAI4AUIIdGhpbmtpbmcSDJGx+UEHkyCDBf8+JxoMhs+1e1AxawaalIcvIjBwqB4Y3obXPjOwXGeSI850cZ3zQqvxuz+La73ZXRQMcc+HpFgnOUSt0ui88FcGl8EqwgRng8A1APXV8Of6R/l/QN5gpdBT2AgncDhQdoe9CE7AHpWl+OImCQ4sjVL6PsfeB3WembnwwA8fZwmyHZIcTCn7hj04C8PlXtuS7PUV/FuSmvVvEqSBxj+ht/1yihR0UDGkWTbquCkITF4ieHba3+nl93CodzgEzb7S2pMHpV+Mu/4MM3/LZPjkwqO0PNgnZ5XsSetJ6gVLoMazUtDWTyxLObrdtJ7YEuVoiHL6RqflrQKLcXkGqr3q5B7yrw4GpFZBEwUJq2lPM1LJsz3soOO0Pp6Aw1Ar6Rl1VjHF8HF7jpekuA9G3wBeqxY9J3nTh5Ik4eZJBuOd1fSGMVJkdpCACOmboqBQon3P35DyCLAXc1uGwtb2o5sUuqQjAHvN0N/3/RapvDfjwmfDyRGO9gm1P7X0JncgVxBOgNNDz8eEw5ry50FWqmhWthXLgOhOAjik73BM9pUkah41V7nmZ78YuUAeFAZdfURhOebs5vDK9gzKrMZ6iGLErMwcvxYcKGrTEf3Ns5r1haG7yhvF/FlgzMFnUvaoMPDsxLW8d/jdUi0Vr1wvAgC9nQw32PfvzQC5XaEBGbNmcWtohdMjgVgBqomxTXUordd3UkHV9PQQe03i2xCNhW/vdCqN67zXDdXwpyHHZR3Am6S2U9skA0+NcA80Pv6CJ9m8ja28uOtxd0g3KRDtzc4GdA8XSuRP6U/z/Z2wajM7aKzCWCEeKO4SRSrlR4c93CET8Ty2yEAvztUEviliOEnw9VUThCTcUWNykhgB"
    },
    {
      "type": "text",
      "text": "I'll fetch that page for you."
    },
    {
      "type": "tool_use",
      "id": "toolu_017AZSiwXWE5zmFZ8S2fQ8wa",
      "name": "web_fetch",
      "input": {
        "url": "https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html"
      },
      "caller": {
        "type": "direct"
      }
    }
  ],
  "container": null,
  "stop_reason": "tool_use",
  "stop_sequence": null,
  "stop_details": null,
  "usage": {
    "input_tokens": 431,
    "cache_creation_input_tokens": 0,
    "cache_read_input_tokens": 0,
    "cache_creation": {
      "ephemeral_5m_input_tokens": 0,
      "ephemeral_1h_input_tokens": 0
    },
    "output_tokens": 122,
    "output_tokens_details": {
      "thinking_tokens": 27
    },
    "service_tier": "standard",
    "inference_geo": "global",
    "speed": "standard"
  },
  "diagnostics": null
}
```

Request 2 — `web_fetch`, `strict: true` — response:

```json
{
  "model": "claude-fable-5-1",
  "id": "msg_011Cg6YGRmQQ5dCDbWhc4PWE",
  "type": "message",
  "role": "assistant",
  "content": [
    {
      "type": "thinking",
      "thinking": "",
      "signature": "CAQSpQUKEAgSGAI4AUIIdGhpbmtpbmcSDH2cakpM8Ygwiozl7BoMNVUW2UMYBcryrIDsIjAAd5bar9zCukIO306UQxN/IiVyAgakjAcE+ejSX5uE6HIZHu64DJr9yxR+E75I47cqwgRRvB6OSMOoi1Nad/buhdmUBEEqvorDC64ZQpAiaQ2wvBVFvMPinDtB9OLUekNScg8xhFwA0FxchZo7cWodnoSZbP1Im4d73VlzIqjf8Qwb1yW0Au/FbOkdvUDqkdGcPreaYUZEx2G+ObITdlLkP5uTKVEod18fy5jd73SlN0/gTvxhI/pnuAfF8Gp+es9RQCDn8G4ZI8ZESq9HkLBQKmo/Tbpt/7jZBOZ7JgTz1/MZqI9+1H0tJ0+mrWrYs+ENAzr98T8zJgPYaSotvWtNCt5ye3+/M4xBqqh/DB0e45BwlMIfWYggZ7mdLE7KOxZMmGFy15pEPu4uweHbCEtsrU+rhECZ9OX2M0HqRxj1fHm/Qj29bZIJFkNxRZOQ6mpfdhcq2iRHM2hsaXiZuO9nt9qekbpTYcKlwKMmr3eRqaR3s3F21bu/zVnOGWTOA6B6W04b1/18YOqCDrY4WXy026I872givMrD+RcKTSEhEtzq4y4Ow5/nIf+QsDBd33r6UBjLkc22Uv+6BSdRgiBh6QLBuCbsd3XR4A3ryc6yhQRdQMavsLES3P6eK3jVw+PdAvaueRirgP6ZuzVTFQ9P2LUyk0989jUYfsgUSJB4ZkSPQsVnHPQLP9I/5G2tTXtzomsrW7645BGEnb+COVMdo9ODeeAqdop7xO7n9ISSCMxcjgEGH3ilcx6kr0cFAOG1II+IwlzEhmeUuBaeep8rlCOUv1aUE6+oe5jwG12UVCB54EwNrLHZI8q1DKMpdvRaGBMIiRgB"
    },
    {
      "type": "text",
      "text": "I'll fetch that page for you."
    },
    {
      "type": "tool_use",
      "id": "toolu_01QzMgFCLnEYHpKR2CkPAqsz",
      "name": "web_fetch",
      "input": {
        "url": "https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html"
      },
      "caller": {
        "type": "direct"
      }
    }
  ],
  "container": null,
  "stop_reason": "tool_use",
  "stop_sequence": null,
  "stop_details": null,
  "usage": {
    "input_tokens": 431,
    "cache_creation_input_tokens": 0,
    "cache_read_input_tokens": 0,
    "cache_creation": {
      "ephemeral_5m_input_tokens": 0,
      "ephemeral_1h_input_tokens": 0
    },
    "output_tokens": 122,
    "output_tokens_details": {
      "thinking_tokens": 27
    },
    "service_tier": "standard",
    "inference_geo": "global",
    "speed": "standard"
  },
  "diagnostics": null
}
```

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

Run 1 answer: none; a 401 is decided before the tools are read, so run 1 says nothing about the name `web_fetch`. Run 2 above answers it.
