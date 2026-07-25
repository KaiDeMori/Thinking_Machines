# Conversation history and caching — implementation plan

The de-facto roadmap for this overhaul. It supersedes the roadmap and the planning cascade for as long as the overhaul runs: the other planning documents describe the design being replaced and are not to be trusted or consulted until the final step re-writes them. `Status.md` points here and stays current.

This document is standalone. Everything needed to carry out the work — the target, the verified API surface, the state of the code, and the ordered steps — is here.

## The target

The conversation is persisted as the literal `MessageParam[]` sequence exchanged with the model, both sides, captured once at write time and never rebuilt. That sequence is the single source of truth for replay.

Each turn owns its own contribution: its opening user message, every tool round-trip, and its closing assistant message. The conversation additionally owns its topic opening, the stored first user message. Replaying a conversation concatenates the topic opening and each turn's contribution in order. Nothing stored is reconstructed, re-rendered, or re-escaped at replay time.

One element of a request is composed rather than replayed: the standing note — a single assistant message carrying the current person information and notebook page titles, rendered from their stores when the request is composed and never persisted. Two sources of truth, each single: the transcript for what was exchanged, the stores for what Otis currently holds. A request is the replayed transcript with the standing note rendered into its slot.

Every request carries cache markers. Because the endpoint reports *why* a cache prefix failed to match, a `messages_changed` miss is a direct, server-side signal that the replayed transcript diverged from what was actually sent — the mechanism that proves the capture is faithful.

Context-window exhaustion is handled by server-side compaction, whose `compaction` block is part of the assistant message and is therefore captured and round-tripped by the same mechanism as everything else.

### Terminology

- **Message** — one entry in the API's `messages` array.
- **Transcript** — a turn's persisted `MessageParam[]` contribution. Named to stay distinct from the diagnostics logging system.
- **Block** — one content-block unit within a message: `text`, `thinking`, `redacted_thinking`, `tool_use`, `tool_result`, `compaction`.
- **Standing note** — the single assistant message carrying `<my_notes_on_this_person>` and `<my_notebook_pages>`, rendered from the person-information and notebook stores when the request is composed, never stored, swapped whole when a source changes.
- **Topic opening** — the conversation's stored first user message, rendered once from the topic selection when the topic is created, static thereafter.

## Verified API surface

Every fact here was read from `node_modules/@anthropic-ai/sdk` at version 0.115.0. Nothing in this section is recalled or inferred from prose documentation. When re-checking, read the SDK type definitions directly — a local file read carries no summarisation risk and reflects the exact version this project runs.

### Caching

- `MessageCreateParamsBase.cache_control?: CacheControlEphemeral | null`, documented as "Top-level cache control automatically applies a cache_control marker to the last cacheable block in the request." One top-level field replaces all per-block marker placement.
- `CacheControlEphemeral` is `{ type: 'ephemeral'; ttl?: '5m' | '1h' }`, defaulting to `5m`.
- `Usage` carries `cache_read_input_tokens: number | null` and `cache_creation_input_tokens: number | null`.

### Cache diagnostics

- Request field `diagnostics?: { previous_message_id?: string | null }` — the `id` (`msg_...`) of this client's previous response. Passing `null` opts in without a prior message to compare.
- Response field `diagnostics: { cache_miss_reason: ... | null }`. The reason is one of `model_changed`, `system_changed`, `tools_changed`, `messages_changed`, `previous_message_not_found`, `unavailable`, or `null` while the server's background comparison is still pending. The first four also carry `cache_missed_input_tokens`.
- Available on the `beta.messages` endpoint only; there is no equivalent on the stable endpoint.

### Compaction

- Request field `context_management?: { edits?: Array<... | Compact_20260112_edit> }`, on the `beta.messages` endpoint only.
- The compaction edit is `{ type: 'compact_20260112'; instructions?: string | null; pause_after_compaction?: boolean; trigger?: { type: 'input_tokens'; value: number } | null }`. The trigger defaults to 150,000 input tokens.
- The response block is `{ type: 'compaction'; content: string | null; encrypted_content: string | null }`. Its param form adds an optional `cache_control`. `content: null` marks a compaction that failed to produce a valid summary; the server treats such a block as a no-op, and clients may round-trip it. Empty-string content is not allowed.
- Model capability is `ModelInfo.context_management.compact_20260112.supported`, present on the stable `/v1/models` response the connection test already fetches.

### Type surface

- The tool union on the compaction-capable endpoint is a structural superset of the stable one for every tool shape this app uses, including `web_search_20260318`, `web_fetch_20260318` and `code_execution_20260521`. TypeScript is structural, so existing tool definitions, message params and content blocks remain valid values; what changes is the declared type at each seam boundary.
- `model_context_window_exceeded` is a declared stop reason on that endpoint, so the `context_exhausted` arm stops being a widened string check and becomes a real discriminant.
- A `mid_conv_system` content block exists: `{ type: 'mid_conv_system'; content: Array<Text_block_param | ...>; cache_control? }`. Relevant to Step 9.

### Message sequencing

The `messages` parameter is documented on the stable endpoint as: "Our models are trained to operate on alternating `user` and `assistant` conversational turns […] Consecutive `user` or `assistant` turns in your request will be combined into a single turn."

Two consequences the design depends on. Consecutive same-role messages are accepted, so the capture never has to repair alternation — which is what makes a `pause_turn` resumption storable as-is, since resuming appends assistant content and re-calls with no user message in between, putting two assistant turns back to back. And because consecutive turns are *merged*, a block appended as its own trailing message changes the merged content of the turn it joins, so the tail cannot carry per-request material that is not stored — the merge moves the divergence earlier than the block itself. A fixed interior slot bounded on both sides by stored user messages has no merge to disturb, which is what makes the standing note sound. Step 9 turns on this distinction.

Two further rules are documented endpoint behaviour rather than type-level facts: the first message must be `user`-role, and a request may not end on an assistant message — the retired prefill shape. Together they mean assistant-role material that must precede the first prompt has to sit between two user messages, which is the position the topic opening provides.

## Where the code stands

### Persistence

A turn is `Stored_turn { turn_id, intent_id, user_prompt, otis_reply: string | null, turn_status, created_at, tool_entries?, resolved_status? }`, held inside the topic record in the `topics` object store (`src/storage/topic_store.ts`, IndexedDB version 2). Nothing wire-shaped is stored.

### Replay

`build_conversation` in `src/otis/topic_turn.ts` reconstructs an approximation of the wire messages on every request: the user prompt escaped at replay time; one synthetic assistant/user pair per stored tool entry, with a fabricated id `${turn_id}_entry_${index}`, the input re-escaped through a JSON round-trip, and the `tool_result` text re-rendered at replay time by `render_entry_to_otis`; and an assistant message of flat reply text, or — on a resolved failure — a block assembled at replay time by `build_failure_block_to_otis`.

### What the reconstruction loses

Provably not what was sent: `thinking` and `redacted_thinking` blocks with their signatures; real `tool_use` ids; round grouping, since a round's parallel tool calls become several sequential message pairs; `server_tool_use`, `web_search_tool_result`, `web_fetch_tool_result` and code-execution blocks; citations; multi-`text`-block structure; `pause_turn` rounds.

Largest of all: **every plain-text tool result**. `drive_tool_loop` persists an entry only when a dispatch returns `{ entry }`. The notebook tools, the person-information tools, `read_realm` and `end_meeting` all return `{ text, is_error }`, so those calls and their results are absent from replay entirely.

### The second conversation

meet-Otis persists to the `conversations` store in a different and lossier shape — `Stored_conversation_turn` is two strings with no tool record at all — mapped to messages by `conversation_turns_to_messages`. This is the one conversation whose purpose is for Otis to form a first impression and write it down, and its tool calls are exactly what replay drops.

### Caching and compaction

Neither exists. `assemble_otis_prompt` emits no `cache_control`, and calls go through the stable `messages.create` with no `context_management`.

## The steps

Each step ends green — `npm test` and `tsc` both pass — and states how it is verified. Steps 1 through 4 are additive: the old path keeps working while the new data is written and read by nobody. Step 5 is the flip.

Where a checked step's as-built code diverges from its text here, `planning/Conversation_History_course_correction.md` records the delta and the code changes that restore the match; that document retires when they land.

- [x] Step 1 — One model-call seam on the compaction-capable endpoint
- [x] Step 2 — The tool loop returns its own transcript
- [x] Step 3 — The request composes what gets stored
- [x] Step 4 — The turn stores its transcript
- [x] Step 5 — Replay concatenates, and failure turns take their final shape
- [x] Step 6 — The tool-result side table
- [x] Step 7 — The UI renders from the transcript
- [x] Step 8 — The cache markers
- [ ] Step 9 — A stable cached prefix
- [ ] Step 10 — Cache diagnostics as the fidelity check
- [ ] Step 11 — Compaction
- [ ] Step 12 — meet-Otis on the same representation
- [ ] Step 13 — Retire the dead machinery and re-document

### Step 1 — One model-call seam on the compaction-capable endpoint

`context_management`, the cache diagnostics, and the `model_context_window_exceeded` stop reason all live on the `beta.messages` endpoint. Steps 10 and 11 depend on them, so the endpoint moves first and every later step is written against the final types exactly once.

A new `src/anthropic/anthropic_types.ts` declares the project's aliases — `Message_param`, `Message`, `Tool_union`, `Tool_use_block`, `Message_create_params`, `Content_block_param`, `Cache_control`, `Stop_reason`. Every other module imports from there and never from the SDK directly. The endpoint name and the `compact-2026-01-12` beta header are named in that one file, so the eventual promotion out of beta is a one-file change.

`create_anthropic_client` is unchanged; call sites move to the beta namespace. `classify_model_response`'s widened string check for `model_context_window_exceeded` becomes a real discriminant. No `context_management` config is sent yet.

Touches `anthropic_client_seam.ts`, `model_response_outcome.ts`, `anthropic_models.ts`, `call_model.ts`, `side_call.ts`, `otis_prompt_assembler.ts`, `tool_composition.ts`, `run_otis_turn.ts`, `topic_turn.ts` and the tool bundles — wide in file count, shallow in each, since the change is the declared type rather than the value.

Verified by: tests and typecheck green, plus one live topic turn behaving identically to before.

### Step 2 — The tool loop returns its own transcript

`drive_tool_loop` already builds the exact wire sequence in a local `messages` array and then discards it, and it never appends the final assistant message at all.

`Otis_reply_outcome` gains `messages: Message_param[]` on every arm, carrying the turn's own contribution — everything appended beyond the replayed prefix. The loop appends `{ role: "assistant", content: message.content }` before returning on the `completed`, `refused`, `truncated` and `context_exhausted` arms. The request-failure arms return an empty array. The `pause_turn` rounds are already appended and stay.

`tool_rounds_exhausted` appends the final round's assistant content plus one synthetic error `tool_result` for each unpaired `tool_use`. That synthetic block exists for exactly one reason: the API rejects a `tool_use` with no matching `tool_result`. It is the only synthetic content anywhere in the new design.

Nothing reads the new field yet.

### Step 3 — The request composes what gets stored

Three changes to the outgoing messages, all of which must land before Step 4 starts capturing, so that no stored transcript ever holds a shape a later step abandons.

**Escaping moves to the request.** Stored bytes must be sent bytes, so `escape_shown_in_chat_markers` moves out of `build_conversation` and is applied once to the user prompt when the request is composed. The move is safe to make while the old replay path is still live, because the escape is idempotent: its output contains neither the bare marker nor the code-quoted form it matches on, so a second pass is a no-op. `escape_call_input` disappears rather than moving — a captured `tool_use` block is the model's own bytes and is never re-escaped.

**The user message is the prompt alone.** No context rides with the person's words: the person information and the notebook page titles become the standing note, rendered by the request composer as its own assistant message and never stored, and the language hint lives in the system prompt under `<language_hint>`. The user message is the person's escaped prompt, a single untagged block. Step 9 sets out the reasoning; the change belongs here because it fixes what a turn stores.

**The topic opening becomes the first message.** Rendered once from the topic selection when the topic is created, stored with the conversation, static thereafter. It exists for two reasons: it gives the topic a home in the transcript, and it satisfies the placement rules in Message sequencing — the standing note is assistant-voiced and needs a stored user message ahead of it. Its wording is authored, not derived.

`otis/notebook_stance.md` describes the person-information heading as always present in the system prompt. That authored prose must be re-written in this step to describe the standing note: one view, always current, in Otis's own voice.

### Step 4 — The turn stores its transcript

`Stored_turn` gains `messages: Message_param[]`, written by `store_reply_awaiting_reveal` and `store_resolved_failure`.

`run_otis_turn` takes the replayed prefix and the new user message as separate arguments, composing the request as the prefix with the standing note rendered into its slot, followed by the new user message. The turn's stored transcript is then `[new_user_message, ...outcome.messages]` — unambiguous, with no index arithmetic to get wrong, and the standing note never appears in it.

The turn also stores the response `message.id`, which Step 10 needs.

IndexedDB goes from version 2 to version 3, and `onupgradeneeded` drops and recreates `topics`. Pre-release storage is reset freely and there is no migration to preserve.

The new field is written and read by nobody.

### Step 5 — Replay concatenates, and failure turns take their final shape

The flip. `build_conversation` is deleted and replay becomes a concatenation of each prior turn's stored transcript.

Failure turns take the shape the target implies, with no decision left in them:

- A response came back — `reply_truncated`, `reply_empty`, `refused`, `context_exhausted`. The turn stores `message.content` verbatim as its closing entry. Nothing synthetic, no framing. Otis sees exactly what Otis said, including a refusal or a reply that carried only thinking.
- `tool_rounds_exhausted`. Everything genuinely exchanged, plus the single synthetic closing `tool_result` from Step 2.
- No response came back — `request_unreachable`, `access_rejected`, `provider_transient`, `request_invalid`. The turn contributes an empty transcript. Nothing was exchanged, so nothing is stored, and the concatenation skips it for free.

`build_failure_block_to_otis` and the `to_otis_framing` section of `otis/system_notices.md` are deleted. They existed only because a reconstructed conversation had to keep user/assistant alternation valid by filling an empty reply slot; verbatim capture has no slot to fill. `chat_notice_for` and `resolved_status` both stay — they are the person-facing notice and the retry driver, not part of the transcript.

Verified by: a live multi-turn topic including tool calls, a refusal, and an offline failure, replaying without a 400.

### Step 6 — The tool-result side table

Structured tool-result data that never crossed the wire moves out of the transcript and is joined back in at render time.

A new `tool_results` object store, keyed `[turn_id, tool_use_id]`, holds the structured record — today only `ruse_generator`'s `faulty_statement`, `altered_fact` and `sources` — alongside the tool name and resolved status. The key is now meaningful, because `tool_use_id` is the model's real id; the synthetic `${turn_id}_entry_${index}` ids are gone.

`Stored_tool_entry` and `tool_entries` retire. So does `render_entry_to_otis`: the `tool_result` text was captured verbatim at write time and is never re-rendered, which also removes the "no renderer registered" throw that `tool_entry_registry.ts` currently flags as a hazard for stored data outliving the code. `Tool_entry_renderer.to_user` survives, re-pointed at the side table.

Verified by: a live three-turn `ruse_generator` topic, replaying and revealing correctly.

### Step 7 — The UI renders from the transcript

`compose_turn_html` reads `otis_reply`, `tool_entries` and `resolved_status` today. It becomes: reply text from the `text` blocks of the turn's closing assistant message joined together, skipping `thinking`, `redacted_thinking`, `tool_use` and the server-tool blocks; tool statements from the side table in the order their `tool_use` blocks appear in the transcript; and the system notice still from `resolved_status`.

No denormalised display field is introduced. Deriving is cheap, and a stored second copy would be a second source of truth — precisely what this overhaul removes.

`Stored_turn.otis_reply` retires, and `prepare_reveal_from_storage`'s `!ready_turn?.otis_reply` guard becomes a check on the transcript. `src/dev/conversation_dump_console_helper.ts` follows.

### Step 8 — The cache markers

`assemble_otis_prompt` sets two markers, both `{ type: "ephemeral", ttl: "1h" }`. A per-block `cache_control` on the last `system` block — the stable-prefix marker, a recovery point that survives a standing-note swap, shared by every conversation whose tools and system prose are byte-identical. And the top-level `cache_control` field — the travelling marker, which the API places on the last cacheable block of the request, so the next request reads the whole conversation from cache.

Caching has a model-dependent minimum prefix length; tools plus system must exceed it for the stable-prefix marker to take effect, and Step 10's diagnostics confirm that it does.

The hour is chosen to survive the model's multi-minute generation plus the gap before the next human reply; the 5-minute default does not.

The breakpoint applies to the main turn and to meet-Otis. The side-calls are single-shot and share no prefix, so they carry none.

### Step 9 — A stable cached prefix

A cache marker is worthless as a fidelity signal if the prefix moves for unrelated reasons. Three movers exist, and each is handled differently.

**The system prompt** carries no person or notebook state — that is the standing note's job — so it is byte-stable for the life of a conversation. Together with the tool set it forms the static prefix behind the stable-prefix marker.

**The standing note** is the one deliberately moving part. Its slot is fixed — after the topic opening, or after the newest compaction block once one exists (Step 11). It is rendered once per turn and frozen while the tool loop runs: loop rounds stay cache-dense, several writes in one turn coalesce into a single swap, and Otis already sees the new content in its own `tool_use` blocks. A swap reprocesses everything after the stable-prefix marker exactly once — the bounded price of a single, always-current view.

Swaps are rare by construction. The note carries the notebook's page *titles*, not its contents, so writing into an existing page leaves it byte-identical; only page creation, renaming and deletion — and person-information edits — swap it. Observed change is also heavily clustered: most conversations are topic-focused with rare, small updates, and the dense-update conversations are the few deeply personal ones, exactly where the token cost is best spent.

The alternatives fail on their own terms. A snapshot stored into every turn duplicates the state across the transcript and demands a last-copy-wins reading from the model. A stored single message would either go stale or mutate the transcript, and verbatim capture permits neither. The tail cannot carry it — Message sequencing explains the merge. And `mid_conv_system` (Type surface) is the wrong author: the note must read as Otis's own writing, and a system-voiced block is precisely not that.

When the rendered note differs from the previous request's, the composer records `standing_note_changed` on the turn, so Step 10 classifies the expected miss at its source.

**The tool set** varies by intent and can change mid-topic. Tools sit between `system` and `messages`, so an intent change is a total miss. This one is accepted rather than fixed: it is rare, user-initiated, and — thanks to Step 10 — reports itself as `tools_changed` rather than masquerading as drift.

Verified by: a topic conversation in which Otis writes into an existing notebook page, showing a full cache hit on the following turn; and one in which Otis updates the person information, showing a partial miss that recovers at the stable-prefix marker and carries the composer's `standing_note_changed` classification rather than raising the drift alarm.

### Step 10 — Cache diagnostics as the fidelity check

The verification is not an inference from a token count. The endpoint reports the cause directly.

The request carries `diagnostics: { previous_message_id }` — the stored `message.id` of this conversation's previous response, or `null` on the first turn. The response carries `diagnostics.cache_miss_reason`.

`messages_changed` is the alarm — unless the composer recorded `standing_note_changed` for this request, in which case the miss names its own cause the way `tools_changed` does. An unflagged `messages_changed` means the replayed transcript diverged from what was sent. `system_changed` and `tools_changed` are benign and name their own cause. `previous_message_not_found` and `unavailable` are infrastructural. A `null` reason means the server's background comparison had not finished when the response was serialised, and is not a failure.

`model_changed` cannot occur in a released build: `otis_model` is a hand-edited constant compiled into the bundle, so changing it requires a rebuild. Seeing it at all means a developer swapped the constant and reloaded mid-conversation, which makes it a useful development-time signal and nothing more.

The reason, together with `usage.cache_read_input_tokens` and `cache_creation_input_tokens`, is logged through `file_log` and surfaced in the dev console helper.

This step is what closes the loop on the whole overhaul: it is the mechanism that proves Steps 2 through 7 actually captured the bytes, rather than merely appearing to.

### Step 11 — Compaction

The main turn sends `context_management: { edits: [{ type: "compact_20260112" }] }`, with `trigger`, `pause_after_compaction` and `instructions` all omitted so the documented server defaults apply — 150,000 input tokens, no pause, no extra instructions.

It is sent unconditionally, with no runtime capability gate. The remembered model catalog is populated only by the manual test-connection button on the technical config page, so on an ordinary boot it is empty — a runtime gate reading it would silently disable compaction on nearly every real run. A runtime gate would also contradict the project's standing stance on models: two hand-edited constants, no environment detection, no automatic switching.

The capability is asserted where the model constants are already validated. `verify_api_key_connection` fetches the catalog, checks that `otis_model` and `auxiliary_model` exist on the account, and fails with `models_missing`; it gains one more check — that the configured `otis_model` reports `context_management.compact_20260112.supported` — with its own outcome beside `models_missing`. That runs at the moment a human is configuring, which is the moment a model constant changes.

The returned `compaction` block arrives as part of an assistant message, so Step 4's capture stores it verbatim with `content` and `encrypted_content` round-tripped unchanged. A block with `content: null` records a failed compaction, is a no-op server-side, and round-trips as-is.

Replay does not change. The full transcript, compaction block included, is sent on every subsequent request, and the server drops the superseded content itself.

The standing note follows the compaction boundary. Its slot is logical, not positional: after the newest compaction block, else after the topic opening. A note left at the opening would sit in the superseded span and be dropped by the server with it. The move costs one prefix break per compaction, on the same terms as a swap.

### Step 12 — meet-Otis on the same representation

meet-Otis runs through the same `run_otis_turn` seam, so it converges on the same shape: `Stored_conversation_turn` gains `messages`, `conversation_turns_to_messages` is deleted, and replay concatenates. `wraps` and `wrapped` stay — they are flow control, not transcript.

This is the step that fixes the loss described above, where the notebook and person-information writes Otis makes while forming its first impression are invisible when that same conversation is replayed to it.

meet-Otis also gets its opening. There is no topic selection, so its first user message is a rendered meeting opening — the same structural role as the topic opening, authored separately. The standing note applies from the first request onward, rendering the empty state.

### Step 13 — Retire the dead machinery and re-document

Deletions: `build_conversation`, `escape_call_input`, `build_failure_block_to_otis`, the `to_otis_framing` notice section, `render_entry_to_otis`, `Stored_tool_entry`, `tool_entries`, `otis_reply`, `conversation_turns_to_messages`.

The planning cascade is then re-written against the built result — `planning/platform/data_and_storage.md`, `planning/platform/model_providers.md`, `planning/otis/prompt_composition.md`, `planning/otis/notebook.md`, `planning/otis/resolve_and_assemble.md`, and `planning/INDEX.md`, which also takes up `planning/message_decisions_overview.md`. `planning/Conversation_History_refactor_plan.md` is retired, having been consumed by this document. `Status.md` returns to a normal milestone baton pointing at the roadmap.

## Test surface

Rewritten by this overhaul: `tests/otis/topic_turn.test.ts` (the `build_conversation` reconstruction is deleted outright), `tests/anthropic/tool_loop.test.ts`, `tests/storage/topic_store.test.ts`, `tests/storage/conversation_store.test.ts`, `tests/otis/system_notices.test.ts`.

Adjusted: `tests/otis/run_otis_turn.test.ts`, `tests/otis/otis_prompt_assembler.test.ts`, `tests/otis/tool_composition.test.ts`, `tests/anthropic/model_response_outcome.test.ts`, `tests/otis/ruse_generator_tool.test.ts`, `tests/diagnostics/file_log.test.ts`.

New coverage: transcript concatenation across turns; the empty contribution of a no-response failure; the synthetic closing `tool_result` on `tool_rounds_exhausted`; the side-table join at render; the escape applied exactly once at request time; the standing note rendered into its slot — byte-identical across a page-content write, swapped by a person-information edit; the `standing_note_changed` classification reaching the diagnostics log.

## Out of scope

Cost accounting. Step 10 reads `usage.cache_read_input_tokens` and `cache_creation_input_tokens`, but only as a fidelity signal — they are not a meter and nothing derives spend from them.

Backup and restore, which mirrors the schema and is deliberately built after it stops moving.
