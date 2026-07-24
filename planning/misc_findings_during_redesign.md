# Misc findings during the redesign

Everything encountered during the conversation-history and caching overhaul that is real but not part of it. Nothing here is acted on during the overhaul. Step 13 of `planning/Conversation_History_and_Caching_implementation_plan.md` dispatches each entry to wherever it belongs and deletes this file.

One heading per finding. Each records what was observed and where. No fixes, no proposals, no speculation — a finding that has grown a recommendation has stopped being a finding.

## The model constants and the docs disagree

`src/anthropic/anthropic_models.ts` declares `Online_model_id` as `"claude-sonnet-5" | "claude-opus-5"`, with `otis_model` set to `claude-sonnet-5`. `planning/platform/model_providers.md` describes the production model as Opus 4.8 (`claude-opus-4-8`) throughout, including its context window, max output and effort control.

## `code_execution` is composed but undocumented

`src/otis/topic_turn.ts` composes `code_execution_native_tools` into every topic turn. `planning/platform/model_providers.md` documents the server-side online tools (`web_search`, `web_fetch`) and does not mention code execution — not the capability, not that it rides the main turn unconditionally, not that it is dispatch-less like the online tools.

## The unknown-tool dispatch fabricates a result

`compose_tool_bundles` returns `{ text: "Unknown tool '<name>'.", is_error: true }` for a tool name with no registered handler, so a dispatch miss reaches the model as an ordinary `tool_result` rather than surfacing anywhere else.

## `get_remembered_anthropic_models` has no callers

Nothing imports the accessor. The catalog it exposes is populated only by the manual test-connection button on the technical config page and is not persisted, so it is empty on an ordinary boot.

## `resume_topic_session` has an empty `persist_if_needed`

`src/pages/topic_session.ts` gives the resumed session an empty `persist_if_needed` body, satisfying the `Topic_session` interface that `begin_new_topic_session` implements with real work.

## Two persistence paths for the same kind of thing

Topics and meet-Otis both store a conversation with Otis, through two object stores with two unrelated record shapes and two separate read-modify-write helpers (`mutate_topic` in `src/storage/topic_store.ts`, `mutate_conversation` in `src/storage/conversation_store.ts`). Step 12 converges their transcript representation and leaves the two stores and their plumbing in place.
