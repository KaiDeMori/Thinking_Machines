# Data and storage

What is stored and where. All client-side. The boundary is explicit: small config and per-user session state in localStorage (synchronous), everything heavy in IndexedDB.

## localStorage and sessionStorage

Keys owned by the app:

- `thinking_machines.users` — the array of user records (`Stored_user`: `user_id`, `username`, `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, `expert_world_ids`, `watch_time_by_world`), owned by `src/storage/user_store.ts`.
- `thinking_machines.current_user_id` — the chosen user.
- `thinking_machines.anthropic_api_key` — per-install, owned by `src/storage/technical_config_storage.ts`.
- `thinking_machines.session_state.<user_id>` — per-user session state (`active_topic_id`, `turn_draft`, `onboarding_resume_step`), owned by `src/storage/session_state_store.ts`. localStorage rather than IndexedDB because both reads must be synchronous: the router reads the active-topic pointer at boot before any async work, and the draft must survive a crash mid-keystroke.
- `thinking_machines.onboarding_user_id` (sessionStorage) — the per-tab pointer to an in-progress onboarding user, so an unfinished flow never disturbs the chosen user.

## IndexedDB

Database `thinking_machines`, version 1 — the only value it takes, since state is cleared with `tabula rasa` rather than migrated (`src/storage/indexed_db.ts`). Object stores:

- `topics` — keyed by `topic_id`, with a `by_created_at` index.
- `notebooks` — keyed by `user_id` (subject pages).
- `person_information` — keyed by `user_id` (the `Who I'm thinking with` string).
- `conversations` — keyed by `[user_id, conversation_kind]`; `conversation_kind` is currently only `"meet_otis"`.
- `custom_styles` — keyed by `style_id`, with a `by_user` index on `user_id` (the user-saved styles for the visual worlds).

`run_write_transaction` resolves on the transaction (not the request), so a get-then-put runs as one atomic read-modify-write.

## Data model

Users are personalisation, not security — no auth. Several people can share one browser, each with their own namespace keyed by `user_id`. A new onboarding user is parked per-tab (sessionStorage) and becomes current only when the name step promotes it.

A **Topic** (`Stored_topic`: `topic_id`, `user_id`, `intent_id`, `description`, `created_at`, `turns[]`) holds the notes for one thing being thought about. `description` is the shelf title, derived from the first prompt's first non-empty line (≤ 60 chars). A **turn** (`Stored_turn`) carries `turn_id`, `intent_id`, `user_prompt`, `otis_reply`, `turn_status` (`awaiting_reply` → `ready_to_reveal` → `complete`), `created_at`, an ordered `tool_entries` list (the typed record of any tools the turn called, replayed to Otis and shown in the visible chat), and an optional `resolved_status` (a failed turn's state discriminant plus payload). Both are optional and read tolerantly — an old turn missing them is a normal turn, no schema version bump. A turn that resolves to a failure persists straight to `complete` with its `resolved_status`, so it never re-runs on reload.

There is a shelf of Topics and at most one active Topic, named by the active-topic pointer (zero or one) in session state. A Topic is never "ended" — it is the active one or on the shelf. Starting or continuing a Topic sets the pointer; Back to Home clears it. On app-open a set pointer resumes the conversation, otherwise the user lands on Home.

Conversations outside the Topic loop (meet-Otis) are kept in full in the `conversations` store, turn by turn. Every conversation with Otis is persisted; a transcript never lives only in memory.

The notebook (subject pages) and the person information (`Who I'm thinking with`) each have their own store; their tools and behaviour are described separately.

## Persist-early lifecycle

Persistence moves ahead of the network call so neither a reload before sending nor a dropped network while waiting loses work: draft autosave (non-empty prompt, 1 s idle) writes the Topic plus the draft; Send persists the turn (`awaiting_reply`) and clears the draft; the reply is cached (`ready_to_reveal`); "Show me" marks it `complete`.

## Context-window strategy

One big-fat context: the 1M window fits the whole conversation, which is the default and, in practice, all that is needed. Server-side compaction (beta) is the fallback when a conversation eventually grows too large.

## Backup and restore (planned, M8)

A one-click export of all relevant data and config into a downloadable zip, with a matching restore, using a JS zip library. It must mirror both scopes: per-user IndexedDB (topics, notebooks, person information, conversations) plus the per-user session-state blob, and per-install localStorage (the API key). Deliberately last, because it mirrors the whole persistence schema and would resist every schema change; pre-release storage is reset freely, so there is no migration to preserve.
