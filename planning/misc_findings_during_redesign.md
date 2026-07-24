# Misc findings during the redesign

Everything encountered during the conversation-history and caching overhaul that is real but not part of it. Nothing here gets acted on during the overhaul. The final step of `planning/Conversation_History_and_Caching_implementation_plan.md` dispatches each entry to wherever it belongs and deletes this file.

One heading per finding. Keep each to what was observed and where — no fixes, no speculation.

## The model constants and the docs disagree

`src/anthropic/anthropic_models.ts` declares `Online_model_id` as `"claude-sonnet-5" | "claude-opus-5"`, with `otis_model` set to `claude-sonnet-5`. `planning/platform/model_providers.md` describes the production model as Opus 4.8 (`claude-opus-4-8`) throughout, including its context window, max output and effort control. The doc is stale relative to the code.

## `code_execution` is composed but undocumented

`topic_turn.ts` composes `code_execution_native_tools` into every topic turn. `planning/platform/model_providers.md` documents the server-side online tools (`web_search`, `web_fetch`) but never mentions code execution — neither the capability, nor the fact that it rides the main turn unconditionally, nor that it is dispatch-less like the online tools.

## The unknown-tool dispatch fabricates a result

`compose_tool_bundles` returns `{ text: "Unknown tool '<name>'.", is_error: true }` for a tool with no registered handler. Under the current design that text reaches the model as a `tool_result` and is then lost, since only `{ entry }` dispatches persist. Under the new design it will be captured verbatim like any other result, which is correct — but it is worth deciding whether a tool the app does not recognise should be answered at all, rather than surfacing as a failure state.

## `get_remembered_anthropic_models` has no readers

The model catalog fetched by the connection test is remembered in memory and, per its own comment, "read nowhere else yet". Confirmed: nothing imports the getter. The catalog is populated only by the manual test-connection button and is not persisted, so it is empty on an ordinary boot — anything built on it has to run inside the connection test rather than at request time. The overhaul does not give it a reader either, so the accessor is dead code awaiting either a use or a deletion.

## `resume_topic_session` has an empty `persist_if_needed`

`topic_session.ts` gives the resumed session an empty `persist_if_needed`, which is correct — a resumed topic is already persisted — but the empty async method reads as an oversight rather than a decision. A comment or a differently shaped interface would say so.

## Two persistence paths for the same kind of thing

Topics and meet-Otis both store a conversation with Otis, through two unrelated stores with two unrelated record shapes and two unrelated mutate helpers. Step 12 converges their transcript representation but leaves the two stores and their duplicated read-modify-write plumbing in place. Whether they should merge is a question for after the overhaul.
