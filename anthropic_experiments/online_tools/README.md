# online_tools

The **online-tools feasibility spike** — Step 1 of `../../Online_tools_implementation_plan.md`, before any real app code changes. Nothing here ships.

Prior spikes (`../browser_direct_call/`, `../notebook_and_structured_output/`) already proved browser-direct calls, the tool-loop shape, and structured output. This one goes one level up: **native server-side tools** (`web_search_20260209`) mixed with a custom client tool in the same loop.

Design of record: `../../documentation/platform/model_providers.md` (§ Server-side online tools), `../../documentation/otis/realms/realms.md` (the online realm), `../../documentation/otis/prompt_composition.md` (side-calls).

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
4. Record all three in *Findings* below, then fold the reusable facts into `../../documentation/platform/model_providers.md` (§ Server-side online tools).

---

## Findings

**Result (2026-07-16): all three questions answered on `claude-sonnet-5`, browser-direct.** No blockers — server tools round-trip through our loop shape as designed.

### 1 — Server tools through the loop shape

One API call was enough to carry the whole thing. Round 1's single response held, in this order: a `server_tool_use` block (the model's own search call — `id`, `name: "web_search"`, `input: { query }`), a `web_search_tool_result` block (`tool_use_id` matching the `server_tool_use` id; `content` an array of up to `max_uses`-bounded `web_search_result` entries, each `{ type, title, url, encrypted_content, page_age }`, plus a `caller: { type: "direct" }` field), several `text` blocks, and finally the client `tool_use` for `note_a_fact` — all in **one message**, with `stop_reason: "tool_use"`. The stop reason is driven by the *pending client tool*, not the server tool — the search had already resolved inline before the model finished generating.

`page_age` varies per result: a relative string (`"2 weeks ago"`), an absolute date (`"August 13, 2025"`), or `null` when unknown. `encrypted_content` is opaque and large (300–7,300+ characters in this run across 10 results) — it is not meant to be read, only round-tripped back to Anthropic verbatim.

Replaying that assistant content (the message containing the `web_search_tool_result` block) plus the `note_a_fact` tool result back to Anthropic in round 2 was accepted without error (`REPLAY OK`) and produced a clean `end_turn`. So: search resolves inline, the custom tool arrives as an ordinary `tool_use` we dispatch ourselves, and replay works.

**Unplanned finding:** the model's answer text arrives split across multiple separate `text` blocks (here: `"The atomic number of gold is "`, `"79"`, `"."`), and only the block carrying the actual grounded claim has a non-empty `citations` array — the surrounding blocks don't. Rendering needs to walk each text block's own `citations`, not just citation-annotate the concatenated final string. The model also spontaneously used markdown bold (`**79**`) in the round-2 answer, unprompted — worth remembering if the app renders this text as plain text rather than markdown.

### 2 — `pause_turn`

**Not observed** in this run — a single-search, two-round turn resolved in ~8.6 s without ever pausing. This is a light-weight case (`max_uses: 1`, one short unambiguous query), so the absence isn't proof `pause_turn` can't happen — only that it isn't the common case for a quick single search. Per the spike's own definition of done, "never-observed" is an acceptable answer here; forcing a longer multi-search turn to actually trigger one is a possible follow-up, not a blocker for Step 2.

### 3 — Citations

One concrete citation, attached to the `"79"` text block:

```json
{
  "type": "web_search_result_location",
  "cited_text": ") and atomic number 79. ",
  "url": "https://en.wikipedia.org/wiki/Gold",
  "title": "Gold - Wikipedia",
  "encrypted_index": "…(elided, 200 chars total)"
}
```

`cited_text` is the human-readable excerpt that grounds the claim (renderable as-is); `url`/`title` are what a citation link needs; `encrypted_index` is another opaque, round-trip-only blob (not for display).

### What this means for the build

No blockers for Step 2 (typed model catalog) onward. The `Online_model_id` / `Auxiliary_model_id` split in `model_providers.md` already anticipates the Sonnet/Opus-only constraint. `drive_tool_loop` needs one addition: an `else if (message.stop_reason === "pause_turn")` branch that resumes by re-appending the assistant content and re-calling with no new user message — the same shape this spike used, now confirmed accepted by the API even though this run never exercised the pause path itself. Rendering needs to join text blocks and walk each one's own `citations`, not treat the reply as one flat string plus one flat citation list.
