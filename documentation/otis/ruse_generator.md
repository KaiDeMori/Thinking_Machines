# The ruse_generator

The ruse_generator is an activity: a tool that takes a statement Otis holds true, alters exactly one fact in it, and shows the altered statement to the person, while the altered fact goes to Otis alone. The conversation turn carries the tool, and Otis learns of the activity from the tool's description.

## How a round runs

Source folder: `src/otis/`.

Otis calls `ruse_generator` with its one input, `correct_statement`; the tool is strict. The tool verifies the statement, alters one fact in it, verifies the alteration, and hands back the altered statement, which the person reads on screen ahead of Otis's reply, and a briefing Otis alone reads.

## The flow

Source folders: `src/otis/`, `src/anthropic/`.

The dispatch guards the input first: a blank `correct_statement` resolves to the state `input_statement_empty` and runs no step. Otherwise `run_ruse_generator_flow` runs the steps in order, each one `call_model` request with a structured output format, on the conversation's model, handed in by the turn (`Terminology.md`, Conversation settings), with `otis_thinking_type` and `otis_model_max_tokens`, at effort `high`:

1. `audit_input`, online: is the statement entirely true? The reply's web search and web fetch result blocks are harvested as the sources, title and URL, without duplicates and without a source whose URL is empty; a fetched page without a title is listed under its URL.
2. `manipulate`, offline: rewrite the statement with exactly one fact altered, keep the other details, restructuring allowed, and name the altered fact. The result is `faulty_statement` and `altered_fact`.
3. `audit_delta`, online: exactly the declared fact differs, the altered statement is false, and no other detail changed. The model answers with three booleans and notes, which the flow resolves into one verdict.

A step attempt resolves to `ok`, `semantic_failure`, `transient_failure` or `refused`. A transient failure, a failed request or a reply without a parseable verdict, is retried up to `max_step_attempts` attempts. A semantic failure and a refusal end the flow at once, because repeating the same input changes neither a truth verdict nor a deterministic decline. Each attempt is written to the diagnostics log with its step, its number and its outcome, a refusal with the provider's category and explanation.

## The resolved states

Source folder: `src/otis/`.

The flow returns exactly one state, and the dispatch adds the input guard's:

| status | produced at | payload |
|---|---|---|
| `ok` | all steps passed | the `Ruse_record` |
| `input_statement_empty` | the dispatch guard, before the flow | none |
| `input_statement_faulty` | `audit_input` finds the statement untrue | the model's reason |
| `audit_delta_failed` | `audit_delta` rejects the alteration | the model's notes, or a fixed sentence when the notes are empty |
| `retries_exhausted` | transient failures exhaust the attempts of a step | none |
| `refused` | a model call is declined | none |

The `Ruse_record` is `faulty_statement`, `altered_fact`, and `sources`, a list of title and URL that may be empty. The `correct_statement` is the tool's input and stays in the turn's transcript.

## What Otis and the person read

Source folders: `src/otis/`, `src/pages/`, `src/styles/`.

The tool result is a `Tool_entry_result`: on `ok` the record, on a failure the `status` and a `detail`, the section of the activity file written for that state, with the model's reason filled into `input_statement_faulty` and the model's notes into `audit_delta_failed`. The result is rendered once, through the ruse_generator's `Tool_entry_renderer`:

- `to_otis`, the text in the tool result: on a failure the `detail`, with the `is_error` flag; on success the briefing, the `to_otis_success` section filled with the `correct_statement` and the `altered_fact`, then the sources, then the `faulty_statement` in an `<on_screen>` block, last. The chat legend tells Otis what an `<on_screen>` block means, so the rendering repeats nothing of it.
- `to_person`, the block on screen: the `faulty_statement`, on success only. `compose_turn_html` renders the turn's statement blocks in the order of the calls in the transcript, each as markdown in a framed `tool-statement` block ahead of Otis's reply, at the reveal and on replay alike.

Both renderings read `faulty_statement` from the record, so the person's copy and Otis's copy are one text.

## The authored texts

Source folder: `src/otis/`.

The Otis-facing texts, the tool description, the briefing, the sources heading and source line, and the sentence for each failure state, are the sections of `otis/activities/ruse_generator.activity.md`, read by `ruse_generator_text` and filled by `fill_template`.

## Storage

Source folder: `src/storage/`.

A call of the tool is stored with its turn when the turn ends in a reply, as a `Stored_tool_result` in the `tool_results` store of `otis_dio_personal_data`: `turn_id`, the model's `tool_use_id`, `tool_name`, and the `result` as resolved, the record or the `status` and `detail`. The key is the turn and the `tool_use_id`. The input stays in the turn's transcript and is not stored again. The renderer re-derives the person's block from the row on each display, and a conversation's rows are deleted with the conversation.
