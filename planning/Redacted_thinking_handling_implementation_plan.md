# Redacted thinking — implementation plan

`redacted_thinking` is a distinct content-block type Anthropic returns when a portion of Claude's reasoning is safety-redacted: `{ type: "redacted_thinking", data: "..." }`, opaque and encrypted, no readable text. It is unrelated to `display: "omitted"` (which returns a regular `thinking` block with an empty `thinking` field but a working `signature`). The same round-trip rule applies as to a `thinking` block's `signature`: pass it back to the API complete and unmodified whenever it accompanies a `tool_use` block in the same assistant turn, or the next request's tool-result call gets rejected with a 400.

## Where this stands today

Nothing in the codebase names or filters `redacted_thinking` specifically — it isn't in `anthropic_types.ts` as its own alias. It nonetheless already round-trips correctly, as a side effect of `drive_tool_loop` (`src/anthropic/anthropic_client_seam.ts`) and `interpret_single_shot_reply` pushing the model's whole `message.content` array onto message history, unfiltered, on every branch. The diagnostic-log scrub for it (`src/diagnostics/file_log.ts`) is now in place, alongside the equivalent scrub for a `thinking` block's `signature`.

The gap is that this correctness is incidental, not deliberate: nothing types it, nothing tests it, and a future change that starts pattern-matching content blocks by type (e.g. a refactor of the transcript-replay path) could silently drop `redacted_thinking` blocks with no existing test to catch it.

## Steps

1. **Type it explicitly.** Add `Redacted_thinking_block` / `Redacted_thinking_block_param` aliases to `anthropic_types.ts`, mirroring the existing `Text_block` / `Text_block_param` pattern — so the seam names the type Otis can actually return, even though most call sites won't need to reference it directly (it rides through opaquely, same as today). No behavior change expected from this step alone.

2. **Confirm whether a real block can be provoked for testing.** Older Anthropic docs (pre-adaptive-thinking models) referenced a magic trigger string that forced a synthetic `redacted_thinking` block in a response, for exactly this kind of test. The current thinking-troubleshooting docs page does not mention one — this needs a fresh check (live docs, or Anthropic support) before assuming it still exists on the beta endpoint and models this app targets. If nothing usable exists, the fallback is a scripted unit test only (see step 3) — a real live-API confirmation would have to wait for either a working trigger mechanism or a natural, unforced occurrence.

3. **Add a `drive_tool_loop` unit test.** A scripted `redacted_thinking` block — alone, and paired with a `tool_use` block in the same assistant message — surviving verbatim into `outcome.messages`, mirroring the existing thinking-block-with-signature test in `tests/anthropic/tool_loop.test.ts`. This closes the "no test covers this" gap even without a live-API confirmation from step 2.

4. **Audit the read-side paths, don't assume.** Check `reply_text_of_transcript`, `tool_use_ids_in_transcript_order` (`src/otis/topic_turn.ts`), and the conversation-excerpt building in `src/thinking_visuals/thinking_visual_content.ts` — each should already ignore a `redacted_thinking` block safely, the same way they already ignore a `thinking` block today, since none of them special-case by type beyond what they're explicitly looking for. Confirm this rather than assume it; add a targeted test wherever a real path is found to touch it.

5. **Document the decision.** A short paragraph in `platform/model_providers.md`: what `redacted_thinking` is, that it is now explicitly typed and tested (not just incidentally correct), and that it relies on the same never-switch-models assumption as `signature` generally (see `otis_model`/`auxiliary_model` being fixed per environment, never runtime-switched).

## Open questions to resolve during implementation

- Does Anthropic still document a way to force a `redacted_thinking` block for testing, and does it work against the beta messages endpoint and models this app uses?
- If step 2 turns up a working mechanism, does exercising it warrant a throwaway spike under `anthropic_experiments/` first (the project's usual "just-in-time API learning" convention), before committing to a specific test shape?
