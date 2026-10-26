# documentation/platform/model_providers.md

The behaviours below are the ones `documentation/platform/model_providers.md` states, in its words.

## Shorthands

- The tool loop is `run_otis_tool_turn` / `drive_tool_loop`, the hand-rolled, tool-agnostic tool loop.
- The prefix of a request is `system`, `tools`, and every earlier message.
- The stable-prefix marker is a per-block marker on the last `system` block, a recovery point behind the system prompt and tools, shared by every conversation whose tools and system prose are byte-identical.
- The travelling marker is the top-level `cache_control` field.
- `well_formed` is the trimmed content that starts with the prefix `sk-ant-` and is longer than the prefix.

## Models

- Every call on the model of the conversation (the conversation turn, each `ruse_generator` step) runs on the model the conversation holds, not on the default's model, thinks adaptively with `display` stamped explicitly via `otis_thinking_display`, and has `otis_model_max_tokens` as its one output cap.

## The call seam

- The tool loop runs the `tool_use` blocks one at a time.
- The tool loop is capped at 10 rounds.

## The conversation check

- The app keeps the prefix intact by never rebuilding a message.
- The recall message is appended.
- A later write of the person information replaces the stored text whole.
- Every replaying request carries `thinking-binding-controls-2026-08-01` with `prefix_mismatch_behavior: "drop_block"` (`otis_conversation_thinking_config`).

## Caching

- `run_otis_turn` reads both settings fresh on every turn.
- When caching is enabled, `assemble_otis_prompt` stamps `{ type: "ephemeral", ttl: cache_TTL }` on the stable-prefix marker and on the travelling marker.
- The conversation prefix moves only at a deploy boundary.
- When caching is disabled, there is no cache read on that request.

## Token usage tracking

- `record_model_usage` records every response's `usage` block verbatim.
- A recording failure does not affect the turn it observes.
- Records are appended without a cap.

## Server-side online tools

- The `pause_turn` handling is bounded by the same round cap as ordinary tool use.

## API key and cost

- The API key is per-install.
- On every change, `check_API_key_input` sorts the trimmed content into `empty`, `leading_part_of_prefix`, `OpenAI_API_key`, `not_Anthropic_API_key`, or `well_formed`.
- The connection test resolves into a `Connection_test_outcome`: `connection_ok` when the catalog holds the default's model and `auxiliary_model`, `models_missing` with the exact `missing_model_ids` when either is not present, `invalid_api_key` on HTTP 401, and `request_failed` on any other HTTP failure.
- On HTTP 401, and only while the stored entry holds the API key the failed request was made with, `remove_confirmed_invalid_API_key` removes the entry with `clear_stored_api_key` and shows the native alert `technical_config.API_key_removed_alert` in the interface language; every other failure, HTTP 403 included, removes nothing: the stored API key stays in place.
