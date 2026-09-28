# The ruse_generator

A learning activity: Otis presents an almost-true statement, and the person hunts for the one planted flaw. The flaw is declared openly and the round starts in conversation — no UI control. Otis learns of the activity from its tool description alone; there is no standing prose layer for it.

## How a round runs

Otis holds the conversation, authors a `correct_statement` it believes entirely true, and calls `ruse_generator(correct_statement)` — one atomic tool call. The alteration is one *fact* — semantic, not textual; sentence restructuring is allowed. The person then hunts; Otis keeps the correct statement and the altered fact secret and confirms the find.

## The flow

The dispatch is a deterministic flow of `call_model` steps (`src/otis/ruse_generator_flow.ts`), each setting its own model and effort as typed literals. All steps run on the selected Otis model, read fresh per step (`documentation/platform/model_providers.md`, Models).

1. **audit_input** — online: is `correct_statement` entirely true? Otherwise the round fails. This step doubles as the source harvest (title + url, deduped), scanning its own `web_search` / `web_fetch` result blocks.
2. **manipulate** — offline: produce `faulty_statement` (exactly one fact altered) and `altered_fact`.
3. **audit_delta** — online: exactly the declared fact differs, the faulty version is false, and no secondary inconsistency slipped in.

Per-step retries are bounded and apply only to *transient* failures (malformed output, request errors). A semantic verdict — the statement is untrue, or the delta audit rejects the alteration — fails immediately and is never retried, since re-asking the same input cannot flip a truth verdict.

## Ruse_record

```json
{
  "faulty_statement": "…",
  "altered_fact": "…",
  "sources": [{ "title": "…", "url": "…" }]
}
```

`correct_statement` is the tool input and persists with the tool entry. `url` must be non-empty; `sources: []` is legal.

## Resolved states

The flow resolves into one discriminated union of mutually-exclusive states — the single, lossless outcome of the resolve layer (see `documentation/otis/resolve_and_assemble.md`). A short-circuit gate chain returns at the first failing gate, so exactly one state is produced.

| status | produced at | payload |
|---|---|---|
| `ok` | every step passed | the `Ruse_record` |
| `input_statement_empty` | the dispatch guard, before the flow | none |
| `input_statement_faulty` | `audit_input` rejects the truth check | the reason |
| `audit_delta_failed` | `audit_delta` rejects the alteration | the reason |
| `retries_exhausted` | transient failures exhaust retries at any model step | none |
| `refused` | a model call is declined | none |

Refusal is the shared primitive: `call_model` classifies a provider refusal as its own outcome, so a refusal is detected once for every caller and never retried. Assemble is per-state — each failure hands Otis a directive (revise the statement, re-call as-is, or back off), never a single generic failure. The dispatch resolves each failure state to its authored section and stores it as the entry's `detail`, the sentence Otis reads; the stored entry carries the discriminant and that sentence.

## Renderings

- **to_person** — the `faulty_statement`, one verbatim block, nothing else, shown ahead of Otis's reply, with the turn's other statement blocks in call order (`compose_turn_html`, `src/pages/conversation_page.ts`).
- **to_otis** — state-specific. The success rendering is the briefing (the secret side: `correct_statement`, `altered_fact`, plus the running instructions), then the sources, then the on-screen statement as a `wrap_shown_in_chat` block, last — right before Otis's reply. The chat legend carries the "the person reads it right before your reply — speak after it" rule, so the rendering never repeats it. A failure renders the entry's `detail`: the authored section of its state, with `{{reason}}` filled for `input_statement_faulty`.

The wrapped statement is the same field `to_person` projects, so the on-screen copy and Otis's copy are identical by construction (`documentation/otis/string_templating.md`, the `<shown_in_chat>` marker).

## The authored texts

The Otis-facing texts — the tool description, the per-round instructions, and the per-state render templates — live in `otis/activities/ruse_generator.activity.md`, loaded by `src/otis/ruse_generator_activity.ts` (`?raw`, a `##`-section parser, throw-on-missing accessor) and filled through `src/otis/text_template.ts`.

## Glossary

- **ruse** — deliberately kept semantically open.
- **ruse statement** — the artifact: one almost-true statement with exactly one altered fact (≡ `faulty_statement`).
- **`correct_statement`** — the Otis-authored true statement; input to `ruse_generator`.
- **`altered_fact`** — locator plus intent of the alteration.
- **`call_model`** — one request/response with a model (`src/anthropic/call_model.ts`).
