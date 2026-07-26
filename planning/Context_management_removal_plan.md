# Context management removal — implementation plan

Remove the `context_management` edit (and its beta flag) from every request, plus the three dormant compaction branches that were waiting for the real `compact_20260112` feature. Prompt caching is untouched: the two `cache_control` markers and their `1h` TTL stay exactly as built.

Execution note: work strictly within this plan. If something in the code contradicts a step here, stop and report instead of improvising.

## Non-goals — do not touch

- The two `cache_control` markers in `assemble_otis_prompt` (stable-prefix marker on the last system block, travelling top-level marker) and their `ttl: "1h"`.
- The endpoint and type seam: requests keep going through the SDK's `beta.messages` namespace and the aliases in `src/anthropic/anthropic_types.ts`. Do not migrate to the non-beta endpoint or change any type alias.
- The live standing-note placement: after the opening, before the replayed turns. Only the dead compaction-boundary branch is removed.
- `pause_turn` handling (`{ status: "pause" }` and the resume in `drive_tool_loop`) — that path is live for the server-side online tools.
- `model_context_window_exceeded` → `context_exhausted` classification — that is the backstop once trimming is gone.
- The `models_missing` check in `verify_api_key_connection`.

## Steps

1. `src/otis/otis_prompt_assembler.ts` — in the request object built by `assemble_otis_prompt`, delete the `context_management` property, the `betas: ["context-management-2025-06-27"]` property, and the comment lines that explain them (the "Sent unconditionally…", "trigger, keep, …", and "The SDK only attaches the anthropic-beta header…" comments). The `cache_control` lines directly above stay.
2. `src/otis/standing_note.ts` — simplify `place_standing_note` to: no note → `[...conversation_opening, ...replayed_turns]`; note → `[...conversation_opening, standing_note, ...replayed_turns]`. Delete `last_compaction_boundary_index` and the "slot is logical, not positional" comment. `render_standing_note` is untouched.
3. `src/anthropic/model_response_outcome.ts` — in `classify_model_response`, delete the `case "compaction":` label; `case "pause_turn":` keeps returning `{ status: "pause" }`. The switch ends in a throwing `default`, not a `never` check, so this compiles; if the server ever sends `compaction` again it will surface loudly there, which is intended.
4. `src/anthropic/anthropic_models.ts` — delete `otis_model_supports_compaction` and its comment.
5. `src/anthropic/anthropic_client_seam.ts` — in `verify_api_key_connection`, delete the `otis_model_supports_compaction(models)` check and its `{ status: "compaction_unsupported" }` return; remove the now-unused import from `./anthropic_models`.
6. `src/anthropic/connection_outcome.ts` — remove the `{ status: "compaction_unsupported" }` member from the outcome union.
7. `src/pages/technical_config_page.ts` — remove the `outcome.status === "compaction_unsupported"` branch (the alert and the `connection_failed` line). The compiler flags this spot once step 6 lands.
8. `src/anthropic/anthropic_types.ts` — code unchanged; reword the seam comment so it no longer presents compaction as the endpoint's purpose. Suggested wording: "The one seam onto the SDK's beta message surface. Every other module imports the message/tool/content/stop-reason surface from here and never from the SDK directly, so the eventual promotion out of beta is a one-file change. Transport/model-catalog concepts (Anthropic.ModelInfo, Anthropic.APIError, Anthropic.ErrorType) are unaffected by the endpoint move and stay direct SDK references at their call sites."

No data migration: stored transcripts never contain `compaction` content blocks — `clear_tool_uses_20250919` produces none and `compact_20260112` never ran — so the removed boundary scan has no stored data to miss.

## Tests

Five test files reference the removed surface; update their expectations (delete compaction cases, adjust assembled-request assertions to expect no `context_management`/`betas`):

- `tests/otis/otis_prompt_assembler.test.ts`
- `tests/otis/standing_note.test.ts`
- `tests/anthropic/model_response_outcome.test.ts`
- `tests/anthropic/anthropic_models.test.ts`
- `tests/otis/run_otis_turn.test.ts`

Run only these five plus `tests/anthropic/connection_outcome.test.ts` and `tests/pages`-adjacent files if the compiler points there: `npx vitest run tests/otis/otis_prompt_assembler.test.ts tests/otis/standing_note.test.ts tests/anthropic/model_response_outcome.test.ts tests/anthropic/anthropic_models.test.ts tests/otis/run_otis_turn.test.ts tests/anthropic/connection_outcome.test.ts`. Do not run the full suite. Run `tsc` separately, never concurrently with vitest (memory pressure kills both).

## Docs to align

- `planning/platform/model_providers.md` — "Caching and compaction" becomes caching-only: keep the two-marker description and the 1h rationale; record that `context_management` was removed, that `compaction` is no longer a handled stop reason (it would now hit the classifier's throwing default), and that context-window overflow surfaces as `context_exhausted`. If a conversation ever genuinely needs trimming, that is a design decision to make then — nothing is scheduled. Also update the `verify_api_key_connection` bullet in "The call seam" and the last line of "Context window".
- `planning/otis/prompt_composition.md` — "The conversation": the standing note is spliced right after the opening, no compaction-boundary case. "The request": drop the compaction-edit mention.
- `planning/platform/data_and_storage.md` — grep for `compaction` and align the affected sentence(s) with the removal; report if the mention turns out to be more than descriptive.
- `planning/INDEX.md` — the `model_providers.md` route line: "caching and compaction" → "caching".
- `Status.md` — in "Where we are", the sentence claiming caching and server-side compaction ride every request: now only caching does.
- `planning/prose/Why_is_Otis.md` also mentions compaction — do not edit it; it is authored prose. Report the location to the user instead.

## Acceptance

- `rg -in "compaction|context_management|clear_tool_uses" src tests` returns nothing.
- `tsc` clean; the six named test files green.
- The assembler test's assembled request still contains both `cache_control` markers with `ttl: "1h"` and no `context_management` or `betas` field.
