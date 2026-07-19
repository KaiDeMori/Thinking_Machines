# Resolve layer

The resolve layer turns every deterministic signal into typed state, losing no distinction the assemble layer might act on. The assemble layer — the per-tool renderer and its flat `{{templates}}` — turns that state into what Otis hears. This is the resolve layer for the ruse generator.

## Outcome

One discriminated union of six mutually-exclusive states:

```ts
type Ruse_generator_outcome =
  | { status: "ok"; record: Ruse_record }
  | { status: "input_statement_empty" }
  | { status: "input_statement_faulty"; reason: string }
  | { status: "audit_delta_failed"; reason: string }
  | { status: "retries_exhausted" }
  | { status: "refused" };
```

The flow is a short-circuit gate chain: it returns at the first failing gate, so exactly one state is produced. The union makes "more than one at once" unrepresentable.

## States

| status | produced at | payload |
|---|---|---|
| `ok` | every step passed | the ruse record |
| `input_statement_empty` | dispatch guard, before the flow | none |
| `input_statement_faulty` | `audit_input` rejects the truth check | the reason |
| `audit_delta_failed` | `audit_delta` rejects the alteration | the reason |
| `retries_exhausted` | transient failures exhaust retries at any step | none |
| `refused` | a model call is declined | none |

Gate order: `input_statement_empty` → `input_statement_faulty` → (manipulate) → `audit_delta_failed`. `retries_exhausted` and `refused` can arise at any step that calls the model.

## Refusal — the shared primitive

`call_model` classifies `stop_reason: "refusal"` as its own outcome, distinct from a ready message and from a request failure. It is non-retryable, and detected identically for every tool — detection is universal, interpretation is per-tool (the assemble layer).

```ts
type Call_model_outcome =
  | { status: "message_ready"; message: Anthropic.Message }
  | { status: "refused" }
  | { status: "request_failed"; detail: string };
```

A step carries `refused` straight through — it is neither semantic nor transient, and is never retried:

```ts
type Step_outcome<T> =
  | { kind: "ok"; value: T }
  | { kind: "semantic_failure"; reason: string }
  | { kind: "transient_failure"; reason: string }
  | { kind: "refused" };
```

`run_step_with_retries` retries only `transient_failure`, so `refused` stops the loop by construction.

## Losslessness

Unfold every deterministic distinction the assemble layer might act on — no more, no less. `retries_exhausted` and `refused` carry no payload: the transient detail and the refusal category are recorded in the log at detection, not on the state, because neither changes what Otis is told. The assemble layer runs the decision tree and hands Otis a directive, never raw mechanism.

## Store

The renderer must produce identical text live and on replay, so it branches on the resolved `status`. That discriminant is therefore persisted: `Stored_tool_entry_result` widens from `ok | error` to carry the six-way outcome.
