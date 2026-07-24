# Conversation history — architecture overhaul

A full overhaul of how Otis's conversation state is persisted and replayed.

## Goal

Persist the conversation as the literal `Anthropic.MessageParam[]` sequence exchanged with the model — both sides, captured once at write time and kept unchanged — as the single source of truth for replay. Every request carries a `cache_control` breakpoint, so a cache hit on a follow-up request confirms the replayed conversation is byte-identical to what was actually exchanged.

## Terminology

- **Message** — the API's own term for one entry in `messages`.
- **Conversation** — the persisted `Anthropic.MessageParam[]` sequence, named to stay distinct from the diagnostics logging system.
- **Block** — one content-block unit within a message: `text`, `thinking`, `redacted_thinking`, `tool_use`, `tool_result`, `compaction`.

## Structure

Each turn owns its own contribution to the conversation as a `messages: Anthropic.MessageParam[]` field — its opening user message, any tool round-trip pairs, and its closing assistant message. Replaying the conversation for a new request concatenates every turn's contribution in order.

## Content per outcome

- `reply_ready`, `reply_truncated`, `reply_empty`, `refused` each store the model's `message.content` verbatim as the turn's closing entry.
- `tool_rounds_exhausted` closes its dangling `tool_use` block with a synthetic error `tool_result`, keeping every stored `tool_use` paired with a `tool_result`.
- The conversation records genuine exchanges with the model. An attempt that never produced a response — a network failure, an invalid API key, a transient server error, a malformed request — leaves the conversation untouched.

## Tool-result data

Structured tool-result data that never crosses the wire is stored separately from the conversation, keyed by the pair `(turn_id, tool_use_id)`, and joined in at UI-render time.

## Context-window exhaustion

Handled with server-side compaction (`compact_20260112`, beta header `compact-2026-01-12`), confirmed supported via each model's `context_management.compact_20260112.supported` capability. The full conversation, including the returned `compaction` block, is sent on every subsequent request — the API drops the pre-compaction content on its own, so replay uses the same concatenation as every other turn. Configured with the documented defaults: `trigger` at 150,000 input tokens, `pause_after_compaction` left `false`, `instructions` left `null`.

## Caching

Every request carries a single top-level, automatically placed `cache_control` breakpoint with `ttl` set to `"1h"`. The hour-long window keeps the cache alive across the model's multi-minute generation time and the gap before the next human reply.

## Notes

- Out of scope for this document: billing/usage concerns, model switching (assume the same model throughout), and how thinking is displayed to end users — this plan is about replay fidelity and caching, not UI.
- Turn-metadata shape (status, resolved status, timestamps, how a turn is identified) is deliberately not specified here — settle it in the implementation plan.
- Concrete TypeScript schema and type names are an implementation decision, not an architecture one.
- When re-verifying structural claims (field names, block types, discriminant values): check the installed SDK's type definitions directly (`node_modules/@anthropic-ai/sdk`) rather than trusting WebFetch's summarization of prose docs, which produced at least two unreliable results during this research (a nonexistent model name in a token-minimum table, a contradictory description of compaction mechanics). A local file read carries no summarization risk and reflects the exact version this project runs. Behavioral claims (server-side timing, what happens automatically) aren't visible in the SDK types and still need the doc pages.
