# the ruse_generator (M6, not built)

Otis presents an almost-true statement; the user hunts for the one planted flaw — a declared game, started in conversation.

## Decisions

- Otis initiates in conversation. No UI control. Otis knows the game exists from the tool description alone — no standing prose layer.
- Otis authors `correct_statement` (it holds the conversation) and calls `ruse_generator(correct_statement)` — one atomic tool call.
- The dispatch is a deterministic flow of `call_model` steps in TypeScript. Each step sets model and effort as typed literals.
- The alteration unit is one fact — semantic, not textual; sentence restructuring is allowed.
- On failure the tool returns one failure result; Otis revises and re-calls. Retries inside the flow are bounded.
- web_fetch runs with `citations: {enabled: false}`; sources are harvested as plain title+url.

## Flow

1. audit_input — online: is `correct_statement` entirely true? Otherwise fail.
2. manipulate — strong model: produce `faulty_statement` (exactly one fact altered) and `altered_fact`.
3. audit_delta — structured output: exactly the declared fact differs; the faulty version is false; no secondary inconsistencies.
4. Return the `Ruse_record`.

## Ruse_record

```json
{
  "faulty_statement": "…",
  "altered_fact": "…",
  "sources": [{ "title": "…", "url": "…" }]
}
```

`correct_statement` is the tool input and persists with the tool entry. `url` must be non-empty; `sources: []` is legal.

## Renderings

- The UI renders content, never process.
- to_user: `faulty_statement`, one verbatim block, nothing else. Otis never restates it.
- to_otis: the call input + the `Ruse_record` + `game_rules` — authored markdown, no API vocabulary.
- Turn records store tool entries; replay renders them into the history in the tool's voice. Each tool declares both renderings (existing tools: to_user nothing).

## Code touchpoints

- `otis_prompt_assembler` — remove the `active_activity` slot.
- `run_otis_turn` — callers pass the full `tool_bundles`; the always-on pair via `otis_tool_bundles(user_id)`.
- New seam `call_model` — returns the full `Anthropic.Message`; options: model, effort, thinking, online, tools, output format. Effort and thinking are type-gated off Haiku.
- `Stored_turn` — tool-entry storage; built before the flow.

## Open

- Spike: web_search + `output_config.format` — legal or 400? Same for web_fetch with citations off.
- `game_rules` and the tool description — authored after the algorithmic part stands.
- sources V1 handling.

## Glossary

- ruse — umbrella term, deliberately open.
- ruse statement — the artifact text: one almost-true statement with exactly one altered fact (≡ `faulty_statement`).
- `Ruse_record` — the type: `faulty_statement`, `altered_fact`, `sources`.
- `correct_statement` — the Otis-authored true statement; input to `ruse_generator`.
- `ruse_generator` — the tool Otis calls; its dispatch runs the flow.
- `call_model` — one request/response with a model.
- `game_rules` — the authored Otis-facing text riding the to_otis rendering.
- to_otis / to_user rendering — the two renderings of a tool entry, named by their receiver.
- `altered_fact` — locator + intent of the alteration.
