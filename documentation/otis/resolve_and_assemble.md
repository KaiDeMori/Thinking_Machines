# Resolve and assemble

A model call or a tool that can fail splits into two layers: resolve turns the deterministic signals into one typed state, and assemble turns that state into what one receiver hears. The pattern is applied in the shared resolve layer for model calls, in the chat notice of a failed turn, in the ruse_generator's tool entry, and in the side-calls.

## Resolve

Source folders: `src/anthropic/`, `src/otis/`.

The outcomes of one step are one discriminated union with a single discriminant, `status`, so a step produces exactly one state and a switch over the states is exhaustive. A state carries a payload where assemble uses it: a refusal carries the provider's category and explanation, a request failure its HTTP status, message and request id, a truncated reply its output token count.

The shared resolve layer for model calls has two tiers. `classify_model_response` classifies a reply that came back by its stop reason: completed, refused, truncated, context exhausted, tool use, or pause. `classify_request_failure` classifies a request that threw by its HTTP status: request unreachable, access rejected, provider transient, or request invalid. `call_model` builds `Call_model_outcome` on them, a ready message, a refusal, or a failed request, and the tool turn builds `Otis_reply_outcome`: `reply_ready`, or one of the failure states `reply_truncated`, `reply_empty`, `refused`, `context_exhausted`, `tool_rounds_exhausted`, and the four request failures.

A verdict the model returns as several booleans is resolved into one state. The ruse_generator's delta audit asks the model for three booleans and resolves them into the one state `audit_delta_failed`, with the model's notes as the reason.

## Assemble

Source folders: `src/anthropic/`, `src/otis/`.

Assemble takes the resolved state and produces what one receiver hears, per state and per receiver, so the receiver gets a conclusion and no mechanism to re-derive. The receiver varies with the situation:

- Otis. A tool that resolves to a persisted structured record attaches it to its result as an `entry`, a `Tool_entry_result`: on success the record, on failure the resolved `status` and a `detail`, the authored sentence Otis reads. The ruse_generator is this kind of tool, and its `detail` is the section of `otis/activities/ruse_generator.activity.md` written for the state. A plain tool returns text with the `is_error` flag and attaches no entry; the notebook and the person information tools are plain.
- The person. A failed turn stores nothing, so Otis gets no rendering of it. The person gets the chat notice, `chat_notice_for`: one authored sentence per failure state from `otis/system_notices.md`, and under it the state's payload as a fenced JSON block when the state carries one. `describe_reply_failure` gives the diagnostics log and the status line a terse technical summary of the same state.
- Nobody. A side-call through `request_side_call` returns the reply text, or nothing on a refusal or a failed request, and its caller substitutes its fallback.

Assembly is written per tool and per receiver. Two situations that read alike today keep their own assembly.

## Detect once, interpret per situation

A refusal is classified once, in `classify_model_response`, and reaches each caller as the state `refused`. Its meaning is assembled per situation: the ruse_generator's `refused` state and its authored sentence, the turn's `refused` chat notice, the side-call's nothing.

## Failure shape

A step attempt in the ruse_generator flow resolves to `ok`, `semantic_failure`, `transient_failure`, or `refused`. A transient failure, malformed output or a failed request, is retried up to a bounded number of attempts. A semantic failure and a refusal end the step at once, because repeating the same input changes neither a truth verdict nor a deterministic decline. The flow maps a semantic failure to the state of its step, `input_statement_faulty` or `audit_delta_failed`, a refusal to `refused`, and exhausted retries to `retries_exhausted`.

## Replay

A tool entry persists with its turn, carrying its resolved `status` and `detail`, and one renderer renders it live and on replay, so both renderings are identical and what the renderer branches on is in the stored entry.
