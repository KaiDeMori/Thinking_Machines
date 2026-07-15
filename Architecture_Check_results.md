# M4→M5 architecture check — results

Brief notes on what was done and found. The forks that need a human are in `Architecture_Check_important_decisions.md`.

## Method

Structure read deterministically from the code (the module tree, the turn pipeline, the tool/realm seam, the storage spine, the visuals boundary), then judged against the intended architecture in `planning/otis/prompt_composition.md`, `planning/otis/realms/realms.md`, and the roadmap. No agents — the seams are few and central enough to read directly.

## Module map

- `anthropic/` — the provider seam, Anthropic-native throughout. `anthropic_client_seam` (connection test, single reply, the tool loop `drive_tool_loop`/`run_otis_tool_turn`, model listing), `anthropic_models` (the one hand-edited model/effort/thinking config plus the remembered catalog), `quick_haiku_call` (the thin auxiliary side-call), `api_key_format`, `connection_outcome`.
- `otis/` — assembly and tools. `otis_prompt_assembler` (pure: system prompt + request), `otis_prose_layers` (the `?raw` layer loader and the intent registry), `otis_user_context` (the dynamic user-context builder), `tool_composition` (`compose_tool_bundles`), `notebook_tools` and `person_information_tool` (custom bundles as pure-evaluate + effect + dispatch), `realm_tools` (build-time realm registry by flat glob, the `read_realm` bundle, and the gated union bundle), `dynamic_topics` (the earned-topic gate on watch time).
- `storage/` — the persistence spine. `indexed_db` (shared open plus transaction helpers, five object stores) with per-concern IndexedDB stores (`topic_store`, `conversation_store`, `notebook_store`, `person_information_store`, `custom_style_store`); `user_store`, `session_state_store`, `technical_config_storage` on localStorage/sessionStorage.
- `pages/` — routing and orchestration. `prompt_box` holds the shared composer and `execute_pending_turn` (the topic-turn engine); `topic_session` the topic lifecycle; onboarding steps including `meet_otis_step` (a second, near-parallel turn engine).
- `thinking_visuals/` — the largest subsystem. The `Thinking_visual` interface and its five-entry catalog, `thinking_visual_content` (the side-call-backed context), the overlay/shelf UI, the `visuals/` engines (clouds, fractal SVG, fractal WebGL, the worker-painted meadow, animated typography, away), `panels/`, `thumbnail/`, and the custom-styles loop.
- Supporting leaves — `localisation/`, `fonts/`, `theme/`, `visual_representation/`, `markdown/`, `preload/`, `diagnostics/`, `ui/`, `dev/` (console helpers, gallery, probe, lab — dev-only), and the top-level wiring (`main`, `app_router`, `initial_route`, `input_shortcuts`).

## Dependency direction

Pages depend inward on the assembler, the prose layers, the tools, and the stores; the seam never depends on the UI. The assembler is pure. `storage/indexed_db` is a leaf; the visuals subsystem reaches the API only through `quick_haiku_call` and touches storage only through `topic_store`/`user_store`. No cycles found.

## Health

- Cohesion — high per module; the tool bundles and stores are each one concern.
- Duplication — one real instance: turn composition is built twice, in `execute_pending_turn` and in meet-Otis's `run_pending_turn` (each composes the bundles, assembles the prompt, runs the tool loop, and handles the no-text reply, with its own local `4096` max-tokens constant). `build_conversation` versus `conversation_turns_to_messages` is a second, justified copy — two different stored shapes.
- Dead code — only `get_remembered_anthropic_models` has no non-test caller, and it is already documented as parked. `dev/` is dev-only by design, not dead.
- Testability — the pure cores are all unit-tested (`assemble_otis_prompt`, the two tool evaluators, `parse_realm_file`, `drive_tool_loop` via an injected message creator, `accumulate_watch_time`, `parse_salient_words`). The two turn engines are the untested gap, because they reach stores, the API, and the model constants directly.
- Naming — holds to the project standard throughout; abbreviations (`DB`, `UI`, `API`, `WebGL`, `GPU`) correctly cased. No new divergences.

## Drift

None material. The `active_activity` slot exists and is `null` at both turn sites; realms stay a pure tools concern with no assembler slot; four static intents plus the one earned `clouds_in_the_sky`; one thinking-time side-call built (salient words), soundscape next. Code and plan agree.

## M5 readiness gaps (feed the decisions doc)

- The Music topic (write side) rides the existing intent/`dynamic_topics` seam for free — it becomes another intent, no new turn shape.
- The soundscape side-call (read side) has no primitive yet: `quick_haiku_call` carries no system prompt and no tools, and the soundscape call needs a thin system prompt plus `web_search`.
- Native server-side tools (`web_search`/`web_fetch`) do not fit the custom `Tool_bundle` (which pairs each tool with a local dispatch); native tools are server-executed with no dispatch.
- `render_markdown` does not pass `target`/`rel` on links, which the soundscape's open-in-new-tab requirement needs.
- The IndexedDB schema did not move this milestone and M5 adds no store — good for the deferred M7 backup/restore.
