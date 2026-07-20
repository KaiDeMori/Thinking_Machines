# ruse_generator — implementation plan (M6)

The one document for M6: the design of record, the outcomes of the pre-M6 architecture check, and the ordered implementation steps. It absorbs and replaces the earlier design doc, the development plan, and the architecture-check output files.

## The design (of record)

Otis presents an almost-true statement; the user hunts for the one planted flaw — declared openly, started in conversation.

### Decisions

- Otis initiates in conversation. No UI control. Otis learns of the ruse_generator from its tool description alone — no standing prose layer.
- Otis authors `correct_statement` (it holds the conversation) and calls `ruse_generator(correct_statement)` — one atomic tool call.
- The dispatch is a deterministic flow of `call_model` steps in TypeScript. Each step sets model and effort as typed literals.
- The alteration unit is one fact — semantic, not textual; sentence restructuring is allowed.
- The flow resolves into one of six mutually-exclusive states — one success, five failures — and each failure hands Otis its own directive (revise the statement, re-call as-is, or back off), never a single generic failure. Retries inside the flow are bounded and apply only to transient failures. See § Resolved states.
- web_fetch runs with `citations: {enabled: false}`; sources are harvested as plain title+url.

### Flow

1. audit_input — online: is `correct_statement` entirely true? Otherwise fail.
2. manipulate — strong model: produce `faulty_statement` (exactly one fact altered) and `altered_fact`.
3. audit_delta — structured output: exactly the declared fact differs; the faulty version is false; no secondary inconsistencies.
4. Return the `Ruse_record`.

### Ruse_record

```json
{
  "faulty_statement": "…",
  "altered_fact": "…",
  "sources": [{ "title": "…", "url": "…" }]
}
```

`correct_statement` is the tool input and persists with the tool entry. `url` must be non-empty; `sources: []` is legal.

### Renderings

- The UI renders content, never process.
- to_user: `faulty_statement`, one verbatim block, nothing else — shown at the call's position, before Otis's reply text. Otis never restates it and speaks after it.
- to_otis: state-specific. The success rendering carries the call input and the `Ruse_record` as a briefing (the secret side — `correct_statement`, `altered_fact` — plus the running instructions), then the sources, then the on-screen ruse statement itself as a `wrap_shown_in_chat` block, last (M7 Step 3: the statement is no longer folded inline; the chat legend carries the "already shown, speak after it" rule). Each failure state renders its own authored section. Markdown, no API vocabulary; `{{placeholders}}` are filled at render time. See § Resolved states.
- Turn records store tool entries; replay renders them into the history in the tool's voice. Each tool declares both renderings (existing tools: to_user nothing).

### Glossary

- ruse — deliberately kept semantically open.
- ruse statement — the artifact text: one almost-true statement with exactly one altered fact (≡ `faulty_statement`).
- `Ruse_record` — the type: `faulty_statement`, `altered_fact`, `sources`.
- `correct_statement` — the Otis-authored true statement; input to `ruse_generator`.
- `ruse_generator` — the tool Otis calls; its dispatch runs the flow.
- `call_model` — one request/response with a model.
- `ruse_instructions` — the running instructions to Otis for a round, now folded into the success rendering rather than a standalone section.
- to_otis / to_user rendering — the two renderings of a tool entry, named by their receiver.
- `altered_fact` — locator + intent of the alteration.
- resolved state — the flow's single typed outcome; one of `ok`, `input_statement_empty`, `input_statement_faulty`, `audit_delta_failed`, `retries_exhausted`, `refused`. See § Resolved states.

### Resolved states

The flow resolves into one discriminated union of six mutually-exclusive states — the resolve layer's single, lossless outcome. A short-circuit gate chain returns at the first failing gate, so exactly one state is produced and the union makes more than one unrepresentable.

| status | produced at | payload |
|---|---|---|
| `ok` | every step passed | the `Ruse_record` |
| `input_statement_empty` | the dispatch guard, before the flow | none |
| `input_statement_faulty` | `audit_input` rejects the truth check | the reason |
| `audit_delta_failed` | `audit_delta` rejects the alteration | the reason |
| `retries_exhausted` | transient failures exhaust retries at any step | none |
| `refused` | a model call is declined | none |

Gate order: `input_statement_empty` → `input_statement_faulty` → (manipulate) → `audit_delta_failed`; `retries_exhausted` and `refused` can arise at any step that calls the model.

**Refusal is the shared primitive.** `call_model` classifies `stop_reason: "refusal"` as its own outcome, distinct from a ready message and a request failure — deterministic, never retried, detected once for every caller (`Call_model_outcome` = `message_ready | refused | request_failed`). A step carries `refused` straight through (`Step_outcome` gains a `refused` kind), and `run_step_with_retries` retries only transient failures, so a refusal stops the loop by construction.

**Assemble is per-state.** The renderer branches on the resolved status and hands Otis a directive, never the raw mechanism: `input_statement_faulty` carries its reason and has Otis revise; `audit_delta_failed` and `retries_exhausted` say the statement was fine and to re-call or wait; `refused` says the subject is being blocked and to back off. `retries_exhausted` and `refused` carry no payload — the transient detail and the refusal category are logged at detection, not on the state.

**The store carries the discriminant.** Because the renderer must produce identical text live and on replay, the resolved status is persisted: `Stored_tool_entry_result` and its seam mirror `Tool_entry_result` widened from `ok | error` to an error arm that carries the tool-specific `status` and an optional reason.

## Settled by the architecture check

The pre-M6 check (deterministic sweep of the otis/anthropic/storage spine, judged against the plan) found no drift — the code matched the plan on every claim checked. Its outcomes, now fixed:

- **Extract first.** Turn orchestration (`execute_pending_turn`, `build_conversation`, `build_prose_layers`) leaves the page-layer `prompt_box.ts` for its own module before the substrate is built — the substrate must not be born inside a UI file.
- **Tool entries travel in-band.** The dispatch attaches the typed record to its result; `drive_tool_loop` collects entries in call order; `Otis_reply_outcome` carries the list out of the turn. No out-of-band collector — the outcome is the turn's record.
- **Renderings live in a standalone registry** (tool name → `{to_otis, to_user}`), not on the `Tool_bundle`. Both render sites run where no bundles are composed, and bundles are per-`user_id` closures — pure projections of stored data cannot require user-scoped construction. Bundles stay execution-only.
- **Failed declared-tool calls persist as entries too**, so the entry's result carries a record-or-error variant. The live to_otis history and the replay must match; a mid-turn failure that vanished on replay would leave Otis's revision-and-re-call unexplained.
- **`call_model` takes the API key as a parameter**, following `run_otis_tool_turn` — not `side_call`'s self-read from storage.
- **Old stored turns read tolerantly** — a missing entry list is an empty list; no IndexedDB version bump, since stored values are schemaless.
- Checked for disturbance: `thinking_visual_content` and the dev dump helpers read turn fields tolerantly, so the additive entries field does not affect them; `max_tool_rounds` already bounds the revise-and-re-call loop the design relies on.

## Part A — preparation (the architecture adjustment)

Built before the flow. Each step lands green on its own (`tsc`, suite, build); behavior is unchanged until Part C wires the new tool in.

### Step 1 — extract turn orchestration

- A new module `src/otis/topic_turn.ts` takes `execute_pending_turn`, `build_conversation`, and `build_prose_layers` from `prompt_box.ts`; the prompt box keeps only the composer UI.
- `otis_prompt_assembler` drops the `active_activity` slot (always `null` in production; only a test exercises it); the `null` wiring disappears from the extracted `build_prose_layers` and from `meet_otis_step`.
- `run_otis_turn`'s `extra_tool_bundles` dissolves into explicit composition: callers pass the full `tool_bundles`, with a new `otis_tool_bundles(user_id)` helper carrying the always-on pair (notebook, person information).
- Pure restructuring, no behavior change; tests reconciled.

### Step 2 — the tool-entry persistence substrate

- `Stored_turn` gains an ordered list of tool entries. An entry stores typed data — tool name, call input, result record or error, position in call order — not rendered text and not raw API blocks. Old records read tolerantly.
- One canonical order serves both renderings: `user_prompt` → tool entries in call order → `otis_reply`. This mirrors the API's own sequence — the tool result follows the tool call immediately; whatever Otis writes comes after. The visible chat shows the same order.
- `Tool_result_payload` is a union: plain transient text, or a declared entry — from which the loop derives the live text and error flag through an injected renderer, so a dispatch cannot supply divergent words. `drive_tool_loop` collects the entries; `Otis_reply_outcome` carries the list; `execute_pending_turn` persists it with the turn. Meet-Otis receives and ignores the field.
- The renderer registry: a standalone module mapping tool name to pure `{to_otis, to_user}` render functions over the stored entry. Tools without entries are simply absent from it.
- `build_conversation` (now in `topic_turn.ts`) becomes the to_otis projection: it reconstructs the assistant `tool_use` block (synthetic id; the input carries the call input) and the user-role `tool_result` block through the registry — the entry re-enters the history in the tool's voice, never merged into Otis's text, no raw JSON. The loop derives the live tool_result through the same registry renderer replay uses, so live turn and replay match by construction.
- `conversation_page`'s one-turn view renders the entries' to_user blocks before the reply. Existing tools declare no entries, so nothing changes visibly yet.
- Thinking blocks are not persisted and not reconstructed. Otis crafts `correct_statement` in thinking; it survives only as the call input.
- Per-tool policy, assigned: `ruse_generator` — entry stored, to_otis full (call + result), to_user the statement block. `read_realm` — no entry (transient by design). `notebook_*`, `person_information_write` — no entry (today's behavior; revisit only if a consumer appears). Default for future tools: no entry unless declared.
- Prove the substrate before the ruse_generator exists: a test-only tool that declares entries, asserted through store → replay → both renderings.
- Interplay with the `[OPEN]` interrupted-turn re-send: entries persist when the turn completes, so an interrupted turn re-runs the whole flow on re-send. Same behavior class as today; noted, not solved here.

## Part B — the spike (citations × structured outputs) — resolved

Milestone discipline: a throwaway spike against the live API, recorded in `anthropic_experiments/`, so later work reuses the finding instead of re-spiking. Independent of Part A; the finding below settles the flow's call count before Part C.

The question: the API rejects combining the citations feature with structured outputs (`output_config.format`) in one call — HTTP 400. That constraint is documented for *document* citations only; whether it extends to `web_search` (citations always on, no toggle) or `web_fetch` (run with `citations: {enabled: false}`) was undocumented.

**Answer, from `anthropic_experiments/citations_and_structured_outputs/` (Sonnet 5 and Opus 4.8): it doesn't extend to either.** `web_search` + `output_config.format` and `web_fetch` + `output_config.format` (both citations states) all returned HTTP 200 with schema-valid JSON — no 400 anywhere. **Each online audit step is a single call**, not a call pair; Step 4 below is designed on that basis.

Further spike items, also resolved:

- Structured-output schema constraints re-confirmed across Haiku 4.5, Sonnet 5, and Opus 4.8 (the earlier spike verified Haiku only): `additionalProperties: false` still required. `minLength` / `minItems` are no longer rejected — accepted (200) on all three models, contradicting the earlier Haiku-only finding. Whether the constraint value is actually enforced during generation, as opposed to the keyword being silently accepted but ignored, was not tested.
- `web_search_tool_result` and `web_fetch_tool_result` block shapes confirmed under the current tool versions on Sonnet 5 / Opus 4.8 — see `anthropic_experiments/citations_and_structured_outputs/README.md` § Findings and `platform/model_providers.md`.
- Unplanned finding: `web_search_20260209` / `web_fetch_20260209` route through server-side dynamic filtering that silently wraps the call in a `code_execution` sub-call, visible as undeclared `server_tool_use` blocks. On Opus 4.8 this sometimes failed and retried 2–3 times per call before succeeding — a real latency/cost factor for the flow's audit steps, independent of the call-count question above.

## Part C — the ruse_generator

> The flow outcome and the Otis-facing rendering were revised in a later resolve/assemble pass — see § Resolved states for the current shape. The steps below record the original build.

### Step 3 — the call_model seam — done

- `src/anthropic/call_model.ts`, beside `side_call`. One request/response; returns the full `Anthropic.Message` — the flow reads text blocks, structured output, and search-result blocks from it. Deliberately does not loop on `stop_reason: "pause_turn"` (that resume behavior belongs to `drive_tool_loop`'s multi-round tool_use pattern) — a caller that gets back a non-final response treats it as its own transient failure and retries with a fresh call.
- Options: model, effort, thinking, online, tools, `output_format`, system, instruction/context, max_tokens. The API key is a parameter.
- Type gates, implemented as compile-time `never` fields rather than a runtime check: `online`, `effort`, and `thinking` only exist on the `Online_model_id` branch of the options union; the `Auxiliary_model_id` branch types them `never` — Haiku rejects `effort`/`thinking` outright, and only the Online tier carries `online_native_tools`. `output_format` is unrestricted (structured output works on Haiku too, confirmed in Part B).
- `anthropic_client_seam.ts`'s `create_anthropic_client` and `describe_request_failure` are now exported (were private) so `call_model` reuses client construction and 401-handling instead of duplicating it.
- A generic `extract_structured_output(message)` helper (parse the first text block as JSON, `null` on no-text/parse-failure) lives alongside `call_model` — callers validate the field shape themselves, since each schema differs.
- `side_call.ts` stays untouched; the salient-words and soundscape callers remain on it. Folding it into `call_model` is a dedicated later session, not M6.

### Step 4 — the flow — done

- `src/otis/ruse_generator_flow.ts`. Plain async TypeScript: one named function per step, the flow takes `call_model` by injection (unexported `Call_model_fn` type, mirrors `run_otis_turn`'s `Tool_turn_runner`) so the steps are unit-testable offline.
- Both `audit_input` and `audit_delta` run `online: true` (Part B's spike explicitly exercised an audit_delta-shaped schema against `web_fetch`, confirming both are meant to re-verify against the world, not just check internal consistency); `manipulate` is offline. All three reuse `otis_model` — "strong model" is that one hand-edited constant, not a second tier — each with its own hand-tunable `Otis_reasoning_effort` constant defaulting to `"high"`, independent of `otis_reasoning_effort` (which tunes Otis's own conversational turn for a different job).
- Per-step attempt outcome is one of three kinds: `ok`, `semantic_failure` (a real verdict — statement untrue, or the delta audit rejects the alteration — returned immediately, never retried, since re-asking the same input won't flip a truth verdict), or `transient_failure` (malformed/unparseable structured output, or `call_model`'s own `request_failed`; a non-final `stop_reason` falls out of this too, since no text block means `extract_structured_output` returns `null`). A shared retry loop (`max_step_attempts = 3`, hand-tunable) retries only `transient_failure`; one diagnostics-log line per attempt via a new `create_logger("ruse-generator")` channel.
- Schemas settled: `audit_input` → `{entirely_true, reason}`; `manipulate` → `{faulty_statement, altered_fact}`; `audit_delta` → `{fact_differs_only, faulty_statement_is_false, no_secondary_inconsistencies, notes}`.
- `audit_input` doubles as the sources harvest, scanning its own response's `web_search_tool_result`/`web_fetch_tool_result` content blocks directly (not the `server_tool_use` input blocks) — title+url per `WebSearchResultBlock`, and `content.title ?? url` + `url` per `WebFetchBlock`; deduped by url. The citations feature is consumed nowhere.
- The flow returns `Ruse_generator_outcome` (`{status: "ok", record: Ruse_record} | {status: "failed", reason}`) — translating a `"failed"` outcome into the tool result's `is_error` + short reason, and Otis's revise-and-re-call, is Step 5's job, not yet wired.
- The flow's internal calls (audits, retries) are never stored; they exist only in the diagnostics log.
- Tests: `tests/anthropic/call_model.test.ts` (the pure `build_call_model_request`, mirroring `side_call.test.ts`) and `tests/otis/ruse_generator_flow.test.ts` (the flow via a scripted `call_model` stand-in, mirroring `topic_turn.test.ts`'s scripted-response style) — full success incl. source dedup, each semantic-failure path (no retry), and transient-failure retry-then-succeed / retry-then-exhaust.

### Step 5 — the bundle and the wiring — done

- `src/otis/ruse_generator_tool.ts` owns every tool-layer specific: the spec (`strict`, input `correct_statement`), `create_ruse_generator_dispatch(api_key, run_flow?)`, `ruse_generator_tool_bundle(api_key)`, and the `ruse_generator_entry_renderer` (`{to_otis, to_user}`). The renderer is co-located with the tool but registered from `tool_entry_registry.ts`; the tool imports only the `Tool_entry_renderer` *type* (`import type`, erased), so the runtime dependency is one-directional registry → tool, no cycle. The renderer stays a standalone pure projection, never attached to the execution closure.
- The dispatch always resolves to an `{entry}` payload — success, a flow `"failed"` outcome, and a blank/invalid `correct_statement` guard alike all become entries (the two failure paths as `outcome: "error"`, which `drive_tool_loop` turns into `is_error: true`). This keeps the live tool_result and its replay identical by construction, so Otis's revise-and-re-call is never left unexplained. Translating `Ruse_generator_outcome`'s `"failed"` into the tool result's error was this step's job, now done.
- `api_key` reaches the dispatch by closure, like the notebook/person bundles; `run_flow` is injectable for offline tests. The bundle joins `execute_pending_turn`'s composition (all intents), never `otis_tool_bundles` — which is shared with meet-Otis — satisfying "all intents; not meet-Otis". `run_otis_turn` already injects the production `render_entry_to_otis`, so the live turn renders the entry with no further wiring.
- As-built detail: `Ruse_record` → the entry's `Record<string, unknown>` record is a fresh object literal (a named interface is not assignable to `Record<string, unknown>`); the renderers read it back with a boundary cast through `unknown` (a named interface, unlike an anonymous object type, carries no implicit index signature).
- The tool description and `ruse_instructions` are provisional placeholders — the authored, persona-voiced texts and the statement-block styling are Step 6.
- Tests: `tests/otis/ruse_generator_tool.test.ts` (dispatch outcome mapping incl. the blank-input guard and the API-key/statement pass-through; both renderings for ok/error) via an injected fake flow. `tsc` / suite / build green (270 tests).
- Verified live end-to-end: Otis presents the ruse, the person hunts, Otis keeps the correct statement and altered fact secret and confirms the find. One correction the live run forced, already applied: the first placeholder `ruse_instructions` said "present the ruse statement," so Otis restated the statement that the `to_user` block already displays — it showed twice. The reworded instruction ("already shown; do not repeat; speak only after it") fixes it, confirming the design's "render the block, Otis speaks after it" split works as intended.

### Step 6 — the authored texts and the styling

- The Otis-facing texts now live in the authored activity markdown `otis/activities/ruse_generator.activity.md`, never in TypeScript (project rule: no markdown and no Otis-facing content in `.ts`). `src/otis/ruse_generator_activity.ts` loads it via `?raw` (like the prose layers) with a `##`-section parser and a throw-on-missing `ruse_generator_text(name)` accessor; `ruse_generator_tool.ts` reads the sections — `tool_description`, `ruse_instructions`, the `to_otis_success` / `to_otis_failure` render templates (with `{placeholders}`), `sources_heading`, `source_line`, `missing_input` — and fills the templates, holding no prose or markdown itself. The seam is built and green (272 tests); authoring the real wording (still provisional) is the open, user's part.
- Statement-block styling — done. The to_user block is wrapped in `.tool-statement` and styled in `conversation_page.css` as an accent-framed exhibit card, theme-token-driven (light/dark/pastel). A `compose_turn_html(turn)` helper in `conversation_page.ts` now serves both the replay view and the reveal moment — fixing a prior inconsistency where the reveal path rendered only Otis's reply and the statement block popped in a beat later on reload. Purely visual: no new copy, so no i18n or persona text. `tsc` / suite / build green (270 tests); confirmed live — the styled block reads well.

### Step 7 — test reconciliation

Close the milestone: restore green and re-assert the intended behavior.

## Parked and deferred

- Sources: whether and how they ship with the first version is undecided; the harvest seam in audit_input exists regardless.
- Deferred unchanged, for dedicated later sessions: the `side_call`-into-`call_model` fold; the meet-Otis turn-loop duplication; the `[OPEN]` interrupted-turn re-send.
- Replay of an entry whose tool is no longer registered throws, deliberately loud (comment at `render_entry_to_otis`). The tolerance-or-migration decision belongs to backup/restore, where stored topics first legally outlive the registry.
