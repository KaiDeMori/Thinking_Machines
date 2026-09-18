# Data and storage

What is stored and where. All client-side. The boundary is explicit: small config and per-user session state in localStorage (synchronous), everything heavy in IndexedDB.

## localStorage and sessionStorage

Keys owned by the app:

- `thinking_machines.users` — the array of user records (`Stored_user`: `user_id`, `username`, `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, `expert_world_ids`, `watch_time_by_world`, `blank_screen_color`), owned by `src/storage/user_store.ts`.
- `thinking_machines.current_user_id` — the chosen user.
- `thinking_machines.anthropic_api_key` — per-install, owned by `src/storage/technical_config_storage.ts`.
- `thinking_machines.cache_enabled` / `thinking_machines.cache_TTL` — per-install prompt-cache configuration (bool; `"5m" | "1h"`), owned by `src/storage/technical_config_storage.ts`, independent entries so toggling one never disturbs the other (`platform/model_providers.md`, Caching).
- `thinking_machines.usage_records` — the token-usage log (`{ recorded_at, purpose, topic_id?, round, model, message_id, usage }` per response, unbounded), owned by `src/storage/usage_records_store.ts` (`platform/model_providers.md`, Token usage tracking).
- `thinking_machines.session_state.<user_id>` — per-user session state (`active_topic_id`, `turn_draft`, `onboarding_resume_step`), owned by `src/storage/session_state_store.ts`. localStorage rather than IndexedDB because both reads must be synchronous: the router reads the active-topic pointer at boot before any async work, and the draft must survive a crash mid-keystroke.
- `thinking_machines.onboarding_user_id` (sessionStorage) — the per-tab pointer to an in-progress onboarding user, so an unfinished flow never disturbs the chosen user.

## IndexedDB

Database `thinking_machines`, version 1 — the only value it takes, since state is cleared with `tabula rasa` rather than migrated (`src/storage/indexed_db.ts`). Object stores:

- `topics` — keyed by `topic_id`, with a `by_created_at` index.
- `notebooks` — keyed by `user_id` (subject pages).
- `person_information` — keyed by `user_id` (the `Who I'm thinking with` string).
- `conversations` — keyed by `[user_id, conversation_kind]`; `conversation_kind` is currently only `"meet_otis"`.
- `custom_styles` — keyed by `style_id`, with a `by_user` index on `user_id` (the user-saved styles for the visual worlds).
- `tool_results` — keyed `[turn_id, tool_use_id]`, with a `by_turn_id` index; the structured record of a tool call that never crossed the wire (today only `ruse_generator`'s `faulty_statement`, `altered_fact` and `sources`), joined back in at render time by the transcript's own `tool_use_id`.

`run_write_transaction` resolves on the transaction (not the request), so a get-then-put runs as one atomic read-modify-write.

A second database, `thinking_machines_log` (version 1, one store `log_entries` with auto-increment keys), holds the diagnostics log — not user data, never part of backup/restore; `tabula_rasa` deletes it with the rest (`platform/technology.md`, Diagnostics log).

## Data model

Users are personalisation, not security — no auth. Several people can share one browser, each with their own namespace keyed by `user_id`. A new onboarding user is parked per-tab (sessionStorage) and becomes current only when the name step promotes it.

A **Topic** (`Stored_topic`: `topic_id`, `user_id`, `intent_id`, `description`, `created_at`, `topic_opening`, `turns[]`) holds the notes for one thing being thought about. `description` is the shelf title, derived from the first prompt's first non-empty line (≤ 60 chars). `topic_opening` is a `Message_param` rendered once when the Topic is created and stored statically thereafter — the Topic's fixed anchor in the transcript (`platform/model_providers.md`, `otis/prompt_composition.md`).

A **turn** (`Stored_turn`) carries `turn_id`, `intent_id`, `user_prompt`, `turn_status` (`awaiting_reply` → `ready_to_reveal` → `complete`), `created_at`, an optional `resolved_status` (a failed turn's state discriminant plus payload), and an optional `messages: Message_param[]` — the verbatim wire transcript this turn contributed (the new user message plus everything actually exchanged with the model), absent while the turn is still `awaiting_reply`, alongside the terminal response's own `message_id`. Nothing here is reconstructed at read time: replaying a Topic is a direct concatenation of the `topic_opening` and each turn's stored `messages`, in order. A turn's own tool calls are not part of this transcript — their structured record lives in the `tool_results` side table, joined back in by matching each `messages` entry's `tool_use_id`. A turn that resolves to a failure persists straight to `complete` with its `resolved_status`, so it never re-runs on reload; a request-level failure that exchanged nothing with the model (offline, rejected key) stores an empty `messages` array, so replay skips it for free.

There is a shelf of Topics and at most one active Topic, named by the active-topic pointer (zero or one) in session state. A Topic is never "ended" — it is the active one or on the shelf. Starting or continuing a Topic sets the pointer; Back to Home clears it. On app-open a set pointer resumes the conversation, otherwise the user lands on Home.

Conversations outside the Topic loop (meet-Otis) are kept in full in the `conversations` store, turn by turn, on the same representation: `Stored_conversation_turn` carries `messages` and `message_id` exactly like a topic turn, and replaying the conversation is the same concatenation — no separate reconstruction function. Every conversation with Otis is persisted; a transcript never lives only in memory.

The notebook (subject pages) and the person information (`Who I'm thinking with`) each have their own store; their tools and behaviour are described separately.

## Persist-early lifecycle

Persistence moves ahead of the network call so neither a reload before sending nor a dropped network while waiting loses work: draft autosave (non-empty prompt, 1 s idle) writes the Topic plus the draft; Send persists the turn (`awaiting_reply`) and clears the draft; the reply is cached (`ready_to_reveal`); "Show me" marks it `complete`.

## Context-window strategy

One big context: the full transcript is always what gets replayed, and in practice that is all that is needed. If a conversation ever genuinely outgrows the model's window, that surfaces as `context_exhausted` and trimming is a design decision to make then — nothing is scheduled (`platform/model_providers.md`).

## Backup and restore (planned, M8)

A one-click export of all relevant data and config into a downloadable zip, with a matching restore, using a JS zip library. It must mirror both scopes: per-user IndexedDB (topics, notebooks, person information, conversations) plus the per-user session-state blob, and per-install localStorage (the API key, the cache configuration). Deliberately last, because it mirrors the whole persistence schema and would resist every schema change; pre-release storage is reset freely, so there is no migration to preserve.
