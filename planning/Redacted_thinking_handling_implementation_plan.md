# Redacted thinking — implementation plan (done)

`redacted_thinking` is a distinct content-block type Anthropic returns when a portion of Claude's reasoning is safety-redacted: `{ type: "redacted_thinking", data: "..." }`, opaque and encrypted, no readable text. It is unrelated to `display: "omitted"` (which returns a regular `thinking` block with an empty `thinking` field but a working `signature`). The same round-trip rule applies as to a `thinking` block's `signature`: pass it back to the API complete and unmodified whenever it accompanies a `tool_use` block in the same assistant turn, or the next request's tool-result call gets rejected with a 400.

## Where this stands today

It already round-trips correctly, as a side effect of `drive_tool_loop` (`src/anthropic/anthropic_client_seam.ts`) and `interpret_single_shot_reply` pushing the model's whole `message.content` array onto message history, unfiltered, on every branch. The diagnostic-log scrub for it is in place (`src/diagnostics/file_log.ts`), alongside the equivalent scrub for a `thinking` block's `signature`. The decision is documented in `platform/model_providers.md`.

The read-side derivation functions were checked directly against the code, not by testing: `reply_text_of_transcript` and `tool_use_ids_in_transcript_order` (`src/otis/topic_turn.ts`) each filter *for* a specific block type they need (`text`, `tool_use`) rather than filtering out unwanted ones, so a `redacted_thinking` block is simply never picked up — the same way an ordinary `thinking` block isn't today. `thinking_visual_content.ts`'s conversation-excerpt builder calls `reply_text_of_transcript`, so it inherits the same safety. Nothing here needs a code change.

There is no way to reliably provoke a real `redacted_thinking` block from the API, and a scripted unit test would only demonstrate that the block-type-agnostic replay code doesn't discriminate by type — already established by the existing `thinking`-block-with-`signature` test in `tests/anthropic/tool_loop.test.ts`. No test is planned for this.

## What was left, and its resolution

Whether to add `Redacted_thinking_block` / `Redacted_thinking_block_param` aliases to `anthropic_types.ts`, mirroring the existing `Text_block` / `Text_block_param` pattern, given nothing in the codebase names that type yet. Resolved: added. Every type already in that file is drawn from the SDK's `Anthropic.Beta.*` surface (the app calls `client.beta.messages.create` throughout), so this is the same kind of line as the other ~19 already there — not a distinct decision. `tsc --noEmit` clean after adding.

Nothing further is open on this task.
