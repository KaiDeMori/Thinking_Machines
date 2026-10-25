# Cache TTL refresh with `max_tokens: 0`

## TL;DR

- Technique: re-send the previous request with `max_tokens: 0` shortly before the cache entry expires.
- Effect: the request reads the entry, restarts its timer, and bills only a cache read. No output tokens.
- The skill recommends it on Claude Fable 5.1 and Claude Mythos 5.1, instead of the 1-hour TTL, for 5-60 minute gaps.
- A `max_tokens: 0` request is documented on `claude-opus-5-5`. Refreshing an **existing** Opus entry this way is an untested inference (section 7).
- Requires: `stream` off, no structured outputs, not inside a Message Batches request.
- Request shape matters: `cache_control` placement and identical `thinking` / `effort` (section 3).

## Provenance

- Source: skill `claude-api`, file `shared/prompt-caching.md`.
  Load the skill to get its base directory.
  Sections are cited by name, not by line number.
- Read on 2026-10-21. The sections "Choosing the TTL" and "Pre-warming the cache" were read in full.
  The rest of the file was only searched.
  The live prompt-caching docs page was **not** read.
- Tags:
  - **[stated]**: taken from the skill.
  - **[derived]**: follows from stated rules. The skill does not say it in so many words.
- Prerequisite: `cache_TTL_reset_explained.md` (timer rules).

## 1. Why it works

- **[stated]** A cache read refreshes the entry's timer at no additional cost, on either TTL.
- **[stated]** `max_tokens: 0` runs prefill and returns immediately.
  Response: `content: []`, `stop_reason: "max_tokens"`, populated `usage`.
  Zero output tokens are billed.
  On a cold prefix, prefill writes the cache (normal write charge on `cache_creation_input_tokens`).
- **[stated]** It replaces the older `max_tokens: 1` workaround (no single-token reply to discard, no output tokens billed, intent is unambiguous).
- **[stated]** On Fable 5.1 and Mythos 5.1, the keep-alive "refreshes the entry's timer and bills only a cheap cache read".
- **[derived]** On a warm prefix, prefill is a cache read, so the same request restarts the timer.
- **[derived]** The cached prefix must be byte-identical to the entry. Caching is a prefix match.

## 2. Recipe (Claude Fable 5.1 / Claude Mythos 5.1)

1. **[stated]** Send the real requests with the default 5-minute TTL.
2. **[stated]** While the user is idle, re-send the previous request with `max_tokens: 0` shortly before the entry would expire.
3. **[stated]** Send the keep-alive with `stream` off.
4. **[derived]** Schedule by start-to-start gap. Each keep-alive must **start** less than 5 minutes after the start of the last request that wrote or read the entry.
   The skill's wording for scheduled re-warms: "re-warm just under the TTL".
5. **[derived]** Each keep-alive restarts a fresh 5-minute timer from its own start. Repeat until the idle budget is spent. The next real request after that is a cold miss.

## 3. Request shape (stated, "Pre-warming the cache")

- Put `cache_control` on the **last block shared with the real request** (system prompt or tool definitions).
  Not on a placeholder user message.
  Not via top-level automatic caching: that keys the cache to the placeholder.
- A placeholder user message can be any non-whitespace string. It is read during prefill and never answered.
  Relevant for the pre-warm form. The keep-alive form re-sends the previous request, so no placeholder is needed.
- Send the same `thinking` and `effort` as the real traffic.
  Both are rendered into the prompt. A mismatch can write an entry the real traffic never hits.
- Extended thinking (`thinking.type: "enabled"`) cannot be matched, because `max_tokens: 0` rejects it.
  Whether a warm-up still helps that traffic is not stated per model.
  Check `cache_read_input_tokens` on the first real request.
- Skill example: `claude-opus-5-5`, `max_tokens=0`, `thinking={"type": "adaptive"}`, `output_config={"effort": "high"}`, system block with `cache_control: {"type": "ephemeral"}`, placeholder message `"warmup"`.

## 4. Constraints (stated)

`max_tokens: 0` is an `invalid_request_error` together with any of:

- `stream: true`
- `thinking.type: "enabled"`
- `output_config.format`
- `tool_choice` of `{"type":"tool"}` or `{"type":"any"}`
- a request inside a Message Batches request

On Fable 5.1 and Mythos 5.1, only these can still arise: `stream: true`, structured outputs, Batches.
Forced `tool_choice` and `thinking.type: "enabled"` are already 400s on these models.

Handling:

- `stream` is a transport option, not part of the cached prefix. Dropping it for the keep-alive request costs nothing.
- Request uses structured outputs, or runs inside Batches: it cannot be reshaped. Use the 1-hour TTL instead.

## 5. Cost (stated)

- Cache reads: 0.025x base input on Fable 5.1 and Mythos 5.1 ($0.25/MTok).
  0.05x on Claude Opus 5.5 ($0.20/MTok).
  ~0.1x elsewhere.
- Cache writes: 1.25x (5-minute TTL), 2x (1-hour TTL).
- Skill's reasoning: with reads this cheap, a miss is expensive relative to a hit, and a read is nearly free.
- Skill's conclusion: at Fable 5.1 prices the keep-alive beats the 1-hour TTL "unless pauses regularly approach an hour".
- Not in the passages read: break-even arithmetic.
  The skill points to the prompt-caching docs page (row in `shared/live-sources.md`) for a sample-workload cost comparison and an example keep-alive request.

## 6. When not to use it (stated for pre-warming, applies equally here)

- Traffic is continuous (requests no more than one TTL apart): real requests keep the cache warm. Do not add an interval re-warm.
- The prefix is below the cacheable minimum: nothing is cached.
- The prefix varies per request or per user: nothing shared to keep alive.
- The idle gap is over an hour: the 1-hour TTL does not cover it. Re-warm on a schedule or accept the cold miss.

## 7. Opus and other models

- **[stated]** The skill's keep-alive recommendation names only Fable 5.1 and Mythos 5.1.
  For 5-60 minute gaps on other models, the documented option is the 1-hour TTL.
- **[stated]** A `max_tokens: 0` request is documented on `claude-opus-5-5` (the code example in "Pre-warming the cache").
- **Not shown, not excluded:** Opus 5, 4.8, 4.7, 4.6.
  The rejected-combination list has no model-specific entry.
  `thinking.type: "enabled"` is accepted only on Claude 4.6 and earlier, so it cannot arise on Opus 4.7 and later.
- **[derived, untested]** A `max_tokens: 0` request against an **existing** Opus entry reads it and restarts the timer.
  The skill states this only for Fable 5.1 and Mythos 5.1.
- **[stated]** The minimum cacheable prefix is model-dependent. A shorter prefix silently does not cache.
  4096 tokens on Opus 4.6. 1024 on Opus 4.8. 512 on Opus 5 and on "the newest models".
  Use a prefix of at least 4096 tokens in a test, to be safe on any Opus.

## 8. Verification test (proposal, not from the skill; 5-minute TTL)

Read from each response: `usage.cache_creation_input_tokens`, `usage.cache_read_input_tokens`, `usage.input_tokens`, `usage.output_tokens`.
`usage.cache_creation` splits writes by TTL.

1. t = 0: real request, `cache_control` on the system block, normal `max_tokens`.
   Expect `cache_creation_input_tokens` > 0.
2. t = about 4 min: the same request with `max_tokens: 0`, `stream` off.
   Expect `cache_read_input_tokens` > 0, `output_tokens` = 0, `content` = `[]`, `stop_reason` = `"max_tokens"`.
   This shows the request is accepted and reads the cache.
3. t = about 7 min: the real request again.
   `cache_read_input_tokens` > 0 means the entry outlived its original expiry at t = 5. The keep-alive extended the timer.
4. Control: repeat steps 1 and 3 without step 2. Expect a miss at t = about 7.
