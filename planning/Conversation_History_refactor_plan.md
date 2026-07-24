# Conversation history — architecture overhaul

This is not a milestone. It replaces how Otis's conversation state is persisted and replayed, end to end. It touches the storage schema, the request-assembly path, and the tool loop. Nothing here is additive to the existing design — the existing design is what's being replaced.

## Why

Two concrete problems, not a general cleanup:

- **Topic drift.** The current persistence path (`Stored_turn` in `src/storage/topic_store.ts`, rebuilt into request messages by `build_conversation` in `src/otis/topic_turn.ts`) stores a lossy, UI-shaped summary of each turn — `otis_reply: string` plus a flattened `tool_entries` array — and re-synthesizes a brand-new `MessageParam[]` from that summary on every subsequent request: fabricated `tool_use`/`tool_result` ids, re-escaped text, no thinking blocks, no `redacted_thinking` blocks. This has never been a replay of what was actually exchanged with the API. Thinking blocks in particular are discarded entirely — `extract_all_text` in `src/anthropic/anthropic_client_seam.ts` keeps only `type: "text"` blocks — even though `otis_thinking_type` (`src/anthropic/anthropic_models.ts`) requests adaptive thinking on every turn.
- **No caching.** `assemble_otis_prompt` (`src/otis/otis_prompt_assembler.ts`) sets no `cache_control` anywhere. Combined with the lossy reconstruction above, every turn re-processes the full history from scratch.

## Goal

Persist the literal `Anthropic.MessageParam[]` conversation — both sides, captured verbatim at write time, never re-derived — as the single source of truth for replay, so continuity (thinking and `redacted_thinking` blocks included) survives across turns exactly as the API produced it. Add `cache_control` to the replayed request so that a cache hit becomes the empirical proof that replay is byte-correct: if the persisted conversation isn't identical to what was actually exchanged, caching silently fails (`usage.cache_read_input_tokens` stays at 0), which turns a subjective "does continuity feel better" judgment into a mechanical regression check.

## Terminology

- **Message** — the API's own term (the `messages` field; the API reference describes its entries as "conversational turns").
- **Conversation** — the persisted `Anthropic.MessageParam[]` sequence. Matches existing precedent: `Otis_prompt_input.conversation: Anthropic.MessageParam[]` in `otis_prompt_assembler.ts` already uses this name for this exact type.
- **Block** — one typed unit inside a message's `content` array: `text`, `thinking`, `redacted_thinking`, `tool_use`, `tool_result`, `compaction`, etc.
- Deliberately not "log" — already owned in this codebase by the diagnostics namespace (`file_log.ts`, `otis_log`, `turn_log`).

## Data model

Three separate concerns, kept separate on purpose — collapsing them back into one lossy summary is exactly the mistake being fixed.

### 1. Conversation — the source of truth

Each turn record owns its own contribution to the conversation: the opening user message, plus whatever assistant/user round-trip pairs a tool loop produced, ending in a closing assistant message (see "Per-outcome handling" below for what that closing message contains). Replaying the conversation for a new request is concatenating every turn's contribution in order.

Rejected: a single flat array on the topic plus turn records holding index ranges into it. Rejected because it adds index/pointer integrity as a class of bug for no benefit in this app's shape — always linear, no undo, no forking — where "everything so far" is all replay ever needs, and that's a plain concatenation either way.

Every entry stored is the literal object as constructed or received — never re-derived on read. Any transform that currently happens on every replay (escaping user-typed text to neutralize chat markers, for instance) happens exactly once, at write time, and the result is frozen from then on.

Response content assigned directly as the next request's message content is not a new pattern — it's the SDK's own documented multi-turn shape (`{role: "assistant", content: response.content}`), already used internally, once, inside the current tool loop (`drive_tool_loop`'s `messages.push({role: "assistant", content: message.content})`). This plan gives that value a longer lifetime — persisted, not just held in a local variable for the duration of one call.

### 2. Turn metadata — a sibling index, not derived from the conversation

Some turn-level facts are never expressible as API messages — a request that never produced a response has no `Message` to represent it. These live in a separate per-turn record: `turn_id`, `intent_id`, turn status (the deferred-reveal state machine), resolved status (what kind of failure, if any), timestamps, and the raw user-typed prompt text for UI and retry purposes — kept even for turns that contribute nothing to the conversation (see below).

### 3. Rich tool-result data — a separate write-time store, joined by `(turn_id, tool_use_id)`

The wire protocol only ever carries a flattened string in `tool_result.content`. The richer structured data the UI wants (e.g. a notebook tool's structured `{outcome, record}`) never crosses the API boundary, so it can't be recovered from the conversation after the fact — it has to be captured as a side artifact at the same moment the conversation entry is written.

Keyed by `(turn_id, tool_use_id)`, not bare `tool_use_id`. The API documents `tool_use.id` only as "a unique object identifier" with no stated uniqueness scope (per-response, per-conversation, forever — unspecified). `turn_id` is generated by the app and unique by construction; composing the two removes any dependency on a guarantee Anthropic never actually made.

Rejected: attaching the rich data as an extra field directly on the stored `tool_result` block instead of a separate store. Rejected because it would mean the persisted entry is no longer a pure `Anthropic.MessageParam` — every replay would then need a strip transform to remove the extra field before sending to the API, reintroducing the exact "derivation that must stay correct forever" risk this whole redesign exists to eliminate, and directly threatening the byte-identity the cache-hit proof depends on.

There is no other officially documented mechanism for attaching application metadata to a tool call. Confirmed against the `tool_result` content block's field list: `type`, `tool_use_id`, `content`, `is_error`, `cache_control` — nothing else. `tool_use_id`-based correlation is what the field exists for; using it as the join key is the intended use, not a workaround.

## Per-outcome handling (write time) vs. replay (read time)

Replay is one uniform mechanism: concatenate every turn's conversation contribution, in order, starting from the most recent `compaction` block if one exists (see below). There is no branching by outcome type at read time. All of the "what actually happened" complexity is resolved once, when a turn's contribution is written — not every time it's replayed.

What gets written, per outcome:

- **`reply_ready`, `reply_truncated`, `reply_empty`, `refused`** — all four are produced by classifying a real, actually-received `Anthropic.Message`. Store `message.content` verbatim as the closing entry — thinking blocks, `redacted_thinking` blocks, everything, untouched. No synthesis for any of these four.
- **`tool_rounds_exhausted`** — the loop gives up with a dangling `tool_use` block that never received a `tool_result`. To preserve the invariant "every stored `tool_use` has a matching `tool_result`," close it with a synthetic error `tool_result` ("tool rounds exhausted") rather than leaving it unpaired.
- **`context_exhausted`** — no truncation. See "Context-window exhaustion" below.
- **`request_unreachable`, `access_rejected`, `provider_transient`, `request_invalid`** — no `Anthropic.Message` was ever produced: a network failure, a bad or revoked API key, a transient server error, or a malformed request of our own making. None of these are a genuine exchange with Otis. Write nothing into the conversation for these — not the assistant side, not even the user's own prompt for that attempt. The turn-metadata record keeps the prompt text and error detail for the UI and for retry. On retry, the conversation looks exactly as if the failed attempt never existed, because it didn't.

## Context-window exhaustion

Not handled by truncating old turns. Caching is strictly prefix-based — removing or editing anything before the end of the conversation changes the bytes of everything after it, invalidating the entire cache downstream of the cut. Any head-truncation scheme breaks this structurally, regardless of how it picks what to drop.

Handled instead with server-side compaction (`compact_20260112`, beta header `compact-2026-01-12`) — confirmed supported on the relevant models via each model's `context_management.compact_20260112.supported` capability field. Compaction is explicitly cache-aware: cache the system prompt on its own breakpoint, independent of the messages tier, so a compaction event only forces a fresh write of the (now much shorter) messages tier — the system prompt stays cached and is read, not rewritten.

This needs no special-casing in the replay mechanism: the returned `compaction` block is just another block, stored and replayed like any other. The one general rule replay follows: start from the most recent `compaction` block forward, not from the very beginning of the topic. This is a structural rule about what "the current prefix" means once compaction has occurred, not a conditional on what kind of turn happened.

Exact trigger/threshold tuning for compaction is an implementation-time decision, not specified here — the mechanism to use is settled, the parameters are not.

## Caching

`cache_control: {"type": "ephemeral", "ttl": "1h"}` set at the top level of every request sent to the model, including every round inside a tool loop — each round is already its own separate API call (`run_otis_tool_turn`'s `create_and_log_message` issues one `messages.create()` per round), so the breakpoint applies per round automatically once it's on the shared request object those calls extend.

**The 1-hour TTL is required, not a tuning knob.** The cache read/write happens at prefill, before generation starts, and the TTL clock only resets when the next request actually arrives to read it. Given real generation time (Opus responses can run several minutes) plus the deferred-reveal UX plus human reply latency — users routinely take more than 5 minutes to reply — cross-turn caching would miss almost every time under the default 5-minute TTL. The 1-hour TTL is what makes the caching goal achievable given this app's actual usage pattern, not the default.

Cache tiers (`tools` → `system` → `messages`) invalidate independently downward — a change at one level invalidates that level and everything after it, never before it. The messages-tier breakpoint this plan adds is therefore an isolated signal: whether it hits depends only on whether the replayed messages are byte-identical to a prior write, unaffected by whatever is happening with the system prompt or tools tier.

The lookback window for finding a prior cache write is 20 content-block positions per breakpoint. Because each tool-loop round is already its own request, and the breakpoint is set on every request, the gap that matters is round-to-round (or turn-to-turn at the boundary), not "one whole multi-round turn to the next." A single round's content — a thinking block, one text or `tool_use` block, one `tool_result` — stays comfortably under 20 blocks in the shapes this app produces.

Max 4 explicit `cache_control` breakpoints per request; a 5th returns 400. Not a concern here — this plan uses exactly one.

Out of scope for this plan: a separate breakpoint for the system-prompt tier on its own. It matters for the compaction interaction above, but is not required for the stated goal of proving message-level replay correctness — a later optimization, not a dependency of this overhaul.

## Validation

A cache hit (`usage.cache_read_input_tokens > 0` on a follow-up request, within the TTL window) is the correctness signal for this whole plan. If it's ever zero where it should have hit, that is a replay-fidelity bug, not a caching curiosity — root-cause it before shipping, don't tune around it.

## Explicitly not decided here

Carried forward as open follow-up work, not resolved by this plan:

- Migration path for topics already persisted under the current `Stored_turn` schema.
- Concrete TypeScript type and field names for the new schema — the shapes above are the design; the code follows it, not the other way around.
- Compaction's exact trigger thresholds and `keep` configuration.
- Whether a separate system-prompt-tier cache breakpoint is worth adding later.
