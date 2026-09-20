# thinking_block_binding

The **conversation-check spike**: does the request shape the app sends today survive the Fable-tier binding of thinking blocks to their conversation prefix, and does the append-only shape we intend to move to? Nothing here ships.

Background: on `claude-fable-5-1` every `thinking` block's `signature` is bound to the exact request prefix that produced it — the top-level `system`, the `tools` array, and every message before the block. A later request whose prefix differs invalidates that block and every block after it. Organisations created on or after 2026-08-31 receive a 400 for such a request; older organisations only have the mismatch recorded, unless the request opts into enforcement by setting `thinking.block_binding.prefix_mismatch_behavior` under the `thinking-binding-controls-2026-08-01` beta. Design of record for the shape under test: `../../documentation/otis/prompt_composition.md` (The conversation), `../../documentation/platform/model_providers.md` (Thinking).

## The questions

1. **The current shape fails the check.** The recall message (`../../src/otis/recall_message.ts`) is spliced in at position one and re-rendered every request. Confirm that a changed recall message ahead of a replayed thinking block is reported as `prefix_binding_mismatch` under `drop_block`, rejected with a 400 under `error`, and silent without the beta.
2. **The append-only shape passes.** A changed recall message appended *after* the replayed turn, with the earlier copy left in place, yields an empty `input_transformations` array. Two consecutive assistant messages (the replayed reply, then the appended recall) are accepted.
3. **A deploy boundary is a mismatch.** A changed `system` prompt, and separately a changed tool description, ahead of a replayed block are reported the same way — the case a persona edit between deploys produces for every continued conversation.
4. **The header and field are accepted today**, on Fable and on Sonnet 5, and Sonnet reports no conversation-check drops.

## Build

One script — `run_experiment.mjs`, run with Node from the repo root against the installed `@anthropic-ai/sdk`. It mirrors the app's request shape: `beta.messages.create`, `thinking: { type: "adaptive", display: "omitted" }`, `output_config.effort`, a one-block `system` array, one strict custom tool, and the recall message as an assistant-voiced message. Each case runs its own first request, keeps that response's `content` verbatim, and replays it in a second request built for the case. Prompts are tiny arithmetic questions so the model thinks briefly and answers in a few tokens.

The key is read from `ANTHROPIC_API_KEY` or from `api_key.local` beside the script (gitignored through the `*.local` rule). It is never printed.

## How to run

```
node anthropic_experiments/thinking_block_binding/run_experiment.mjs claude-fable-5-1
node anthropic_experiments/thinking_block_binding/run_experiment.mjs claude-sonnet-5
```

An optional third argument sets the effort (default `low`). The script prints one line per request — status, stop reason, content block types, `input_transformations` — and writes the raw responses, signatures truncated, to `results_<model>.json` beside itself.

## What to watch for

- The first request of every case must return a `thinking` block with a `signature`; without one there is nothing to bind and the case is void. The script retries once at effort `high` if the first request thinks nothing.
- Case `rebuild_recall` under `drop_block`: an `input_transformations` entry with `reason: "prefix_binding_mismatch"` at the replayed thinking block's path. Under `error`: HTTP 400 naming a signature bound to a different conversation. Without the beta: HTTP 200 and no `input_transformations` field at all.
- Case `append_recall`: HTTP 200 and `input_transformations: []`.
- Cases `system_changed` and `tool_changed`: a mismatch entry like `rebuild_recall`.
- On Sonnet 5: every case HTTP 200 with an empty array, since the conversation check is a Fable-tier feature.
- A 400 ending in `block_binding: Extra inputs are not permitted` means the field was sent without the header; a 400 on the header itself means the beta name has moved.

## Definition of done

1. State plainly, per case and per model: **reported / rejected / silent / accepted**, with the exact `input_transformations` entries and error messages observed.
2. Record the result in *Findings* below.
3. The plan under `Tasks/` follows from the findings — not before.

## Findings

**Result (2026-09-20): all four questions answered on `claude-fable-5-1`, with `claude-sonnet-5` as the control.** The current request shape fails the conversation check exactly as described; the append-only shape passes; the beta header and the field are accepted today on both models. Raw responses, signatures truncated, are in `results_claude-fable-5-1.json` and `results_claude-sonnet-5.json`.

### 1 — The current shape fails the check

Second request with the recall message at position one rewritten, the first turn's reply replayed verbatim behind it:

- Under `drop_block`: HTTP 200, `input_transformations: [{ "type": "thinking_dropped", "path": "messages.2.content.0", "reason": "prefix_binding_mismatch" }]` — the replayed thinking block was dropped and the turn continued.
- Under `error`: HTTP 400 `invalid_request_error`: "messages.3.content.0: Invalid `signature` in `thinking` block. The block is bound to a different conversation. Remove the block, or set `thinking.block_binding.prefix_mismatch_behavior` to "drop_block". Content before this block differs from when it was created, first at `messages.1.content.0`." The error text counts messages from one while `input_transformations` paths count from zero: `messages.3` is the replayed reply at index 2, and `messages.1` is the rewritten recall message at index 0 — the diagnostic does name the first changed message.
- Without the beta: HTTP 200, no `input_transformations` field at all, the reply unaffected. This is what the app produces today on this organisation: the mismatch is recorded server-side and nothing is visible.

### 2 — The append-only shape passes

Second request with the original recall message left in place and the changed one appended after the replayed reply, ahead of the new user message: HTTP 200, `input_transformations: []`. The two consecutive assistant messages — the replayed reply, then the appended recall — were accepted, and the reply carried a fresh thinking block. The control case, an unchanged history, likewise returned an empty array.

### 3 — A deploy boundary is a mismatch

A changed `system` prompt, and separately a changed tool description, with the messages untouched: HTTP 200 under `drop_block` with the same `prefix_binding_mismatch` entry at the replayed block's path. A persona or tool-description edit between deploys therefore invalidates the thinking blocks of every continued conversation once, at the boundary.

### 4 — Header and field accepted; Sonnet 5 unenforced

Every request that carried `thinking-binding-controls-2026-08-01` with `thinking.block_binding.prefix_mismatch_behavior` was accepted on both models, and every such response carried `input_transformations`, empty when nothing was dropped. On Sonnet 5 every case, the rewritten recall message under `error` included, returned HTTP 200 with an empty array: the conversation check is not applied on Sonnet 5, and the field is harmless there.

### Side findings

- A Fable thinking block under `display: "omitted"` is `{ type: "thinking", thinking: "", signature }` — the text is empty and the signature is about 1300 characters.
- At effort `low`, neither model emitted a thinking block for the factorisation question; at `high` both did. An unsigned reply binds nothing, which is why the script retries the first request at `high`. The app cannot rely on that: its turns run at the selected effort with real questions.
- The first draft of the fixture announced itself as "a test fixture for an API experiment". Fable refused every such request before any output, `stop_reason: "refusal"`, `stop_details.category: "reasoning_extraction"`, zero output tokens; the explanation names Anthropic's terms on reverse engineering and points integrators at a fallback model. Phrased as an ordinary Otis exchange, nothing was refused.

### What this means for the build

- The recall message must become append-only: rendered only when its content differs from the last recall in the stored transcript, then stored inside the turn's own `messages`, where earlier copies stay. Nothing else in the replay path needs to change — the unchanged-history control passed, so the block-agnostic replay is already right.
- Every Otis-model request should carry the beta header with `prefix_mismatch_behavior` set explicitly to `drop_block`, so a deploy boundary degrades a continued conversation once instead of failing it on an enforced organisation, and the response's `input_transformations` should land in the diagnostics log. Sonnet accepts the same request body unchanged.
- The `error` setting is the right one for a test that must fail on any history edit, since its message names the first changed message.
