# moved_fetch_pair_replay

The **moved-pair experiment**: does the API accept a stored turn whose native `web_fetch` pair the upgrade handler has moved into a custom pair, the `tool_use` id keeping its `srvtoolu_` prefix, in a conversation turn's request and in a meeting's request? Nothing here ships.

Background: the upgrade handler of database version 2 (`../../src/storage/native_fetch_pair_upgrade.ts`) moves every native fetch pair of every stored turn, of every conversation and of the meeting: a `server_tool_use` block named `web_fetch` and its `web_fetch_tool_result` block. The call becomes a `tool_use` block with the call's id and input and the custom tool's name, `web_fetch`, and it ends the assistant message. The next message, from the user, holds one `tool_result` block for that id, whose content is the text the native tool seam (`interpret_web_fetch_tool_result` in `../../src/otis/web_fetch_tool.ts`) gives for the result. The blocks after the result continue in a new assistant message. The id is the server's, so it keeps its `srvtoolu_` prefix. Unmoved, the pair is rejected beside the custom `web_fetch` (`../old_transcript_beside_custom_web_fetch/`).

## The questions

Two requests, one moved transcript:

1. **Request 1** — `tools` as the conversation turn carries the online tools: the custom `web_fetch` and the native `web_search`. Is a moved pair whose `tool_use` id keeps the `srvtoolu_` prefix accepted?
2. **Request 2** — `tools` as the meeting carries them: its own custom tools, no web tool at all. Is the same moved transcript accepted, its `tool_use` block naming a tool that is not in `tools`?

## Build

One script — `run_experiment.mjs`, run with Node (v22.16.0) from the repo root against the installed `@anthropic-ai/sdk` (0.115.0), through `client.beta.messages.create`, as `run_otis_tool_turn` sends. Before any request it checks every copied value against the app's own, and stops if one differs.

### The move

The transcript is the handler's own move, which the script runs through the app's upgrade path:

- The move function, `move_native_fetch_pairs`, is not exported. The module exports `install_native_fetch_pair_upgrade_handler` alone, so the script runs the registered handler rather than importing the function.
- Plain Node does not load the module. The import fails before any of it runs: `TypeError: Cannot read properties of undefined (reading 'MODE')` at `resolve_initial_logging_enabled` in `../../src/diagnostics/otis_log.ts`, which runs when that module loads and reads `import.meta.env.MODE`, a value Vite supplies. The handler reaches `otis_log.ts` through `web_fetch_tool.ts` and `call_model.ts`. The same chain holds modules that reach `window` and `localStorage` inside their functions, `local_storage_seam.ts` and `otis_log.ts` among them.
- The script loads the app's modules itself, through `module.registerHooks`, with two stand-ins for what Vite does: an import without a file extension resolves to the `.ts` file it names, whose types Node's `stripTypeScriptTypes` removes; and `import.meta.env` holds `{ MODE: "test" }`, the mode Vitest runs in. With these the modules load as they stand. Loading them reaches no `window`, `document` or `localStorage`, and the upgrade's one browser API is IndexedDB, which `fake-indexeddb`, the in-memory IndexedDB of the app's tests, provides.
- The run: `install_native_fetch_pair_upgrade_handler()` registers the handler for version 2. `open_personal_data_database()` creates the database at its version, 1. A stored conversation and the stored `meet_otis` meeting are put in, each holding one turn whose `messages` are the first two messages of the previous experiment's transcript. An open at version 2 runs `run_version_change` in its `upgradeneeded`, as the tests of an upgrade handler run it (`../../src/storage/indexed_db.ts`), and that runs the handler. Both records are read back.
- The conversation's turn and the meeting's turn moved alike. Request 1 replays the conversation's, request 2 the meeting's. The stored turn, both moved turns and both requests are in `results.json`.

The moved turn, four messages where the stored turn had two:

```json
[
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
        "type": "tool_use",
        "id": "srvtoolu_01QuietUniverseFetch00001",
        "name": "web_fetch",
        "input": {
          "url": "https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html"
        }
      }
    ]
  },
  {
    "role": "user",
    "content": [
      {
        "type": "tool_result",
        "tool_use_id": "srvtoolu_01QuietUniverseFetch00001",
        "content": "Title: Notes on a Quiet Universe\nURL: https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html\n\nNotes on a Quiet Universe\n\nThe sky is quiet. After decades of listening, no signal has been found that anyone sent on purpose.\nThese notes take the silence as data rather than as a puzzle, and walk through three readings of it: life is rare, civilisations are brief, or the distances are too large for anyone to hear anyone else.\nThe last section argues for listening differently: for waste heat around stars, for slow probes, and for changes in the air of other worlds.",
        "is_error": false
      }
    ]
  },
  {
    "role": "assistant",
    "content": [
      {
        "type": "text",
        "text": "I have the page. What would you like to know about it?"
      }
    ]
  }
]
```

After it, as the next turn's new user message: "Thanks. In one sentence, what was that page about?"

### The request

The shape of the previous experiment, as `assemble_otis_prompt` (`../../src/otis/otis_prompt_assembler.ts`) builds it. Its request builder is copied; only the transcript and the tools differ.

- `model`: `claude-opus-5` — `otis_model`, the default Otis model of `../../src/anthropic/anthropic_models.ts`. Not a Fable model.
- `max_tokens`: 2048. The app sends `otis_model_max_tokens`, 16000.
- `thinking`: `{ type: "adaptive", display: "omitted", block_binding: { prefix_mismatch_behavior: "drop_block" } }` — `otis_conversation_thinking_config(otis_thinking_type)`.
- `output_config`: `{ effort: "max" }` — the highest of `selectable_reasoning_efforts`.
- `betas`: `["thinking-binding-controls-2026-08-01"]` — `thinking_binding_controls_beta`, sent by the SDK as the `anthropic-beta` header.
- `system`: one text block carrying `cache_control: { type: "ephemeral", ttl: "1h" }`, and the same `cache_control` at the top level — the default cache settings of `../../src/storage/technical_config_storage.ts` (`cache_enabled` true, `cache_TTL` `"1h"`). The system text is a one-line stand-in for the Otis prose.
- No `tool_choice`. The client runs with `maxRetries: 0`, so each send is exactly one HTTP request.

The model, the beta, the thinking configuration and the effort are compared with the values of the loaded `anthropic_models.ts`.

### The tools

- **Request 1**: `web_fetch_tool` of `../../src/otis/web_fetch_tool.ts` and `web_search_native_tool` of `../../src/anthropic/anthropic_models.ts`, as the loaded modules hold them, in the order of the previous experiment's request 1. They are the same two tools.
- **Request 2**: the meeting's custom tools, composed by `compose_tool_bundles` (`../../src/otis/tool_composition.ts`) from `otis_tool_bundles` and a bundle of `end_meeting_tool`, in the order `../../src/pages/onboarding/meet_otis_step.ts` composes them: `notebook_page_titles`, `notebook_read_page`, `notebook_create_page`, `notebook_write_page`, `notebook_delete_page`, `person_information_write`, `end_meeting`. `end_meeting_tool` is copied verbatim and checked line for line against `meet_otis_step.ts`, which builds a page and is not loaded. No native tool, and no tool named `web_fetch` or `web_search`.
- **Left out of request 2**: `read_realm`. In the app, `realm_tool_bundle` stands between `person_information_write` and `end_meeting`. Its tool's description and its `enum` list the realms of the `.realm.md` files under `../../otis/realms/`, and this experiment reads none of them. So the meeting's exact tools were not composed: seven of its eight tools went, verbatim.

Request 1, as sent:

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
          "type": "tool_use",
          "id": "srvtoolu_01QuietUniverseFetch00001",
          "name": "web_fetch",
          "input": {
            "url": "https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html"
          }
        }
      ]
    },
    {
      "role": "user",
      "content": [
        {
          "type": "tool_result",
          "tool_use_id": "srvtoolu_01QuietUniverseFetch00001",
          "content": "Title: Notes on a Quiet Universe\nURL: https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html\n\nNotes on a Quiet Universe\n\nThe sky is quiet. After decades of listening, no signal has been found that anyone sent on purpose.\nThese notes take the silence as data rather than as a puzzle, and walk through three readings of it: life is rare, civilisations are brief, or the distances are too large for anyone to hear anyone else.\nThe last section argues for listening differently: for waste heat around stars, for slow probes, and for changes in the air of other worlds.",
          "is_error": false
        }
      ]
    },
    {
      "role": "assistant",
      "content": [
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

Request 2, as sent, is the same with the meeting's moved turn, identical to the conversation's, and these tools:

```json
[
  {
    "name": "notebook_page_titles",
    "description": "List the titles of every page in your notebook. Cheap orientation before acting.",
    "strict": true,
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {},
      "required": []
    }
  },
  {
    "name": "notebook_read_page",
    "description": "Read the full markdown of one notebook page by its exact title.",
    "strict": true,
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "page_title": {
          "type": "string"
        }
      },
      "required": [
        "page_title"
      ]
    }
  },
  {
    "name": "notebook_create_page",
    "description": "Create a new, empty page with the given title. A page must be created before it can be written — start one only on purpose, never for trivia.",
    "strict": true,
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "page_title": {
          "type": "string"
        }
      },
      "required": [
        "page_title"
      ]
    }
  },
  {
    "name": "notebook_write_page",
    "description": "Replace a page's entire contents with full_page_content. The page must already exist. A write is the whole page, never an append — integrate what is worth keeping, don't accumulate.",
    "strict": true,
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "page_title": {
          "type": "string"
        },
        "full_page_content": {
          "type": "string"
        }
      },
      "required": [
        "page_title",
        "full_page_content"
      ]
    }
  },
  {
    "name": "notebook_delete_page",
    "description": "Delete a notebook page by its exact title.",
    "strict": true,
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "page_title": {
          "type": "string"
        }
      },
      "required": [
        "page_title"
      ]
    }
  },
  {
    "name": "person_information_write",
    "description": "Replace your whole read of the person with full_content — honest and lightly held. It arrives with the person's latest message, under 'Who I'm thinking with', so you never look it up; this tool is only how you revise it. A write is the whole thing, never an append — keep what is still true, fold in what is new, and keep it short.",
    "strict": true,
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "full_content": {
          "type": "string"
        }
      },
      "required": [
        "full_content"
      ]
    }
  },
  {
    "name": "end_meeting",
    "description": "End our first meeting. Call this in your closing turn, once you have set down your first sense of the person with person_information_write. Then leave them with one warm, forward-looking line — glad to have met them, and there whenever they have something to think through. Those words are the last thing they read before they go on.",
    "strict": true,
    "input_schema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {},
      "required": []
    }
  }
]
```

Left out, next to a real stored turn: the signed `thinking` block at the head of the assistant content, the response-only `caller` fields, the conversation opening, the recall message, and the timestamp block of each user message. Left out of the request: the Otis prose.

Request 2 runs unless request 1 fails with 401 or 403, a verdict on the key rather than the body. At most two requests per run, and no tool result is ever sent back. The key is read from `ANTHROPIC_API_KEY` alone; the script reads no key file and never prints or writes the key, and everything it prints or writes passes through a redaction first.

## How to run

From Git Bash at the repo root, with the key in a one-line file, set for the one Node process only:

```
ANTHROPIC_API_KEY="$(tr -d '\r\n' < <key file>)" node anthropic_experiments/moved_fetch_pair_replay/run_experiment.mjs
```

Without the key, the script runs the move, prints the moved turn and the tool names, and stops before any request.

## Findings

**Answer: accepted in both.** With the custom `web_fetch` and the native `web_search` in `tools`, the API accepts the moved pair whose `tool_use` id keeps the `srvtoolu_` prefix: HTTP 200. With the meeting's custom tools and no tool named `web_fetch` in `tools`, the same moved transcript is accepted as well: HTTP 200. In both, the model reads the moved page text.

**Run 1 (2026-10-17): answered. Both requests returned HTTP 200 with `stop_reason: "end_turn"`.** Model `claude-opus-5`, effort `max`, `max_tokens` 2048. The key came from `../custom_tool_named_web_fetch/tmp.txt` (gitignored), passed through `ANTHROPIC_API_KEY` for the one Node process only. Two requests in total.

Request 1 — the conversation turn's tools — response (HTTP 200, `request-id` `req_011Cg6vfKBUsCH8BtLQAbHTT`):

```json
{
  "model": "claude-opus-5",
  "id": "msg_011Cg6vfLNuqz4SgWvi7zvzG",
  "type": "message",
  "role": "assistant",
  "content": [
    {
      "type": "thinking",
      "thinking": "",
      "signature": "CAIS7gMK3gIIEhgCKkANf2Xvs7R7qiblhF3+UCaxrQSC3B1hXnUEiz/FfEKV5ToTnpgusFNwleg5FBemsatjMwdEqeEZpGKrBEJLCYqRMg1jbGF1ZGUtb3B1cy01OAFCCHRoaW5raW5nWiRlYzdhY2JjOS00MGQzLTQxYTktOTU0Yi01NTRlM2Q0M2IxYjWaAQ8KDWNsYXVkZS1vcHVzLTWoAfWYy9YGwgFYCA4QABoqAeOxAskJA083Be56BCatBVmnChLVA083C68YBCatBckPA083BQ5PBCatIAIyBBJxzyU6BN//6GxCBMklAFxKBJNyJANQA1oE2QXhVmAGaAFwAdoBYAoWcHJlZml4X2JlZm9yZV9ibG9ja192MRIgGDvrrcEFRl2EdrtIWHPmqZbaW8Uw+rYnOnoKRQD7pwMiADIgwsATyGqckuIvlm89hhd2j4t6RMkCrcwJe/oeCYr7Th9IAxIMiasuq50wCXtCmLfWGgwp2hnrvVBS2pnMU70iMPG4ZJ1uD8zRxdqx9a/lkCAmELqE4hivYWOSccgBU/4jmrWG3DIoI1NWtNEaB0XbACo9Jy2UFsa/xh2tDeU68jbTPcNvp+lFfLRyZPs1F3UJ0SF/R76/u2FsHe7jgf3VivqdYVoQt2Uqg97scHgRQhgB"
    },
    {
      "type": "text",
      "text": "It's a short set of notes treating the absence of detected alien signals as evidence rather than a mystery, "
    },
    {
      "citations": [],
      "type": "text",
      "text": "running through three readings of the silence — that life is rare, that civilisations are short-lived, or that distances are simply too great"
    },
    {
      "type": "text",
      "text": " — "
    },
    {
      "citations": [],
      "type": "text",
      "text": "before arguing for different search methods like waste heat around stars, slow probes, and atmospheric changes on other worlds"
    },
    {
      "type": "text",
      "text": "."
    }
  ],
  "container": null,
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "stop_details": null,
  "usage": {
    "input_tokens": 2,
    "cache_creation_input_tokens": 6570,
    "cache_read_input_tokens": 0,
    "cache_creation": {
      "ephemeral_5m_input_tokens": 0,
      "ephemeral_1h_input_tokens": 6570
    },
    "output_tokens": 163,
    "output_tokens_details": {
      "thinking_tokens": 17
    },
    "service_tier": "standard",
    "inference_geo": "global",
    "speed": "standard"
  },
  "input_transformations": [],
  "diagnostics": null
}
```

Request 2 — the meeting's tools — response (HTTP 200, `request-id` `req_011Cg6vfqZb5vYGkRMXMFUQm`):

```json
{
  "model": "claude-opus-5",
  "id": "msg_011Cg6vfquvZ1QVHaamHBiG4",
  "type": "message",
  "role": "assistant",
  "content": [
    {
      "type": "thinking",
      "thinking": "",
      "signature": "CAISkgoK3gIIEhgCKkAeqWgrKOzb9b4rydZaX0fCyP/AM3CMv9mw1shZ5bDjBmBDgX7hFli2c/0OYb8TdoxkAagZcElWk/ZmBmz0WpXtMg1jbGF1ZGUtb3B1cy01OAFCCHRoaW5raW5nWiRlYzdhY2JjOS00MGQzLTQxYTktOTU0Yi01NTRlM2Q0M2IxYjWaAQ8KDWNsYXVkZS1vcHVzLTWoAYGZy9YGwgFYCA4QABoqAeOxAheoA083Be56BCatBVmnChLVA083C68YBCatBckPA083BQ5PBCatIAIyBBJxzyU6BN//6GxCBMDA66ZKBOin3W1QB1oE2QXhVmAGaAFwAdoBYAoWcHJlZml4X2JlZm9yZV9ibG9ja192MRIgR4smJZvtq4hKvYqNpuYU0FI3oLTSULcv2zUqoJIp748iADIgwsATyGqckuIvlm89hhd2j4t6RMkCrcwJe/oeCYr7Th9IAxIM1eT6J5Z1S/MbhkD4Ggwczt/Br9MrEu/GBFQiMGRt4MdJB7bjMPuDm27lIj1ABItruJVX5ccA2SvfWSlpoVvyhZtQZuQjaact1jTJrSrgBviWSsSTvefk6muSSffeXcLFVkeD+i9SGCOaobX8R9/xEIR9g91WvksKxCjqhUwnZkgpeJJmWzS1PARCEEL6ZKvsFH4xexaBesX3x6w79X8GZQf9NwBQvlbi+d1roRcRgpHFGme139R1pHmJ0GFHvp8wWLZ0YB4pTk11VDKlwfELflzogSo1zFpD2oMatkIBBIRcovr/pUcfcN8Z1JNYqa5feksysoqM6sIXsNYcc8jApZMbv4WqROCpt6ASjmM6OkHGZa0o8JLIPapKGgs2cQo2eErQPE5uIwCn7eIfC/PyBPAFt0fTqubghHoHd26Ghgep3gGM3FXD5cK+3RW7xhGijRcGTr/iAFtnwX0icGuy7LItvPyaQmIeuLpRl//cPOzTxD0IWuh//hmrJ1/OHCUVQMr06kDXh8Q7XfrZ0GLt5B2OGKDYxRyKA5l5HFoD11m+iK4vDNNtv466xqCoNEEA3TIk/rAoR/rzhKC/QRhLRx7RJuBvNY9SL5l3Z33v7L+s3G1Bn6V5e6ZMUMA+bzC7EHPQizPEEmfC2gRDIjypaXxyAoyZniVpfojda7nrkmwzHQtm100hKvhorl1mtQz9HjnWjzFybtI67LG0gpoj8j4UiexZYE5aV34UZlQwXzC0IP1977IZPF81PHAGwqwFxC9noIf0USI1F8SczyJm73iH2jCg5mDil27xMhJCvgFrxdnhX7lB8pw2fikg19JecYPwi0Jb7wESt/Fw+rQiHOyff0RLR3INdq42ffdX3DU6ZuoZypWGJobO2c5qBKZXf6PI3jrrcXRa9KA9+egTnXAw1+4Ur8uy4OPkuf5MS0hepjifV5udpykW8a/wEQnsqEnXvDVBRgsGrU7liCqpgTAo/+yC0NnGWkZnMjJ6ZLw6mrSuAz5Yeqlsab+RoViIfw3Q5MRU7Ey4qFDTDoO0FNOqof36mj3ZuOfMzCiLIFbY9Il30MbwU5j4v74+nxKpS7Omqicxw62WTTMMhDLSSY1V9an6cB9XafXbUiC1VF+/akjJo4Dc+adIGb2ZXVh3rBj93IriNCVdveRclTml+MblaIyjsDqqbkR0w+W0L/+AMg/WwRh90u85w6XDL6KRyROg/LKGBURao9VgYGlDYXT3xQKRN46g8xEbSmHwPxgB"
    },
    {
      "type": "text",
      "text": "It's a short set of notes treating the absence of detected alien signals as evidence rather than a riddle, running through three explanations — life is rare, civilisations are short-lived, or space is simply too vast — and arguing we should look for indirect traces like stellar waste heat, slow probes, and altered atmospheres instead."
    }
  ],
  "container": null,
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "stop_details": null,
  "usage": {
    "input_tokens": 2,
    "cache_creation_input_tokens": 1563,
    "cache_read_input_tokens": 0,
    "cache_creation": {
      "ephemeral_5m_input_tokens": 0,
      "ephemeral_1h_input_tokens": 1563
    },
    "output_tokens": 381,
    "output_tokens_details": {
      "thinking_tokens": 278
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

- Both replies name the made-up page's content — the three readings, waste heat, slow probes, the changed air of other worlds — which only the moved `tool_result` block held, so that block reached the model in both. Each reply is one sentence, as asked.
- `input_transformations` is empty in both: nothing in the replayed prefix was dropped.
- The `srvtoolu_` id stands on a `tool_use` block and on the `tool_result` block that answers it, and drew no error in either request.
- Request 2's `tools` hold no tool named `web_fetch`, and the `tool_use` block named `web_fetch` drew no error.
- Request 1's reply comes in five `text` blocks; two of them carry an empty `citations` array. No `server_tool_use` block came back, so no search ran. Request 2's reply is one `text` block.
- Both requests wrote a 1-hour cache entry and read none: 6570 tokens for request 1, 1563 for request 2, with 2 uncached input tokens each. The previous experiment's request 2, 415 input tokens without tools, wrote none.

Not sent, so not answered here: the meeting's request with `read_realm` and the Otis prose; a moved turn that keeps its signed `thinking` block ahead of the `tool_use` block; a moved result with `is_error: true`, from a fetch error or a PDF source; a fetch made through `code_execution`.
