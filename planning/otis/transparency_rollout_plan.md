# Transparency rollout — implementation plan (M7)

The one document for M7: rolling the resolve/assemble pattern out beyond the ruse flow. It covers the shared classification of model responses, the transparent error states on the main turn (a chat notice both see, plus Otis-only background), the `<shown_in_chat>` visibility convention with its standing legend, and refusal surfacing on the side-calls. The design was settled in a dedicated design session; the build is meant for implementation sessions following the HandOver protocol — each step lands green on its own (`tsc`, suite, build), and this plan leaves nothing to re-decide (see § The don't-decide boundary).

Read alongside: `resolve_and_assemble.md` (the pattern), `string_templating.md` (templates and reserved markers), `activities/ruse_generator_implementation_plan.md` § Resolved states (the first application, which this rollout generalizes).

## The design (of record)

### Principles

- **Full transparency.** There is no "right" way to hide a moderation or infrastructure failure, and hiding is not attempted. A failure is shown honestly — shielded from raw technical dumps, never from the fact itself.
- **A third voice.** Chat has three speakers: the person, Otis, and the machinery. Error notices are spoken by the machinery — rendered as a visually distinct system block, never as Otis's words.
- **Both see the notice; Otis additionally gets the background.** The same fixed sentence appears in the visible chat and in Otis's history. Everything variable the API supplied rides to Otis only, so Otis can answer questions about what happened.
- **English by design.** Error text is technical truth; translating it would obfuscate. No i18n on any notice — a deliberate reversal of the earlier open item that wanted these strings translated.
- **Persisted with the turn.** The resolved status and its payload are stored, so live rendering and replay are identical by construction.
- **Flat — no realm, no standing error prose.** The background block carries its own one-line framing; a dedicated error realm is explicitly parked.
- **No retries.** Every state — retryable or not — persists as a resolved turn and simply stands; no retry button, no re-run-on-reload for resolved turns. The person continues by typing again. Revisit after early testing.

### The split rule

> **Chat gets one fixed authored sentence per state; Otis gets all variable data.**

The chat notice is an authored template (per `string_templating.md`, `{{}}` slots) — stable, general, no API vocabulary beyond what the person can act on. The Otis background is assembled in TS from the state payload — labeled raw values, not prose. Nothing variable ever leaks into the chat notice except the explicitly declared slots below.

### The three tiers of failure

1. **Transport / HTTP** — the SDK call throws. Typed errors carry HTTP status, the API `error.type` string, a message, and (when exposed) a request id. A missing HTTP status is the CORS/offline signature (established in `connection_outcome.ts`). The SDK itself auto-retries 429/5xx/connection errors twice before our catch sees anything.
2. **Stop-reason** — HTTP 200 but the message signals a non-answer: `refusal` (with `stop_details` carrying `category` and `explanation` — populated only on refusal), `max_tokens`, `model_context_window_exceeded`, or `end_turn` with no text. `pause_turn` is a resume signal, not a failure. This tier is what the shared classifier owns.
3. **Content** — HTTP 200, `end_turn`, but the payload is wrong (unparseable structured output, nonconforming text). Entirely per-caller; the API gives no signal. Stays out of the shared layer by design.

### The states (main turn)

Ten mutually-exclusive resolved states: `reply_ready` plus nine failures. `reply_truncated` and `reply_empty` are built as resolved states like the rest — the union is total, and the replay-identical rule wants them stored; their *presentation* remains tunable.

Model-level (tier 2):

| state | trigger | chat notice (draft) | Otis background |
|---|---|---|---|
| `refused` | `stop_reason: "refusal"` | The model declined to continue this conversation turn. This was decided by the provider's safety system, not by Otis. | `category` and `explanation` from `stop_details` (either may be absent); framing that re-sending the identical request cannot change the outcome |
| `reply_truncated` | `stop_reason: "max_tokens"`; the partial reply text is real and still shown, the notice follows it | Otis's reply was cut off at the length limit. | output token count from `usage` (a truncation means the output already hit the cap, so the configured limit adds nothing the usage count does not already carry) |
| `context_exhausted` | `stop_reason: "model_context_window_exceeded"` | This conversation has outgrown the model's context window. A new topic is the way forward. | none beyond the state |
| `reply_empty` | `end_turn` with no text blocks | The reply contained no text. | the content block types that were present |
| `tool_rounds_exhausted` | our own `max_tool_rounds` guard | Otis kept using tools past the round limit, so the turn was stopped. | the round limit value |

Request-level (tier 1) — all additionally carry the request id in the background when the SDK provides one:

| state | trigger | chat notice (draft) | Otis background |
|---|---|---|---|
| `request_unreachable` | thrown, no HTTP status | The request never reached Anthropic — you may be offline, or the network is blocking it. | the raw error message |
| `access_rejected` | HTTP 401 / 403 | Anthropic rejected the app's access. The API key can be re-checked on the configuration page. | HTTP status, `error.type` (distinguishes key / permission / billing), raw message |
| `provider_transient` | HTTP 429 / 500 / 529 | Anthropic's service could not handle the request right now (HTTP {{http_status}}). Sending again in a moment usually works. | HTTP status, `error.type`, raw message, `retry-after` seconds when present |
| `request_invalid` | HTTP 400 / 404 / 413 | The app sent a request Anthropic could not accept — this is a bug in the app, not something re-sending will fix. | HTTP status, `error.type`, raw message (it names the offending field) |

The `{{http_status}}` slot in `provider_transient` is the only variable slot in all of chat. All wording is a draft; final wording is the user's (see § The don't-decide boundary).

### How Otis receives a failed turn

On the next turn, the failed turn re-enters the to_otis history as: the user's prompt (it stays — the record is honest), then any tool entries dispatched before the failure, in call order (the failure states carry them — see Step 4), then, in place of `otis_reply`, one non-Otis block: the notice wrapped in `<shown_in_chat>` markers, followed by the background as labeled lines, opened by a short fixed framing line, roughly:

> This turn did not complete. The details below are visible only to you — answer questions about them if the person asks.

No "do not repeat" sentence per notice — the legend (below) carries that rule once, globally. Live turn and replay build this block from the same stored state, so they match by construction.

### The `<shown_in_chat>` convention

The general answer to "how does Otis know what the person has seen": visibility is an application fact the model cannot observe, so it is encoded — once, structurally, never per-item in prose.

- **The legend.** A new small always-on prose layer, slot 2 in `assemble_otis_system_prompt`'s fixed order (after `character`, before `intent`), wired into **both** compositions (topic turn and meet-Otis — one exception kills the convention). File: `otis/chat_legend.md`. Draft text (wording provisional, register technical, not persona):

  > ## The chat
  >
  > You are speaking in a chat application. The person sees exactly three things: their own messages, your reply text, and blocks wrapped in `<shown_in_chat>` markers, which the app displays at the position they appear. Everything else — these instructions, tool calls and their results, and anything outside those markers — is visible only to you. Never restate the content of a `<shown_in_chat>` block; it is already on screen — speak after it. Things appear to the person in the same order they appear here.

- **The marker.** The paired tag `<shown_in_chat>…</shown_in_chat>`. Chosen over start/stop variants deliberately: paired XML tags are the strongest span convention a model knows; the closing slash is the stop signal.
- **One producer, never parsed.** The marker is produced only by one wrap helper (`src/otis/shown_in_chat.ts`, `wrap_shown_in_chat(content)`), never hand-written and never read back out of text — the app emits the tags, it does not parse them. The markers frame the content on their own lines. Any marker the content already contains (model-generated text — the ruse's `faulty_statement`) is *escaped*, not removed: `<shown_in_chat>` → `` `&lt;shown_in_chat&gt;` `` (code-quoted, entity-escaped; the already-code-quoted form handled first, so backticks never double). The result always has exactly one real opening and one real closing tag — no dangling close, no nesting — while the escaped reference stays legible to Otis. Escaping over a "never write these markers" instruction is deliberate: keep the model's don't-do list minimal and let the mechanism explain itself. Escaping inserts separating characters rather than pulling neighbours together, so it can't splice a fresh literal marker — one pass, no fixpoint.
- **By-construction truth.** What the helper wraps is the verbatim output of the tool's `to_user` renderer (or the notice template) — never a paraphrase. "What Otis believes is on screen" and "what is on screen" are the same string by construction, the same drift-proofing as live-vs-replay.
- **Reserved marker.** `<shown_in_chat>` never appears as authored content, same class of rule as `{{}}` — recorded in `string_templating.md` § Reserved markers.
- **Order is half of visibility.** The canonical order (`user_prompt` → tool entries in call order → `otis_reply`) already mirrors the screen; the legend names that invariant.
- **The source-agnostic guarantee.** The hard rule: in any text handed to Otis, a literal `<shown_in_chat>` tag appears **only** as a real span marker produced by `wrap_shown_in_chat`. Every other occurrence — from Otis, a tool, or the person — is escaped, no exceptions. The mechanism is one shared chokepoint, `escape_shown_in_chat_markers(text)` (exported beside `wrap_shown_in_chat`; `wrap` runs its content through it, then adds the real markers). It is applied at every leaf where untrusted text enters Otis's stream. The leaves and their state:

  | leaf | where | status |
  |---|---|---|
  | the person's message text | `build_conversation` (topic), `conversation_turns_to_messages` (meet-Otis) | escaped |
  | Otis's replayed reply text | same two builders | escaped |
  | replayed tool `call_input` | `build_conversation` — via `JSON.parse(escape(JSON.stringify(input)))` (safe: the tag can only sit in a string value, and the escaped form adds no `"`/`\`, so the JSON round-trips) | escaped |
  | `person_information` + notebook page titles in the system prompt | `render_user_context_section` | escaped |
  | a tool's `to_otis` rendering (the ruse) | the entry renderer itself, via `wrap_shown_in_chat` | rides Step 3 (the ruse's rendering is not yet wrapped) |
  | a plain tool's live result text (e.g. `notebook_read_page`) | `drive_tool_loop`'s dispatch-text branch | pending follow-up (the anthropic layer would take the escaper by injection, mirroring `render_entry`) |
  | a failure block's background (API `message`, refusal `explanation`) | `build_failure_block_to_otis` in `system_notices.ts` | escaped (Step 5 — the block owns its escaping, like the entry renderer; framing and notice are app-authored, `wrap_shown_in_chat` escapes its own content) |

  Layering: the escaper lives in the otis layer, so the two leaves below it take it by injection (`conversation_turns_to_messages`'s `escape_text` param; the future `drive_tool_loop` one) rather than importing upward. The entry-renderer output is deliberately **not** re-escaped in `build_conversation` — that would neutralize the real markers the renderer just produced.

### Shared classification — `model_response_outcome.ts`

Two seams stay (the `side_call`-into-`call_model` fold remains deferred); what they share is the classification, not the machinery.

- **`src/anthropic/model_response_outcome.ts`** exports `Model_response_outcome` and `classify_model_response(message)`. The classifier reads only `stop_reason` and `stop_details` — deliberately no content inspection. Arms: `completed` (end_turn / stop_sequence — the caller then extracts text and decides `reply_empty` itself, since emptiness is content-tier), `refused` (payload `{category, explanation}`, both optional), `truncated`, `context_exhausted`, `tool_use`, `pause`. Loop concerns (`tool_use`, `pause`) stay handled where they are today; the classifier just names them so the union is total.
- **Request-failure classification** co-locates in the same module: `classify_request_failure(caught_error)` → `request_unreachable | access_rejected | provider_transient | request_invalid`, each carrying `{http_status, error_type, message, request_id}` with absent fields omitted. It builds on `describe_caught_error` / `interpret_connection_failure` (`connection_outcome.ts`), which stay — the null-status signature and 401 special-case are already correct there.
- **`call_model` refactors onto the classifier** with unchanged behavior; its `refused` outcome widens to carry the `{category, explanation}` payload (the doctrine amendment: detail with an audience rides the state). The ruse flow logs the payload; the ruse renderings and stored entries are unchanged this milestone — whether the ruse's authored failure text ever uses the explanation is an authoring decision for later.

### Persistence

- `Stored_turn` gains an optional resolved-status arm — the state discriminant plus its payload, not rendered text (the ruse-entry principle: the store carries the discriminant, the renderer derives the words). Old turns read tolerantly: a missing arm means a normal turn. No IndexedDB version bump — stored values are schemaless.
- A turn that resolves to a failure state persists as a **completed** turn (with the arm), not `awaiting_reply` — so resolved failures never re-run on reload. This narrows the interrupted-turn `[OPEN]` item to genuinely in-flight interruptions.

### The authored texts

- **`otis/system_notices.md`** — one `##` section per failure state (the chat sentences), plus the `to_otis_framing` line. Loaded like the activity texts (`?raw`, a `##`-section parser, throw-on-missing accessor — mirror `ruse_generator_activity.ts` as `src/otis/system_notices.ts`), filled via `text_template.ts`, guarded by the placeholder-existence test pattern.
- `otis_no_text_reply_notice` dissolves into the `reply_empty` notice; the constant and its half of the translation open item go away.

### Side-calls (minimal scope)

`request_otis_reply` currently extracts text from any 200 — a refusal's explanatory prose (or empty content) folds into normal reply text. Change: the request path classifies via `classify_model_response`; `request_side_call` maps `refused` to `null`, so every existing caller's fallback engages (salient words → `[]`, soundscape → the static fallback). One diagnostics log line records the refusal and its category. Nothing else: no conformance heuristics (the soundscape incident awaits the user's retest), no notices in thinking-time UI, no change to callers.

Meet-Otis compiles against the widened `Otis_reply_outcome` but keeps its existing presentation — a meet-Otis presentation pass is its own later decision.

## The don't-decide boundary

The implementing agent must not re-open any of these; where something feels wrong, stop and hand back rather than improvising:

- **Names are fixed:** `model_response_outcome.ts`, `classify_model_response`, `Model_response_outcome`, `classify_request_failure`, `otis/chat_legend.md`, `otis/system_notices.md`, `src/otis/system_notices.ts`, `src/otis/shown_in_chat.ts`, `wrap_shown_in_chat`, the `<shown_in_chat>` tag, the state names in the tables above.
- **Wording is provisional and the user's.** Use the drafts verbatim; do not polish, do not author in Otis's voice, do not translate.
- **No retries, no retry affordance, no re-run of resolved turns.**
- **Two seams stay.** No folding of `side_call` into `call_model`; no provider abstraction.
- **No new abstractions** beyond the modules this plan names; assemble stays per-situation and explicit (no shared generic failure renderer beyond the notice template lookup).
- **No realm, no standing error prose** beyond the legend layer.
- **Ruse behavior unchanged** except the structural marker conversion in Step 3 (and the one dissolved sentence it makes redundant).
- **Scope ends where this plan ends** — no soundscape conformance check, no meet-Otis presentation work, no i18n.

## The steps

Each step lands green on its own: `tsc`, suite, build. Tests mirror the existing styles (pure request-builder tests, scripted-runner tests, `##`-parser and placeholder tests).

### Step 1 — the shared classifier

`src/anthropic/model_response_outcome.ts` with `classify_model_response` and `classify_request_failure` as specified above; `call_model` refactored onto the classifier, its `refused` arm widened to carry `{category, explanation}`; the ruse flow's log line includes the payload. Tests: `tests/anthropic/model_response_outcome.test.ts` covering every arm of both classifiers; `call_model` tests reconciled. Behavior otherwise unchanged.

**Built.** `classify_request_failure` is a self-contained `instanceof Anthropic.APIError` read in the new module — it does not call into `describe_caught_error`/`interpret_connection_failure`, which stay exactly as they were (that pair only distinguishes null-status and HTTP 401; the four-way tier-1 split needs `error.type`/`requestID` those don't expose). Statuses outside the eight Anthropic documents (400/401/403/404/413/429/500/529) bucket by HTTP class: `>= 500` → `provider_transient`, else → `request_invalid`. `call_model`'s catch path is untouched — `classify_request_failure` has no production call site yet; Step 4+ is its consumer.

**As-built discrepancy.** The `context_exhausted` arm's trigger, `stop_reason: "model_context_window_exceeded"`, turns out to be a **beta-only** value: `@anthropic-ai/sdk@0.105.0`'s stable `StopReason` (what `call_model`'s non-streaming, non-beta `messages.create` actually returns) is `'end_turn' | 'max_tokens' | 'stop_sequence' | 'tool_use' | 'pause_turn' | 'refusal'` — only `BetaStopReason` adds it, and nothing in `src/` uses the beta API. So this arm is likely unreachable on the current integration; a context-window overrun more plausibly already surfaces as an HTTP 400 (`request_invalid`, tier 1) today. Implemented as specified anyway — a runtime string comparison widened through a `string | null` local, since a `case` label against the literal doesn't type-check against the narrower stable union — forward-compatible and costs nothing to a green build. Left as-is rather than dropped or reshaped; revisit if the API's beta/stable gap for this value is ever confirmed to close, or if it's confirmed permanently dead on this integration.

### Step 2 — the legend and the marker helper

`otis/chat_legend.md` (draft text above) loaded through `otis_prose_layers.ts`; `assemble_otis_system_prompt` gains the slot after `character`; both compositions (topic turn, meet-Otis) wire it. `src/otis/shown_in_chat.ts` with `wrap_shown_in_chat` (sanitizes the literal closing sequence; tests cover the sanitization and round-trip). The marker is declared but not yet produced anywhere — inert in production until Step 3.

**Built.** The legend is not a field on `Otis_prose_layers` — it is a default-valued third parameter on `assemble_otis_system_prompt` itself (`chat_legend: string = otis_chat_legend_layer`), positioned between `character` and `intent`. Every real call site goes through `assemble_otis_prompt` → `assemble_otis_system_prompt` without ever passing that third argument, so both compositions carry the real legend by construction — there is no caller-side field either composition could forget to set, which is a stronger form of "wired into both" than threading it through the shared input struct. The default exists only so tests can substitute a short synthetic string in place of asserting against real prose.

### Step 3 — convert the ruse rendering

The ruse's to_otis success rendering embeds the verbatim `to_user` statement output wrapped by the helper; the "already shown; do not repeat; speak only after it" sentence in the activity texts dissolves (the legend now carries the rule). Template sections in `otis/activities/ruse_generator.activity.md` restructured accordingly; wording stays provisional. Tests reconciled. This proves the convention live on the existing consumer before the error rendering builds on it.

**Built.** The `to_otis_success` section lost its `{{faulty_statement}}` slot and its "already on screen / never repeat / speak after it" paragraph; its declared keys drop to `correct_statement`, `altered_fact` (the briefing — the secret side). The renderer composes the to_otis rendering as `[briefing, sources, wrap_shown_in_chat(record.faulty_statement)]`, block last so it sits right before Otis's reply. The wrapped statement is the same field `to_user` projects, so the on-screen copy and Otis's copy are identical by construction. This also closes the fifth leaf of the source-agnostic guarantee (the ruse's to_otis rendering now runs its faulty_statement through `wrap_shown_in_chat`, which escapes any embedded marker) — and `build_conversation` deliberately does **not** re-escape a renderer's output, so the real markers survive. One leaf remains: a plain tool's live result text in `drive_tool_loop` (a small injection follow-up).

### Step 4 — main-turn resolve

`Otis_reply_outcome` is replaced outright: the `reply_ready | request_failed` pair becomes `reply_ready` plus the nine failure states. `request_failed` is **deleted**, not kept as a transitional arm — every producer moves to a specific state in this step.

The failure arms and their payloads (field names fixed here, so implementation has nothing to name):

- `reply_truncated` — `{ reply_text, entries, output_tokens? }`. The partial text is real and kept; `output_tokens` is read from `message.usage` inside the loop. No configured `max_tokens` on the payload — a truncation means the output already hit the cap, so the usage count carries the whole signal, and leaving it off keeps `drive_tool_loop` clear of the request object.
- `reply_empty` — `{ entries, content_block_types }`, where `content_block_types` is `message.content.map(block => block.type)` — what the reply held when it held no text.
- `refused` — `{ entries, category?, explanation? }`, the payload straight from `classify_model_response`.
- `context_exhausted` — `{ entries }`.
- `tool_rounds_exhausted` — `{ entries, round_limit }`, `round_limit` being the `max_tool_rounds` constant.
- the four tier-1 states (`request_unreachable`, `access_rejected`, `provider_transient`, `request_invalid`) — each `& Request_failure_payload`, from `classify_request_failure`.

Every failure state carries `entries` — the tool entries already dispatched (and already shown in chat) before the turn failed. To keep them on the tier-1 states, the SDK-throw catch moves **inside** `drive_tool_loop`, wrapping the `create_message` call, where `entries` is still in scope: on a throw the loop returns a tier-1 state built from `classify_request_failure(caught_error)` carrying the accumulated `entries`, instead of letting the error propagate up to `run_otis_tool_turn` (which never saw the entries). `run_otis_tool_turn` accordingly drops its own outer catch. This is the first production call site of `classify_request_failure`. Step 5's projection then replays those entries in call order ahead of the failure block — the order the screen showed them.

`drive_tool_loop`'s terminal branch switches on `classify_model_response(message)`: `pause` re-calls and `tool_use` dispatches (both unchanged loop control), `completed` extracts text and resolves `reply_ready` when it is non-empty or `reply_empty` when it is not, and `refused` / `truncated` / `context_exhausted` resolve their states (truncated keeping the extracted partial text). The `max_tool_rounds` fall-through becomes `tool_rounds_exhausted`.

`request_otis_reply` (the side-call single-shot) shares the type, so its own catch converts to `classify_request_failure` in this step as well — forced by the `request_failed` deletion. Its success path is untouched here; the refusal-to-`null` mapping stays Step 6's.

Both surviving consumers are compile-level only. A small `describe_reply_failure(outcome): string` helper — a diagnostic English summary, deliberately not an authored chat notice — feeds `execute_pending_turn`'s log line and meet-Otis's status line, the two places that read the old `.detail`. `execute_pending_turn` keeps returning its failure result (persisting resolved failures is Step 5); meet-Otis keeps its current presentation. Tests via the scripted runner style.

**Built.** `tsc` / suite / build green (328 tests). The four tier-1 arms are expressed as `Request_failure_outcome & { entries: Tool_call_entry[] }` — the distributive intersection reuses `classify_request_failure`'s payload verbatim and type-checks, and the union-spread `{ ...classify_request_failure(caught_error), entries }` assigns cleanly to it, so the loop's catch and `request_otis_reply`'s catch both stay one-liners. `describe_reply_failure` is an exhaustive `switch` over all ten states (the four tier-1 share one arm), so a future state addition fails the build until handled. One deliberate boundary: `classify_model_response`'s throw on an unrecognized `stop_reason` is left **outside** the in-loop `try` — a classify failure is not a request failure, and folding it into `classify_request_failure` would mislabel it `request_unreachable` ("you may be offline"). An unknown `stop_reason` therefore propagates to the page-level catch (both `execute_pending_turn` call sites and meet-Otis wrap the call), a fail-loud posture that replaces today's silent "treat any non-`tool_use` stop as `reply_ready`." `describe_request_failure` stays exported — `call_model.ts` still consumes it — though `anthropic_client_seam.ts` no longer calls it internally. New scripted coverage: `reply_truncated` (partial text + `output_tokens` from `usage`), `refused` (carrying `category`/`explanation`), and a mid-loop request throw resolving to a tier-1 state that still carries the entries dispatched before it.

### Step 5 — failure turns become real turns

Steps 5 and 6 are merged: persisting a failure and rendering it are one feature, and splitting them manufactured two false seams (a notice source needed before its own step, and a persist-without-render gap where a reloaded failure turn drew blank). This one step makes a resolved failure an honest, persisted, three-voice turn — stored, replayed to Otis, and shown to the person — end to end.

**The stored arm.** `Stored_turn` gains `resolved_status?: Stored_reply_status` (`topic_store.ts`) — the discriminant plus its payload, never rendered text (the renderer derives the words). `Stored_reply_status` mirrors the nine `Otis_reply_outcome` failures **minus `entries`** (those persist in the existing `tool_entries`) and **minus the truncated `reply_text`** (the partial reply rides the existing `otis_reply`, since it is Otis's real words and shows first). The four tier-1 states share one arm with a union `status`, carrying `{http_status?, error_type?, message, request_id?}` as loose storage strings. Old turns read tolerantly: a missing arm is a normal turn, no version bump.

**Persisting as complete.** A failure resolves straight to a `complete` turn — never `ready_to_reveal`, so it skips the deferred reveal (a machinery notice is not a reply to unveil) and never re-runs on reload. `execute_pending_turn` maps its failed `Otis_reply_outcome` to the stored form (`to_stored_reply_status`) and stores it via `store_resolved_failure` (sets `otis_reply` to the truncated partial or `null`, the entries, the arm, and status `complete`). Its return type widens from `{success, error_detail?}` to `Turn_execution_result = { kind: "reply_ready" } | { kind: "resolved_failure" } | { kind: "could_not_start"; detail }` — success runs the reveal, a resolved failure re-renders the conversation and goes idle, and only a genuine can't-start (no user) still shows the transient failed-waiting-area. Both call sites adjust: `prompt_box` gains an `on_reply_resolved` callback; `conversation_page` wires it (and its resume path) to `reload_to_latest` + idle.

**The authored notices.** `otis/system_notices.md` — one `##` section per failure state (the chat sentences, drafts verbatim) plus a `to_otis_framing` line — loaded through `src/otis/system_notices.ts` (reusing `parse_activity_sections`, a throw-on-missing accessor, `fill_template`; `provider_transient`'s `{{http_status}}` is the only slot, guarded by the placeholder-existence test). It exposes `chat_notice_for(status)` (the filled person-visible sentence) and `build_failure_block_to_otis(status)` (the shared framing line, then `wrap_shown_in_chat(chat_notice_for(status))`, then the labeled background lines assembled in TS from the payload).

**The two projections, one source.** The person sees the notice via `compose_turn_html`, which appends a `.system-notice` block (a muted, theme-token card — machinery, not exhibit; `reply_truncated` shows its partial reply first, notice after). Otis replays the failed turn via `build_conversation`: the prompt (kept), the tool entries in call order, then — **in place of `otis_reply`** — `build_failure_block_to_otis` as a **role `assistant`** message. Occupying the reply slot keeps the user/assistant alternation valid; "spoken by the machinery, never as Otis's words" governs the person-facing render, not the API role, and the framing line plus `<shown_in_chat>` disambiguate it for Otis. For `reply_truncated` the escaped partial reply precedes that block. Because both projections read `chat_notice_for`, the `<shown_in_chat>`-wrapped copy Otis sees is identical to the on-screen sentence by construction. `build_conversation` stops skipping a turn with no `otis_reply` when it carries a `resolved_status`.

**Escaping.** `build_failure_block_to_otis` owns its escaping (like the entry renderer): the framing and notice are app-authored, `wrap_shown_in_chat` escapes its own content, and the only untrusted values — the API `message` and refusal `explanation` in the background — run through `escape_shown_in_chat_markers`. This is the failure block's leaf of the source-agnostic guarantee.

**Cleanup.** `otis_no_text_reply_notice` is deleted — the topic path drops its dead `|| notice` (a `reply_ready` reply is always non-empty now), and meet-Otis's unreachable empty-reply fallback (`meet_otis_continue_line`, the notice) collapses to `reply_to_store = outcome.reply_text`, behaviour-preserving since Step 4 already routed an empty reply to `reply_empty`.

Tests: the placeholder-existence guard; `chat_notice_for` per state (and the `http_status` fill); `build_failure_block_to_otis` structure and the wrap-equals-notice by-construction identity; `build_conversation` projecting a failure turn (and a tolerant read of an arm-less turn); the `to_stored_reply_status` mapping.

**Built.** `tsc` / suite / build green (340 tests). `Stored_reply_status`'s four tier-1 states are one arm with a **union `status`** (`{ status: "request_unreachable" | … } & Stored_request_failure_fields`), not four arms — this is what lets `to_stored_reply_status`'s combined tier-1 `case` return `{ status: outcome.status, … }` (a union-literal status) and still type-check, avoiding four near-identical blocks. The failure block sits in a **role `assistant`** message: it occupies the reply slot so the user/assistant alternation always holds (the alternative, a role `user` block, would put two user turns back-to-back after a tool result or a plain prompt), and the "never Otis's words" principle governs the person-facing `.system-notice` render, not the API role. `build_failure_block_to_otis` owns its escaping — only the API `message` and refusal `explanation` are untrusted — registered as the failure-block leaf of the source-agnostic guarantee. A failure persists straight to `complete`, so it skips the deferred reveal: the thinking visual plays during execution, then the notice appears (no reveal button). `execute_pending_turn`'s new `Turn_execution_result` routes `resolved_failure` to a plain re-render + idle at both call sites (`prompt_box`'s `on_reply_resolved`, `conversation_page`'s resume path); only `could_not_start` (no user) still shows the transient failed-waiting-area, and a thrown exception still hits the page-level catch. `otis_no_text_reply_notice` is gone; meet-Otis's empty-reply fallback collapsed to `outcome.reply_text` (behaviour-preserving — Step 4 already routed an empty reply to `reply_empty`, so the fallback was unreachable). The UI wiring (both callbacks, `compose_turn_html`, the `.system-notice` card) is covered by types + build; live verification stays opportunistic (e.g. go offline to force `request_unreachable`).

### Step 6 — the side-calls

`request_otis_reply` classifies; `request_side_call` maps `refused` → `null`; one log line with the category. Callers untouched; their existing fallbacks are the assemble layer here. Tests: a refusal-shaped message through the side-call path yields `null` and the fallback.

**Built.** `tsc` / suite / build green (344 tests). The classify-and-peel lives in a small exported pure helper, `interpret_single_shot_reply(message)` — a refusal becomes the `refused` outcome, every other 200 keeps today's `reply_ready` + `extract_all_text` (side-calls don't loop, and a truncated side-call reply is still usable) — extracted so the refusal path is testable without mocking the network, mirroring `classify_model_response`'s purity. `request_side_call` needed no logic change beyond diagnostics: its existing "non-`reply_ready` → `null`" ternary already routes the `refused` outcome to the fallback; it now names the refusal and its category in its single log line, and takes the sender by injection (default `request_otis_reply`) for the path test. One knock-on: `interpret_single_shot_reply` runs inside `request_otis_reply`'s `try`, so an unrecognized `stop_reason` (which `classify_model_response` throws on) is caught and classified as `request_unreachable` → `null` → the caller's fallback — the side-call fails *safe to the fallback*, the mirror of the main turn's fail-loud posture, which is right because side-calls always have a fallback and the main turn shows a notice.

### Step 7 — test reconciliation and fold-back

Restore green across `tsc` / suite / build; re-assert the intended behavior end-to-end; fold as-built decisions into this document (mirroring the ruse plan's discipline); update `roadmap_and_milestones.md` and `Status.md` per the HandOver protocol.

**Built.** All seven steps land green together — `tsc` / suite / build clean at 344 tests — and each step's as-built record lives in its own **Built.** note above, so no separate fold-back pass was needed. `roadmap_and_milestones.md` and `Status.md` are updated: M7 stays in *Forward* (mirroring M6 — built and green, but its authored wording, `otis/system_notices.md`'s notices + framing, is provisional and the user's), and the `[OPEN]` "one English-only edge string" is closed, since Step 5 removed `meet_otis_continue_line` outright (it was unreachable once an empty reply became `reply_empty`) and dissolved `otis_no_text_reply_notice`. End-to-end re-assertion is the user's live testing, underway and looking good so far; the rarer failure states stay opportunistic to verify (offline forces `request_unreachable`).

## Verification

The scripted tests carry the assertions — most failure states cannot be forced live on demand. Live verification is opportunistic: the user exercises the app; a genuinely occurring refusal or transient failure showing the notice + background correctly is the confirmation. The one state easily forced live is `request_unreachable` (go offline).

## Parked and out of scope

- The soundscape conformance check — pending the user's retest of the recorded incident (`misc/Issues.md` § Soundscape mediation); do not build detection heuristics for in-text declines.
- Retry affordance and any re-send UI — deliberately zero for early testing.
- A dedicated error realm — kept flat; revisit only if Otis-and-user turn out to need more than the background block.
- Meet-Otis failure presentation — inherits the types, keeps its behavior.
- The `side_call`-into-`call_model` fold — still its own dedicated later session.
- The interrupted-turn re-send `[OPEN]` — narrowed by Step 5 (resolved turns never re-run) but not solved; in-flight interruptions still re-run.
