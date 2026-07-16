# Online tools — implementation plan

**Done — all six steps landed, `tsc`/suite green.** Kept below as the historical build record; current design lives in `planning/platform/model_providers.md` and `planning/otis/realms/realms.md`, current status in `Status.md`.

Server-side online tools (`web_search` / `web_fetch`) on the main Otis turn, plus the seam refactors that readied the code for M5. Start with the spike, then do the refactors in order.

Design of record: `planning/platform/model_providers.md` (Server-side online tools), `planning/otis/realms/realms.md` (the online realm), `planning/otis/prompt_composition.md` (side-calls).

## Step 1 — Feasibility spike

A throwaway browser-direct page in `anthropic_experiments/online_tools/`, following the existing spike convention: one `index.html`, `@anthropic-ai/sdk` via ESM CDN, `dangerouslyAllowBrowser: true`, paste-key field, append-only output box. Model input defaults to `claude-sonnet-5`.

It answers:

1. **Server tools through our loop shape.** A manual loop mirroring `drive_tool_loop`, with one dummy custom tool present alongside `web_search_20260209`. A question engineered to force both a search and a custom-tool call. Confirm the search resolves inline, the custom tool returns as `tool_use`, and replaying the assistant content (now carrying a `web_search_tool_result` block) into the next request is accepted.
2. **`pause_turn`.** Whether it occurs, and that the resume protocol (re-send messages + assistant response, no extra user message) completes the turn.
3. **Citations.** Dump the `web_search_tool_result` content and the final text blocks' `citations` arrays; confirm what a concrete source citation contains and how its link renders.

Record findings in a `README.md` beside it and fold the reusable facts into `planning/platform/model_providers.md`.

Done when we can state plainly: server tools round-trip through our loop, `pause_turn` resume works, and the citation shape and its link rendering are known.

## Step 2 — Typed model catalog

In `src/anthropic/anthropic_models.ts`: add `Online_model_id` (Sonnet/Opus tier), `Auxiliary_model_id` (Haiku), and `Model_id = Online_model_id | Auxiliary_model_id`. Annotate the constants: `otis_model: Online_model_id`, `auxiliary_model: Auxiliary_model_id`. Online-capable models are then compile-checked everywhere; a Haiku-plus-online request cannot be expressed.

## Step 3 — The `run_otis_turn` seam

Extract one shared turn engine that both `prompt_box.execute_pending_turn` and `meet_otis_step.run_pending_turn` call. It takes the prose layers, the conversation, the extra bundles, and options (model, `max_tokens`, effort, thinking, native tools), composes the prompt, and drives the tool loop through an injected message creator so it is unit-testable. Each call site keeps its own store wiring and extras — meet-Otis's `end_meeting` bundle, the topic turn's realm selection and artificial delay.

## Step 4 — The thin side-call method

Generalize `request_quick_haiku_text` into one `request_side_call(options)` with a discriminated-union options type:

- `{ online: true; model: Online_model_id; system?; max_tokens; … }`
- `{ online?: false; model: Model_id; system?; max_tokens; … }`

Migrate the salient-words call onto it (Haiku, offline). The soundscape side-call, when built, uses it offline on Haiku over a curated source.

## Step 5 — Native-tool channel and `pause_turn`

Give the request a channel for dispatch-less native tools alongside the composed custom bundles (a `native_tools` field on the assembler input, or a dispatch-less `Tool_bundle` variant — settle during the build). Handle `pause_turn` in `drive_tool_loop`: on `pause_turn`, re-send to resume instead of returning.

## Step 6 — The online realm

Author the online realm markdown carrying the soft-prose ground rules: go online only when the person asks or wants a citation, ask first, otherwise stay in the conversation. Compose it as a coupled unit — the realm entry plus the native `web_search` / `web_fetch` specs — into the main turn, gated by the `enable_online_mode` config flag (default `true`, hand-edited beside the model constants, not user-exposed). Online turns run on an `Online_model_id`.

Then reconcile the test suite to green.
