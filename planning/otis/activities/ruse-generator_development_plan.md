# ruse_generator — development plan (pre-architecture-check)

Technical groundwork for M6, collected during the design sessions. This is input to the architecture check that opens the milestone in a fresh session — it precedes any concrete implementation planning and may overrule details here. The design of record is `ruse-generator.md`.

## Why a spike, and why the 400

Milestone discipline: every milestone opens with a throwaway spike against the live API, recorded in `anthropic_experiments/`, so later work reuses the finding instead of re-spiking.

The specific unknown for M6: the Anthropic API rejects combining the citations feature with structured outputs (`output_config.format`) in one call — the request fails with HTTP 400. That constraint is documented for *document* citations. Our situation is different in two untested ways:

- `web_search` attaches citations to its reply text always — there is no toggle. Whether a web_search call plus `output_config.format` returns 400 is not documented.
- `web_fetch` has a citations toggle, and we run it with `citations: {enabled: false}`. Whether a citations-disabled fetch call plus `output_config.format` passes is not documented either.

Why it matters: the audit steps want both web access and a typed verdict. If the combinations 400, each online audit becomes a pair of calls — an online call producing a prose report, then a cheap offline call shaping that report into typed data. If they pass, each audit is a single call. The spike decides the flow's call count; the design works either way.

Further spike items:

- Re-confirm the structured-output schema constraints on the models the flow will use (the earlier spike verified them on Haiku only): `additionalProperties: false` required; `minLength` / `maxLength` / `minItems` rejected.
- Confirm the `web_search` / `web_fetch` result-block shapes under the current tool versions on the flow's models (partly de-risked by the online-tools work).

## call_model — the new seam

- One request/response; returns the full `Anthropic.Message` (the flow reads text blocks, structured output, and search-result blocks from it).
- Options: model, effort, thinking, online, tools, output format, system, instruction/context, max_tokens.
- Type gates: `online` only with `Online_model_id` (existing pattern); effort and thinking not expressible with `Auxiliary_model_id` — Haiku rejects both parameters.
- `side_call.ts` stays untouched; the salient-words and soundscape callers remain on it. Folding it into `call_model` is a candidate for a dedicated rename/refactoring session, not for M6.

## Flow — technical notes

- The dispatch is plain async TypeScript: one named function per step, per-step bounded retries, one diagnostics-log line per step attempt (the `create_logger` pattern).
- Effort defaults to `high` when omitted — every step sets it explicitly.
- audit_input doubles as the sources harvest: title+url from `web_search_result` entries plus the urls of fetched pages (visible in the `server_tool_use` input blocks); dedupe by url. The citations feature is consumed nowhere.
- Failure semantics: a step that exhausts its retries fails the whole call; the tool result carries `is_error` and a short reason. Otis revises `correct_statement` and re-calls; the tool loop's round cap bounds total attempts per turn.

## Architecture adjustment (prerequisite — built before the flow)

The current persistence replays conversations as user/assistant text pairs only; tool round-trips are dropped. The flow's output must survive replay, so:

- `Stored_turn` gains structured tool entries (call input + result data per persisted tool call).
- `build_conversation` becomes a renderer over stored turns: it reconstructs tool_use/tool_result pairs so attribution survives — the entry re-enters the history in the tool's voice, never merged into Otis's text. The result content is the to_otis rendering: per-tool markdown, no raw JSON.
- Each tool declares its two renderings where the tool is defined (the bundle): to_otis none / one-line note / full record; to_user content block / nothing. Existing tools keep today's behavior — `read_realm` transient by design, notebook and person-information render nothing to_user.
- The conversation view renders to_user blocks; the statement block is the first consumer.
- Interplay with the `[OPEN]` interrupted-turn re-send: entries persist when the turn completes, so an interrupted turn re-runs the whole flow on re-send. Same behavior class as today; noted, not solved here.

## Code touchpoints

- `otis_prompt_assembler` — remove the `active_activity` slot and its `null` wiring (`build_prose_layers` in `prompt_box.ts`, `meet_otis_step.ts`).
- `run_otis_turn` — `extra_tool_bundles` dissolves into explicit composition: callers pass the full `tool_bundles`, the always-on pair via a new `otis_tool_bundles(user_id)` helper.
- A `ruse_generator` bundle joins every topic turn's composition (all intents; not meet-Otis).
- `topic_store` — the `Stored_turn` tool-entry storage from the architecture adjustment.

## Open

- The two authored Otis-facing texts: the tool description and the game text riding the to_otis rendering. Written after the algorithmic part stands; their names are decided then too.
- Sources: deliberately parked — whether and how they ship with the first version is undecided; the harvest seam in audit_input exists regardless.
- Statement-block styling in the conversation view.
- Rename cleanup: the milestone name in the roadmap, the authored stub file under `otis/activities/`, and the pointers in `INDEX.md` / `Status.md` (the INDEX link currently points at the old file name).
