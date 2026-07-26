# Token usage tracking — implementation plan

Record every model response's `usage` block verbatim at the seam, print a one-line cache verdict per response, and provide `otis.usage_report()` / `otis.usage_export()` for per-topic analysis. The point: every response already carries its own counterfactual — `input + cache_read + cache_creation` is what the request would have billed uncached at 1×, while the actual bill is `input×1 + creation×2 + read×0.1` (all markers in this app are 1h) — so "was caching worth it" is computed from real traffic, no A/B needed. Capture verbatim at write time; interpret only at report time.

Execution note: work strictly within this plan. If something in the code contradicts a step here, stop and report instead of improvising.

## Non-goals — do not touch

- No UI. Console only — the report is for devs and for testers who can call a function and copy-paste.
- No computed costs in storage. Records hold raw counts; prices live in one table applied at report time.
- No changes to prompt assembly, cache markers, or request shapes. The only signature change anywhere is an optional `usage_context` parameter on the three seam entry functions and `Run_otis_turn_options`.
- No IndexedDB, no new dependencies, no network calls.
- Recording must never affect the turn it observes: the whole recording path (including a localStorage quota failure) is caught, reported via `console.warn`, and swallowed.
- Comment rules apply: no prices, dates, or version facts in code comments — constants carry the values, this plan carries the context.
- Do not start the dev server. Build and test only; live verification is the user's.

## Steps

1. `src/storage/usage_records_store.ts` — new, mirroring the `technical_config_storage.ts` conventions (module-local `thinking_machines.usage_records` key, plain functions): `append_usage_record` (drops the oldest past `max_usage_records = 5000`), `read_usage_records`, `clear_usage_records`. A record is `{ recorded_at, purpose, topic_id?, round, model, message_id, usage }`, with `usage` stored exactly as received from the SDK.
2. `src/anthropic/record_model_usage.ts` — new: `record_model_usage(message, usage_context)` builds the record (returns without recording when `message.usage` is absent), appends via the store, and prints the console line: purpose, topic id when present, round, model, the four token counts, hit rate (`read / (input + read + creation)`), input-side delta vs the uncached baseline, and a `cold` marker whenever `cache_read_input_tokens` is 0. The whole body is guarded so no failure propagates.
3. `src/anthropic/usage_analysis.ts` — new, pure functions only: the price table (USD per million tokens — `claude-opus-4-8` 5 in / 25 out, `claude-sonnet-5` 2 in / 10 out, `claude-haiku-4-5` 1 in / 5 out), multiplier constants (cache read 0.1, 1h cache write 2.0), per-record cost, and aggregation per topic plus overall: request count, token sums, hit rate, actual vs baseline input cost, savings percentage, and total estimated USD. Output tokens count toward spend totals but are excluded from the caching verdict. Match records to price-table entries by id prefix (`model.startsWith(...)`), the same convention `anthropic_models.ts` already uses for catalog lookups; a record with no matching entry contributes token counts but no USD, and the report labels it unpriced.
4. `src/anthropic/anthropic_client_seam.ts` — add the optional `usage_context` parameter to `request_otis_reply` and `run_otis_tool_turn` (threaded into `create_and_log_message` together with its running `round`), and call `record_model_usage` immediately after each of the two `log_model_response` calls. Fallback purposes when the caller passes nothing: `single_shot` and `tool_turn`.
5. `src/anthropic/call_model.ts` — same pattern at its `log_model_response` site; fallback purpose `call_model`. These are the only three response sites in the app — `side_call` rides `request_otis_reply`, so there is no fourth.
6. `src/anthropic/side_call.ts` — optional `purpose` on `Side_call_shared_options` (default `side_call`), forwarded as the `usage_context` of `request_otis_reply`.
7. `src/otis/run_otis_turn.ts` — `Run_otis_turn_options` gains `usage_context`, forwarded to `run_otis_tool_turn`. Its two call sites (the only ones): `src/otis/topic_turn.ts` passes `{ purpose: "topic_turn", topic_id }` — the topic id is already in scope there; `src/pages/onboarding/meet_otis_step.ts` passes `{ purpose: "meet_otis" }`.
8. `src/dev/usage_report_console_helper.ts` — new, mirroring `model_listing_console_helper.ts` (including wherever that helper is imported so it registers): `register_otis_console` entries `usage_report` (prints the per-topic and overall aggregation, returns the summary object), `usage_export` (returns the raw records as a JSON string for copy-paste), `usage_reset` (clears the store and confirms on the console).

Plan-level pricing note (not for code): the Sonnet 5 values above are the current introductory prices; the sticker price becomes 3 in / 15 out after 2026-08-31. The user updates the table when that lands.

## Tests

New:

- `tests/anthropic/usage_analysis.test.ts` — baseline/actual math, hit rate, per-topic grouping, output excluded from the verdict but included in spend, unpriced-model handling.
- `tests/storage/usage_records_store.test.ts` — round-trip, cap eviction, verbatim usage preservation.

Existing suites that touch changed signatures, run together with the new ones: `npx vitest run tests/anthropic/usage_analysis.test.ts tests/storage/usage_records_store.test.ts tests/anthropic/tool_loop.test.ts tests/anthropic/side_call.test.ts tests/anthropic/call_model.test.ts tests/otis/run_otis_turn.test.ts tests/otis/topic_turn.test.ts`. Do not run the full suite. Run `tsc` separately, never concurrently with vitest.

## Docs to align

- `planning/platform/model_providers.md` — the Caching section's sentence that the usage fields are "available on every response but unread by this app — out of scope" is now false; describe the recorder, the console line, and the report helper in its place.
- `planning/platform/data_and_storage.md` — add the usage-records store to the localStorage inventory.
- `Status.md` — one sentence in "Where we are".

## Acceptance

- `tsc` clean; the named test files green.
- `rg -n "record_model_usage\(" src` shows exactly the three seam call sites plus the definition.
- Recording is provably non-fatal: the guard in `record_model_usage` covers everything including the storage write.
- Hand-over note for live verification (user runs the app): one topic turn prints one `[usage]` line per round, `otis.usage_report()` shows the topic, `otis.usage_export()` returns a JSON string.
