# old_transcript_beside_custom_web_fetch

The **old-transcript experiment**: does the API accept a conversation turn that replays a stored native `web_fetch` exchange, now that the turn carries a custom tool named `web_fetch` and no native `web_fetch`? Nothing here ships.

Background: the main turn carries the native `web_search` and the custom `web_fetch` (`build_online_coupled_bundle` in `../../src/otis/realm_tools.ts`); the native `web_fetch` runs only in the fetch request of the custom tool (`fetch_web_page` in `../../src/otis/web_fetch_tool.ts`). Conversations stored before that change hold assistant turns with a `server_tool_use` block named `web_fetch` and a `web_fetch_tool_result` block. `drive_tool_loop` (`../../src/anthropic/anthropic_client_seam.ts`) re-appends each response's `content` verbatim to the turn's messages, which `compose_turn_transcript` stores, and `replayed_prefix_from_turns` (`../../src/otis/conversation_turn.ts`) flattens every stored turn's `messages` into the prefix of the next request, so those blocks go out again on every later turn. The question is recorded in `../../Milestones/native_tool_seam.md`.

## The question

Does the API accept such a request, or reject it, and with what error? Two requests, one transcript:

1. **Request 1** — `tools` as the conversation turn carries the online tools: the custom `web_fetch` and the native `web_search`.
2. **Request 2** — the same transcript with no tools at all, as a turn that carries no online tool.

## Build

One script — `run_experiment.mjs`, run with Node from the repo root against the installed `@anthropic-ai/sdk` (0.115.0), through `client.beta.messages.create`, as `run_otis_tool_turn` sends. Before any request it checks every copied value against the app's source, line for line, and stops if one is missing.

The request shape, as `assemble_otis_prompt` (`../../src/otis/otis_prompt_assembler.ts`) builds it:

- `model`: `claude-opus-5` — `otis_model`, the default Otis model of `../../src/anthropic/anthropic_models.ts`. Not a Fable model.
- `max_tokens`: 2048. The app sends `otis_model_max_tokens`, 16000.
- `thinking`: `{ type: "adaptive", display: "omitted", block_binding: { prefix_mismatch_behavior: "drop_block" } }` — `otis_conversation_thinking_config("adaptive")`.
- `output_config`: `{ effort: "max" }` — the highest of `selectable_reasoning_efforts`.
- `betas`: `["thinking-binding-controls-2026-08-01"]` — `thinking_binding_controls_beta`, sent by the SDK as the `anthropic-beta` header.
- `system`: one text block carrying `cache_control: { type: "ephemeral", ttl: "1h" }`, and the same `cache_control` at the top level — the default cache settings of `../../src/storage/technical_config_storage.ts` (`cache_enabled` true, `cache_TTL` `"1h"`). The system text is a one-line stand-in for the Otis prose.
- No `tool_choice`. The client runs with `maxRetries: 0`, so each send is exactly one HTTP request.

The transcript, three messages:

- user: a request to fetch `https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html`.
- assistant, as the app stored a turn while its main turn carried the native `web_fetch`: a `text` block; a `server_tool_use` block named `web_fetch` with the URL as `input.url`; a `web_fetch_tool_result` block whose `content` is a `web_fetch_result` (`url`, `retrieved_at`, and a `document` with a `text` source and a `title`), the shape recorded in `../citations_and_structured_outputs/`; a closing `text` block. The page text is made up; the page was never fetched. The closing text does not restate the page, so a reply that names the page's content has it from the replayed `web_fetch_tool_result` block.
- user: "Thanks. In one sentence, what was that page about?"

Left out, next to a real stored turn: the signed `thinking` block at the head of the assistant content, the response-only `caller` fields, the document's `citations` field, the conversation opening, the recall message, and the timestamp block of each user message.

The tools of request 1 are `web_fetch_tool` of `../../src/otis/web_fetch_tool.ts` verbatim and `web_search_native_tool` of `../../src/anthropic/anthropic_models.ts`. The app's conversation turn (`run_conversation_turn` in `../../src/otis/conversation_turn.ts`) carries these two among others — the notebook, person information, conversation history, manual, flow streaming and `ruse_generator` tools, `read_realm`, and the native `code_execution_20260521` — and none of them is a native `web_fetch`. Request 2 has no `tools` field. A meeting turn in the code (`../../src/pages/onboarding/meet_otis_step.ts`) carries the notebook, person information, `read_realm` and `end_meeting` tools and no online tool.

Request 1, as sent (request 2 is the same without `tools`):

```json
{
  "model": "claude-opus-5",
  "max_tokens": 2048,
  "thinking": {
    "type": "adaptive",
    "display": "omitted",
    "block_binding": {
      "prefix_mismatch_behavior": "drop_block"
    }
  },
  "output_config": {
    "effort": "max"
  },
  "system": [
    {
      "type": "text",
      "text": "You are Otis, a thinking companion. Reply briefly.",
      "cache_control": {
        "type": "ephemeral",
        "ttl": "1h"
      }
    }
  ],
  "messages": [
    {
      "role": "user",
      "content": [
        {
          "type": "text",
          "text": "Could you fetch https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html for me?"
        }
      ]
    },
    {
      "role": "assistant",
      "content": [
        {
          "type": "text",
          "text": "I'll fetch that page."
        },
        {
          "type": "server_tool_use",
          "id": "srvtoolu_01QuietUniverseFetch00001",
          "name": "web_fetch",
          "input": {
            "url": "https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html"
          }
        },
        {
          "type": "web_fetch_tool_result",
          "tool_use_id": "srvtoolu_01QuietUniverseFetch00001",
          "content": {
            "type": "web_fetch_result",
            "url": "https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html",
            "retrieved_at": "2026-10-12T09:14:03Z",
            "content": {
              "type": "document",
              "source": {
                "type": "text",
                "media_type": "text/plain",
                "data": "Notes on a Quiet Universe\n\nThe sky is quiet. After decades of listening, no signal has been found that anyone sent on purpose.\nThese notes take the silence as data rather than as a puzzle, and walk through three readings of it: life is rare, civilisations are brief, or the distances are too large for anyone to hear anyone else.\nThe last section argues for listening differently: for waste heat around stars, for slow probes, and for changes in the air of other worlds."
              },
              "title": "Notes on a Quiet Universe"
            }
          }
        },
        {
          "type": "text",
          "text": "I have the page. What would you like to know about it?"
        }
      ]
    },
    {
      "role": "user",
      "content": [
        {
          "type": "text",
          "text": "Thanks. In one sentence, what was that page about?"
        }
      ]
    }
  ],
  "betas": [
    "thinking-binding-controls-2026-08-01"
  ],
  "cache_control": {
    "type": "ephemeral",
    "ttl": "1h"
  },
  "tools": [
    {
      "name": "web_fetch",
      "description": "Fetch one web page by its URL. The result is the page's title, when it has one, and its URL, then a blank line, then the whole text of the page. When the page cannot be fetched, the result says so in one sentence.",
      "strict": true,
      "input_schema": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "url": {
            "type": "string",
            "description": "The full URL of the web page, scheme included."
          }
        },
        "required": [
          "url"
        ]
      }
    },
    {
      "name": "web_search",
      "type": "web_search_20260318"
    }
  ]
}
```

Request 2 runs unless request 1 fails with 401 or 403, a verdict on the key rather than the body. At most two requests per run, and no tool result is ever sent back. The key is read from `ANTHROPIC_API_KEY` alone; the script reads no key file and never prints or writes the key, and everything it prints or writes passes through a redaction first. Both requests with their full response or error land in `results.json` beside the script.

## How to run

From Git Bash at the repo root, with the key in a one-line file, set for the one Node process only:

```
ANTHROPIC_API_KEY="$(tr -d '\r\n' < <key file>)" node anthropic_experiments/old_transcript_beside_custom_web_fetch/run_experiment.mjs
```

## Findings

**Answer: rejected with the conversation turn's online tools, accepted without tools.** With the custom `web_fetch` and the native `web_search` in `tools`, the API rejects the replayed native `web_fetch` exchange with HTTP 400 `invalid_request_error`: "messages.1.content.1: \`server_tool_use\` block references \`web_fetch\`, but \`web_fetch\` is not defined in \`tools\` as a server tool. Use a \`tool_use\` block for client-executed tools." The same transcript with no tools at all is accepted, and the model reads the replayed page.

**Run 1 (2026-10-17): answered. Request 1 returned HTTP 400; request 2 returned HTTP 200.** Model `claude-opus-5`, effort `max`, `max_tokens` 2048. The key came from `../custom_tool_named_web_fetch/tmp.txt` (gitignored), passed through `ANTHROPIC_API_KEY` for the one Node process only. Two requests in total.

Request 1 — the custom `web_fetch` and the native `web_search` — error:

```json
{
  "status": 400,
  "request_id": "req_011Cg6kJk8AVdkZqrYUvUPHr",
  "body": {
    "type": "error",
    "error": {
      "type": "invalid_request_error",
      "message": "messages.1.content.1: `server_tool_use` block references `web_fetch`, but `web_fetch` is not defined in `tools` as a server tool. Use a `tool_use` block for client-executed tools."
    },
    "request_id": "req_011Cg6kJk8AVdkZqrYUvUPHr"
  },
  "message": "400 {\"type\":\"error\",\"error\":{\"type\":\"invalid_request_error\",\"message\":\"messages.1.content.1: `server_tool_use` block references `web_fetch`, but `web_fetch` is not defined in `tools` as a server tool. Use a `tool_use` block for client-executed tools.\"},\"request_id\":\"req_011Cg6kJk8AVdkZqrYUvUPHr\"}"
}
```

Request 2 — no tools — response (HTTP 200, `request-id` `req_011Cg6kJmzXtegSgif1Nrz13`):

```json
{
  "model": "claude-opus-5",
  "id": "msg_011Cg6kJnHu1LC9X7qBs293y",
  "type": "message",
  "role": "assistant",
  "content": [
    {
      "type": "thinking",
      "thinking": "",
      "signature": "CAISvwUK2AIIEhgCKkCHaoq9Llw8st+0OWVUq0JsWqn8oJDhgyvUIoR071AbiYX7AMizvge1dGxalWk0FN5NLMEvZjXgEjyc2SthY0MuMg1jbGF1ZGUtb3B1cy01OAFCCHRoaW5raW5nWiRlYzdhY2JjOS00MGQzLTQxYTktOTU0Yi01NTRlM2Q0M2IxYjWaAQ8KDWNsYXVkZS1vcHVzLTWoAaDZytYGwgFSCAwQABokAeOxAtqKA083Be56BCatBVmnDbM3DtoGBckPA083BQ5PBCatIAIyBBJxzyU6BN//6GxCBDgzI4pKBDgzI4pQAFoE2QXhVmAEaAFwAdoBYAoWcHJlZml4X2JlZm9yZV9ibG9ja192MRIg+3nb7f61Ax16HgGwlM4Ud8IYGipXQ5R5rJBrEew5b4siADIgwsATyGqckuIvlm89hhd2j4t6RMkCrcwJe/oeCYr7Th9IAxIMw0tCoJWinp2x59eZGgzUDt8TPHxrEVzVpyoiMMvz/Zs/5kZOHsAfigRiu15NMIla/ZzHmS6Am5lRTyKPUv3XOFky+jJbjtdXPXXvLyqTAtO1aiz5fAy3pzzdsqgSrEjOEdvH3bDb/vCj2wq0ukk57z/84a5dqaglT3xXCyzMugQ0DoNsdbD4uZ4x23uQF8xZsMBURncG9tmuG9QdqSNPzMIu2cM73on780tUv99pdnVtcyfNfG+HyhnxJ7YsDjM2NlusB519qr0ZwIBCk9u2wmLejcNK9/ETh7KojdkZtd/T+la3U9aZx1TvQT+9Lkq28AF4kH2LJ8USVVkM4Zp/KVjq/4ATKHGU28FWOLZR/4MWxszysFqP8351cn143WiJSgzrU+65AMWPZAI5/H+s73DLepHBF/TXbChdVGBzE+o/gKFJ9/JqkW7Wi8cvL7W5a9m6udiPd0AA2BDgdWupa00FGAE="
    },
    {
      "type": "text",
      "text": "It's a short piece treating the absence of detected alien signals as evidence rather than mystery — weighing three explanations (life is rare, civilisations are short-lived, distances too vast) and proposing we search instead for waste heat, slow probes, and altered planetary atmospheres.\n\nWorth noting: what came back was quite short — more abstract than full paper — so there may be more on the page than I received."
    }
  ],
  "container": null,
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "stop_details": null,
  "usage": {
    "input_tokens": 415,
    "cache_creation_input_tokens": 0,
    "cache_read_input_tokens": 0,
    "cache_creation": {
      "ephemeral_5m_input_tokens": 0,
      "ephemeral_1h_input_tokens": 0
    },
    "output_tokens": 213,
    "output_tokens_details": {
      "thinking_tokens": 86
    },
    "service_tier": "standard",
    "inference_geo": "global",
    "speed": "standard"
  },
  "input_transformations": [],
  "diagnostics": null
}
```

Details:

- The 400 names the `server_tool_use` block at `messages.1.content.1`, counted from zero: the assistant message at index 1, its second block. It does not name the `web_fetch_tool_result` block after it. The binding error recorded in `../thinking_block_binding/` counts messages from one; this one does not.
- The custom tool named `web_fetch` in `tools` did not satisfy the check: the message asks for `web_fetch` as a server tool and points at a `tool_use` block for a client tool.
- Request 2's reply names the made-up page's content — the three readings, waste heat, slow probes, atmospheres — which only the replayed `web_fetch_tool_result` block held, so that block reached the model. `input_transformations` is empty: nothing in the replayed prefix was dropped. The reply runs to two paragraphs although one sentence was asked for.
- No cache write or read on request 2 (`cache_creation_input_tokens` 0, 415 input tokens).

Not sent, so not answered here: a request whose `tools` hold no tool named `web_fetch` at all, such as the meeting turn's tools; a stored `web_fetch` call made through `code_execution` (dynamic filtering, `caller` `code_execution_20260120`); a stored turn whose fetch result holds a PDF source; a replayed turn that also carries its signed `thinking` block and `caller` fields.
