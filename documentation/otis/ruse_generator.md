# The ruse_generator

The ruse_generator is a learning activity: Otis presents an almost-true statement, and the person hunts for the one planted flaw. The round starts in conversation, and the flaw is declared openly. Otis learns of the activity from its tool description.

Source folders: `src/otis/`, `src/pages/`.

## How a round runs

Otis authors a `correct_statement` it holds entirely true and calls `ruse_generator(correct_statement)`, one tool call. The tool verifies the statement, alters one fact in it, verifies the alteration, and hands back the altered statement, which the person reads on screen ahead of Otis's reply, and a briefing Otis alone reads.

## The flow

The dispatch guards the input first: a blank `correct_statement` resolves to the state `input_statement_empty` and runs no step. Otherwise `run_ruse_generator_flow` runs the steps in order, each a `call_model` request with a structured output format, on the selected Otis model read at the step, at effort `high`:

1. `audit_input`, online: is the statement entirely true? The reply's web search and web fetch result blocks are harvested as the sources, title and URL, without duplicates and without a source whose URL is empty.
2. `manipulate`, offline: rewrite the statement with exactly one fact altered, keep the other details, restructuring allowed, and name the altered fact. The result is `faulty_statement` and `altered_fact`.
3. `audit_delta`, online: exactly the declared fact differs, the altered statement is false, and no other detail changed. The model answers with three booleans and notes, which the flow resolves into one verdict.

A step attempt resolves to `ok`, `semantic_failure`, `transient_failure` or `refused`. A transient failure, unparseable output or a failed request, is retried up to a bounded number of attempts. A semantic failure and a refusal end the flow at once, because repeating the same input changes neither a truth verdict nor a deterministic decline.

## The resolved states

The flow returns exactly one state, and the dispatch adds the input guard's:

| status | produced at | payload |
|---|---|---|
| `ok` | all steps passed | the `Ruse_record` |
| `input_statement_empty` | the dispatch guard, before the flow | none |
| `input_statement_faulty` | `audit_input` finds the statement untrue | the model's reason |
| `audit_delta_failed` | `audit_delta` rejects the alteration | the model's notes |
| `retries_exhausted` | transient failures exhaust the attempts of a step | none |
| `refused` | a model call is declined | none |

The `Ruse_record` is `faulty_statement`, `altered_fact`, and `sources`, a list of title and URL that may be empty. The `correct_statement` is the tool's input and stays in the turn's transcript.

## What Otis and the person read

The tool result is a `Tool_entry_result`: on `ok` the record, on a failure the `status` and a `detail`, the section of the activity file written for that state, with the model's reason filled into `input_statement_faulty`. The result is rendered once, through the ruse_generator's `Tool_entry_renderer`:

- `to_otis`, the text in the tool result: on a failure the `detail`; on success the briefing, the `to_otis_success` section filled with the `correct_statement` and the `altered_fact`, then the sources, then the `faulty_statement` in a `<shown_in_chat>` block, last, right before Otis's reply. The chat legend tells Otis what a shown block means, so the rendering repeats nothing of it.
- `to_person`, the block on screen: the `faulty_statement`, on success only. `compose_turn_html` renders the turn's statement blocks in the order of the calls, ahead of Otis's reply, live and on replay alike.

The on-screen block and the block inside the `<shown_in_chat>` markers are the same field, so the person's copy and Otis's copy are identical by construction.

## The authored texts

The Otis-facing texts, the tool description, the briefing, the sources heading and source line, and the sentence for each failure state, are the sections of `otis/activities/ruse_generator.activity.md`, read by `ruse_generator_text` and filled by `fill_template`.

## Storage

A tool call that resolves to a record is stored as a `Stored_tool_result` in the `tool_results` store of `otis_dio_personal_data`, keyed by the turn and the model's `tool_use_id`, with the `result` as resolved. The tool name and the input are recoverable from the turn's transcript, so the stored result carries the record alone, and the renderer re-derives the person's block from it on each display.
