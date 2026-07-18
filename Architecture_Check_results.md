# Architecture check (pre-M6) — results

Method: deterministic sweep of the otis/anthropic/storage spine (`blast_radius`, symbol listings, direct reads of the full turn path), judged against `otis/activities/ruse-generator_development_plan.md` and the roadmap. No agents used.

## Drift

None — the code and the plan agree on every claim checked:

- Persistence replays turns as user/assistant text pairs only: `build_conversation` (topic) and `conversation_turns_to_messages` (meet-Otis) both drop tool round-trips.
- `active_activity` is `null` in both production callers (`prompt_box`, `meet_otis_step`); only a test exercises the non-null path. Safe to remove as planned.
- `run_otis_turn` hard-codes the notebook and person-information bundles behind `extra_tool_bundles`; the planned `otis_tool_bundles(user_id)` recomposition fits cleanly.
- No `call_model` seam exists yet; `side_call` is the narrow string-returning shape the plan says to leave untouched.

## Health

- **Dependency direction** — clean: pages → otis → anthropic, pages/otis → storage, no cycles. One inconsistency: `side_call` reads the stored API key itself, while `run_otis_tool_turn` takes it as a parameter; `call_model` should take the parameter form.
- **Cohesion** — turn orchestration sits in the page-layer `prompt_box.ts` (the one open decision, see the decisions file). Otherwise modules are single-purpose and well named.
- **Duplication** — the two turn shapes and their two text projections (topic vs meet-Otis) are deliberate; M6 widens the divergence knowingly (entries only on `Stored_turn`). Accepted.
- **Dead code** — `get_remembered_anthropic_models` has no callers (documented as held-for-later); `read_realm_tool` and `find_realm_body` are exported for tests only. Harmless; left alone.
- **Testability** — the seams the substrate needs are already stub-friendly and tested (`Tool_turn_runner`, `Message_creator`, the store suites). The ruse flow should take `call_model` by injection the same way.
- **Naming** — consistent with the project standard; no new divergence found.

## Determined in the check

Choices that looked like forks but have only one viable side:

- **Tool entries travel in-band.** `Tool_result_payload` gains an optional typed entry record; `drive_tool_loop` collects `{tool_name, input, record}` in call order and `Otis_reply_outcome` carries the list; `execute_pending_turn` persists it. The alternative — an out-of-band collector threaded through the composition — splits the turn's record across a mutable side channel with undefined contents on a failed turn. Not a real option.
- **Renderings live in a standalone registry** (tool name → `{to_otis, to_user}`), not on the `Tool_bundle`. Both render sites run where no bundles are composed (`conversation_page`; `build_conversation` before `run_otis_turn`), and bundles are per-`user_id` closures — pure projections of stored data cannot require user-scoped construction. The bundle option is eliminated by that constraint, not merely outweighed.
- **Failed `ruse_generator` calls persist as entries too**, so the entry's result carries a record-or-error variant. The plan's principle that the live to_otis history and the replay match would break if a mid-turn failure vanished on replay while Otis's revision-and-re-call remained.

## M6 fit — confirmed touchpoints

- `Stored_turn` gains ordered tool entries; old records read tolerantly (`?? []`), no IndexedDB version bump needed since stored values are schemaless.
- `drive_tool_loop` / `Otis_reply_outcome` carry entries out of the turn and the renderer registry projects them, both as determined above; `build_conversation` becomes the to_otis projection; `conversation_page` renders entry blocks before the reply in the one-turn view.
- `otis_prompt_assembler` drops `active_activity`; `run_otis_turn` recomposes via `otis_tool_bundles(user_id)`; new `src/anthropic/call_model.ts` beside `side_call`.
- Checked for disturbance: `thinking_visual_content` and the dev dump helpers read turn fields tolerantly — an additive entries field does not affect them. `max_tool_rounds` already bounds the re-call loop the design relies on.

## Deferred (unchanged)

The `side_call`-into-`call_model` fold; the meet-Otis turn-loop duplication; the `[OPEN]` interrupted-turn re-send behavior class.

Decisions needing a human choice: `Architecture_Check_important_decisions.md`.
