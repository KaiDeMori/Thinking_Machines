# online_tools

The **online-tools feasibility spike** — Step 1 of `../../Online_tools_implementation_plan.md`, before any real app code changes. Nothing here ships.

Prior spikes (`../browser_direct_call/`, `../notebook_and_structured_output/`) already proved browser-direct calls, the tool-loop shape, and structured output. This one goes one level up: **native server-side tools** (`web_search_20260209`) mixed with a custom client tool in the same loop.

Design of record: `../../planning/platform/model_providers.md` (§ Server-side online tools), `../../planning/otis/realms/realms.md` (the online realm), `../../planning/otis/prompt_composition.md` (side-calls).

---

## The three questions

1. **Server tools through our loop shape.** A manual loop mirroring `drive_tool_loop` (`../../src/anthropic/anthropic_client_seam.ts`), with one dummy custom tool (`note_a_fact`) present alongside `web_search_20260209`. The forcing question asks the model to search, then call the custom tool. Confirm: the search resolves inline (a `web_search_tool_result` block appears in the same message that also carries the client `tool_use`), the custom tool arrives as an ordinary `tool_use` we dispatch ourselves, and replaying the assistant content — now carrying the `web_search_tool_result` block — back into the next request is accepted (no 400).
2. **`pause_turn`.** Whether it occurs at all, and whether the resume protocol (re-send the same messages plus the assistant response, with no extra user message appended) completes the turn.
3. **Citations.** Dump the full `web_search_tool_result` content and any final text block's `citations` array, to see what a concrete source citation contains.

## Build

One file — `index.html`. Vanilla HTML + the official `@anthropic-ai/sdk` loaded as an ESM module from a CDN (no build step), `dangerouslyAllowBrowser: true`. One key input, a model input (defaults to `claude-sonnet-5` — `web_search_20260209` needs Sonnet/Opus tier, Haiku is excluded), a **Run spike** button, and an append-only output box (Copy / Clear).

The loop dumps every content block it sees — `text` (with `citations` if present), `tool_use`, and anything else (`server_tool_use`, `web_search_tool_result`) as full JSON, since their exact shape is the thing under test. It explicitly flags a `pause_turn` resume and a post-search-result replay so both are easy to spot in the output.

## How to run

Serve over http (don't rely on `file://`) — e.g. the VS Code **LiveServer** used for the prior spikes — then open `online_tools/index.html`, paste a real key, and click **Run spike**.

## What to watch for

- **Round 1:** does the model's first message already carry a `server_tool_use` + `web_search_tool_result` pair alongside the `note_a_fact` `tool_use`, with `stop_reason: "tool_use"`? That would confirm search resolves inline within a single API round-trip.
- **`REPLAY OK`:** printed once a round following a `web_search_tool_result` completes without error — confirms the search-result block round-trips back to Anthropic cleanly.
- **`pause_turn`:** does it ever appear? If so, does the flagged resume (no new user message) reach `end_turn` within the round cap?
- **Citations:** does the final text carry a non-empty `citations` array, and what fields does one citation entry have (URL, title, snippet, encrypted content, …)?
- Any 400 naming an unsupported tool/field, or a missing HTTP status (the CORS-block signature carried over from the first spike).

## Definition of done

1. State plainly: **server tools round-trip through our loop shape** — yes/no, with the exact block sequence observed.
2. State plainly: **`pause_turn` resume works** — yes/no/never-observed, with what the resume request looked like.
3. State plainly: **what a citation contains**, and how its link would render.
4. Record all three in *Findings* below, then fold the reusable facts into `../../planning/platform/model_providers.md` (§ Server-side online tools).

---

## Findings

_(not yet run)_
