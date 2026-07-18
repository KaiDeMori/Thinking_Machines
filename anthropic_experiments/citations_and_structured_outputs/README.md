# citations_and_structured_outputs

The **M6 Part B spike** — citations × structured outputs, before the `call_model` seam or the `ruse_generator` flow is designed. Nothing here ships.

Prior spikes (`../browser_direct_call/`, `../notebook_and_structured_output/`, `../online_tools/`) already proved browser-direct calls, the `output_config.format` shape and its schema limits (on Haiku only), and the native `web_search` tool round-tripping through a manual loop. This one answers the one open question that decides the `ruse_generator` flow's call count: **can an online tool (`web_search` / `web_fetch`) ride in the same call as `output_config.format`, or does it 400?**

Design of record: `../../planning/otis/activities/ruse_generator_implementation_plan.md` (§ Part B), `../../planning/platform/model_providers.md` (§ Server-side online tools, § Custom tools and structured outputs).

---

## Why this needs a live-API test

The documented incompatibility — citations + `output_config.format` = HTTP 400 — is documented only for **document** citations. Two situations the flow actually hits are untested:

- `web_search` attaches citations to its reply text **always** — there is no toggle. Whether a `web_search` call plus `output_config.format` 400s is undocumented.
- `web_fetch` has a citations toggle, and the flow intends to run it **off** (`citations: {enabled: false}`). Whether a citations-disabled fetch call plus `output_config.format` passes is undocumented too.

If either combination 400s, that audit step becomes a pair of calls (an online call producing a prose report, then a cheap offline call shaping that report into typed data). If it passes, the audit is a single call. The design works either way — this spike pins down which.

## The three questions

1. **The decider.** Does `web_search` + `output_config.format` 400? Does `web_fetch` (citations off) + `output_config.format` 400? (A contrast run with citations *on* checks whether the toggle cleanly governs the incompatibility, matching the documented document-citation rule.)
2. **Re-confirm the structured-output schema constraints** on the flow's models — the earlier spike verified them on Haiku only. Specifically: `additionalProperties: false` required; `minLength` / `maxLength` / `minItems` rejected.
3. **Confirm the `web_search` / `web_fetch` result-block shapes** under the current tool versions (`web_search_20260209` / `web_fetch_20260209`) on the flow's models — a byproduct of the block dumps in question 1. `web_search`'s shape was already seen in `../online_tools/`; `web_fetch`'s is new here.

## Build

One file — `index.html`. Vanilla HTML + an inline `<script>` using **raw `fetch()`**, not the SDK — the official SDK strips unsupported schema keywords (`minLength` etc.) client-side before sending, which would hide the very 400s question 2 is checking for. Reuses the browser-direct headers proven in `../browser_direct_call/` (`anthropic-dangerous-direct-browser-access: true`).

Five buttons, one per test, plus an append-only output box (Copy / Clear) that dumps every content block as full JSON (opaque fields elided), flags `pause_turn` resumes, and prints `HTTP <status>` + the raw body on any non-200:

- **T1 — control.** `output_config.format`, no tools. Runs on the T1–T4 model list. Expected: 200 + schema-valid JSON on every model — this is also the schema-constraint happy path baseline.
- **T2 — `web_search` + format.** The search decider. Forces one search, then requires the reply to conform to the schema.
- **T3 — `web_fetch` (citations OFF) + format.** The fetch decider. The prompt seeds a URL (`web_fetch` only fetches URLs already present in the conversation).
- **T4 — `web_fetch` (citations ON) + format.** Contrast with T3.
- **T5 — schema constraints (raw).** A baseline valid schema, then one probe each with `additionalProperties` omitted, with `minLength` added, and with `minItems` added — across Haiku + Sonnet 5 + Opus 4.8.

T1–T4 run over a comma-separated model list, defaulting to **one** model (`claude-sonnet-5`). Citations × structured-output compatibility is an API-level constraint, not a per-model one — the first run of this spike confirmed identical 200/400 outcomes on Sonnet 5 and Opus 4.8 across all of T1–T4, so testing both by default only doubled the cost for no differential signal. Add `claude-opus-4-8` to the field only for a one-off double-check. T5 runs over its own list, defaulting to `claude-haiku-4-5,claude-sonnet-5` (Haiku as the prior baseline, one Online-tier model as a spot check — Opus dropped for the same reason).

Every online test (T2–T4) uses the **same schema and `effort: "low"`** as the T1 control, so a 400 on the tool variant is unambiguously about the tool/citations, not the request shape. Effort is omitted for Haiku specifically — it 400s on the `effort` parameter outright (`"This model does not support the effort parameter"`), a failure mode the first run hit on all four T5 Haiku probes, invalidating that data. T2 uses the `audit_input`-shaped schema (`{entirely_true, reason}`); T3/T4 use the `audit_delta`-shaped schema (three booleans + `notes`) — the two shapes the real flow's `audit_input` and `audit_delta` steps will actually return.

`web_fetch` sets `max_content_tokens: 1000` on both T3 and T4 — the first run fetched the full Wikipedia Gold article (164,251 chars) into context on every call, which is most of what made that run expensive. The compatibility question doesn't depend on how much content was fetched, only on whether the call 400s.

**Caveat for the Part C author:** these findings are about the raw wire contract. The shipped app calls through `@anthropic-ai/sdk`, which silently strips unsupported schema keywords before sending — so a `minLength`/`minItems` constraint (if confirmed — see Findings) is a real API limit but is never something the app's own code needs to guard against; the SDK already prevents it from reaching the wire.

**Unplanned finding (cost-relevant):** the `_20260209` web_search / web_fetch tools route through server-side dynamic filtering that silently wraps the call in a `code_execution` sub-call — visible as `server_tool_use` blocks the app never declared. On Opus 4.8 in the first run, this sometimes failed and retried 2–3 times per call (tracebacks, `"Server tool use limit exceeded during code execution"`) before succeeding, each attempt adding output tokens and latency. This is inherent to the tool version the shipped app uses (not something the spike's own loop caused — every call in the first run resolved in a single HTTP round, `pause_turn` never fired) — worth remembering as a real cost/latency factor for the `ruse_generator` flow's online audit steps, independent of whether the tool combines with `output_config.format`.

## How to run

Serve over http (don't rely on `file://`) — e.g. the VS Code **LiveServer** used for the prior spikes — then open `citations_and_structured_outputs/index.html`, paste a real key, and click T1 through T5 in order (T1 first, since it's the control every other test is compared against).

## What to watch for

- **T1:** HTTP 200 and schema-valid JSON on every model. If T1 itself fails, the schema or `effort` shape is wrong and T2–T4 results are not trustworthy.
- **T2/T3:** a clean 400 naming the incompatibility (citations / structured outputs), or a completed run whose final text parses against the schema. Either is a valid, useful answer.
- **T4 vs T3:** if T4 400s while T3 passes, the `citations: {enabled: false}` toggle is confirmed to be what allows `web_fetch` to combine with `output_config.format`.
- **T5:** the baseline and `missing additionalProperties` probes behave as their labels say (200, then 400) on every model. The `minLength` / `minItems` probes are now known to return 200 (accepted), not 400 — see Findings; a future rerun that shows a 400 there instead would itself be a signal the API has changed again.
- Any missing HTTP status (a `fetch` throw with no `error.status`) is the CORS-block signature, not a schema/citations answer — check the devtools console.

## Definition of done — all satisfied

1. State plainly, for both `web_search` and `web_fetch`: **single call or pair of calls** — with the exact status/error that decided it. → **Single call**, both tools, both citations states.
2. State plainly: **do the schema constraints hold on Sonnet 5 and Opus 4.8**, same as the Haiku-only finding. → **Partially**: `additionalProperties: false` holds; `minLength`/`minItems` do not — now accepted on all three models tested (Haiku, Sonnet 5, Opus 4.8), correcting the earlier finding.
3. Record the `web_fetch_tool_result` block shape (title/url/content fields), alongside the already-known `web_search_tool_result` shape. → Done, see Findings § 3.
4. Record all of the above in *Findings* below, then fold the reusable facts into `../../planning/platform/model_providers.md` and update `../../planning/otis/activities/ruse_generator_implementation_plan.md` § Part B with the resolved call count. → Done; both docs updated; Part C is unblocked.

---

## Findings

**Result — resolved across two runs**, both saved in full to the repo root's `all_output.txt` at the time (a plain local file, not committed as part of this spike): the first (2026-07-18, pre-fix version, `claude-sonnet-5` + `claude-opus-4-8`) answered questions 1 and 3, and left question 2 unsettled for Haiku because of a bug in that version of the script; the second (fixed script, `claude-haiku-4-5` + `claude-sonnet-5`, T5 only) settled it.

### 1 — The decider: single call, not a pair — for both tools, both citations states

**No 400 anywhere in T1–T4, on either model.** `web_search` + `output_config.format` returned HTTP 200 with schema-valid JSON on both Sonnet 5 and Opus 4.8. `web_fetch` + `output_config.format` also returned 200 with schema-valid JSON on both models, **with citations both off and on** — the toggle made no difference to compatibility. This means the documented document-citations 400 does not extend to `web_search` or `web_fetch`: each `ruse_generator` online audit step (`audit_input`, and any `web_fetch`-based check) is a **single call**, not a call pair. The flow design in `../../planning/otis/activities/ruse_generator_implementation_plan.md` § Part B and `../../planning/platform/model_providers.md` are updated on that basis.

### 2 — Schema constraints: `additionalProperties: false` still required; `minLength`/`minItems` are no longer rejected

- **`additionalProperties: false` required** — confirmed on Haiku 4.5, Sonnet 5, and Opus 4.8: omitting it 400s with `"output_config.format.schema: For 'object' type, 'additionalProperties' must be explicitly set to false"`.
- **`minLength` / `minItems` — accepted (200), not rejected, on all three models.** The first run's bug (below) invalidated Haiku's data; the clean re-run confirms Haiku behaves the same as Sonnet and Opus. This contradicts the `../../planning/platform/model_providers.md` claim as it stood before this spike ("`minLength` / `maxLength` / `minItems` are rejected"), established against Haiku only in `../notebook_and_structured_output/` (2026-07-01) — that finding no longer holds, on any of the three models tested. Whether the constraint value is actually *enforced* during generation (as opposed to the keyword being silently accepted but ignored) is untested — no probe forced a response that would violate it.
- **The effort bug (first run only):** all four Haiku probes 400'd with `"This model does not support the effort parameter"` — a bug in the spike script, not a finding about schema constraints. Fixed (`build_output_config` omits `effort` for Haiku) and reconfirmed by the second run.

### 3 — Result-block shapes

- `web_search_tool_result.content` — confirmed unchanged from `../online_tools/`: an array of `web_search_result` entries (`type`, `title`, `url`, `encrypted_content`, `page_age`).
- `web_fetch_tool_result.content` — new shape, confirmed: `{ type: "web_fetch_result", url, retrieved_at, content: { type: "document", source: { type: "text", media_type: "text/plain", data }, title, citations: { enabled } } }`. The `citations.enabled` field on the nested `content` object mirrors the request-time toggle; no `citations` array appears on it either way in this run's short excerpts (the fetched Wikipedia page is prose, not something the model quoted verbatim in its final answer).

### Unplanned finding — dynamic filtering routes both tools through a hidden `code_execution` sub-call

Neither `web_search_20260209` nor `web_fetch_20260209` was accompanied by an explicit `code_execution` tool declaration, yet every T2–T4 response contained `server_tool_use` blocks naming `code_execution`, wrapping the actual `web_search`/`web_fetch` call inside model-authored Python (`r = await web_search({...})`). On Opus 4.8 specifically, this sub-call failed 2–3 times per test (`Traceback...`, `"Server tool use limit exceeded during code execution"`) before a final attempt succeeded — adding real latency (up to 28s on one T4 call, vs. 6–17s on Sonnet) and output tokens with no bearing on the compatibility question. This is inherent to the tool version the app will actually use in production, not an artifact of the spike's own loop (every call resolved in one HTTP round; `pause_turn` never fired). Worth remembering when Part C estimates the flow's real cost and latency per audit step.

### What this means for the build

No blocker for Part C: both `web_search` and `web_fetch` combine with `output_config.format` in one call, so each audit step is a single call as designed. The schema-constraint finding is folded into `model_providers.md` and `ruse_generator_implementation_plan.md` § Part B — `minLength`/`minItems` no longer need to be avoided when shaping a schema for these models, though the app's own code never needed to guard against them anyway (the SDK strips them before they'd reach the wire).
