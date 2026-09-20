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

Pending.
