# Data and storage

What is stored and where. All client-side. The boundary is explicit: small entries in localStorage (synchronous), everything heavy in IndexedDB.

## localStorage

Keys owned by the app, each starting with the storage prefix `otis_dio_`:

- `otis_dio_anthropic_api_key` — per-install, owned by `src/storage/technical_config_storage.ts`.
- `otis_dio_API_key_removal_flag` — per-install, the string `"true"` while a confirmed-invalid API key was removed and no API key has been stored since, owned by `src/storage/technical_config_storage.ts`. `remove_confirmed_invalid_API_key` sets it together with `clear_stored_api_key`, and `write_stored_api_key` removes it, so it shares the lifetime of the stored API key and survives a reload and a browser restart (`platform/model_providers.md`, API key and cost). Absent reads as not set.
- `otis_dio_cache_enabled` / `otis_dio_cache_TTL` — per-install prompt-cache configuration (bool; `"5m" | "1h"`), owned by `src/storage/technical_config_storage.ts`, independent entries so toggling one never disturbs the other (`platform/model_providers.md`, Caching).
- `otis_dio_otis_model` / `otis_dio_otis_reasoning_effort` / `otis_dio_model_selection_revealed` — per-install model selection (an `Online_model_id`; an effort level; a bool for whether the Technical Configuration page shows the section), owned by `src/storage/technical_config_storage.ts`, validated on read, defaults from `anthropic_models.ts` (`platform/model_providers.md`, Models). They are in the backup like every other prefixed key.
- `otis_dio_usage_records` — the token-usage log (`{ recorded_at, purpose, conversation_id?, round, model, message_id, usage }` per response, unbounded), owned by `src/storage/usage_records_store.ts` (`platform/model_providers.md`, Token usage tracking).
- The preferences, one entry each, owned by `src/storage/preference_store.ts`: the string entries `otis_dio_language`, `otis_dio_theme`, `otis_dio_visual_representation`, `otis_dio_reading_font`, `otis_dio_code_font`, `otis_dio_font_size`, `otis_dio_blank_screen_color`, `otis_dio_wide_column`, and `otis_dio_prompt_box_maximized`, and the JSON entry `otis_dio_expert_world_ids`. Each preference is its own entry, so it is readable and editable in the devtools on its own. How a string entry is read is Preferences, below. `otis_dio_expert_world_ids` lists the worlds whose panels open in expert mode; worlds open in friendly mode by default, so only the exceptions are stored and the entry goes with the last of them.
- `otis_dio_watch_time_by_world` — the watched milliseconds per world, a JSON entry, owned by `src/storage/watch_time_by_world_store.ts` (`experience/thinking_visuals.md`, Watch time).
- `otis_dio_active_conversation_id` — the active conversation's id, a string entry, owned by `src/storage/active_conversation_id_store.ts`.
- `otis_dio_onboarding_completion_flag` — `"true"` once onboarding is complete, a string entry, owned by `src/storage/onboarding_completion_flag_store.ts`. Any other value, and an absent entry, reads as not set (`onboarding/onboarding.md`, The completion flag).
- `otis_dio_onboarding_resume_step` — the onboarding step a reload resumes, a string entry, owned by `src/storage/onboarding_resume_step_store.ts`. It, the onboarding completion flag, and the active conversation's id are in localStorage rather than IndexedDB because the router reads them at boot, before any async work.
- `otis_dio_folded_categories` — the ids of the conversation categories the person folded shut on Home, a JSON entry, owned by `src/storage/folded_categories_store.ts`. Categories are open by default, so only the exceptions are stored and the entry goes with the last of them.
- `otis_dio_unsent_prompt_<conversation_id>` — the text typed into that conversation's prompt box and not yet sent, one string entry per conversation, owned by `src/storage/unsent_prompt_store.ts`. localStorage because the save on `pagehide` has to complete before the page is gone, and because a conversation record carries every transcript and must not be rewritten per keystroke. A whitespace-only text removes the entry. The lifecycle is Unsent prompts and atomic turns, below.

The app keeps nothing in sessionStorage.

### Preferences

A preference is one of the ten values the person chooses (`Terminology.md`, Preference). Each string entry is read through its resolver, a function that answers a value the build recognises or nothing: `resolve_locale_id`, `resolve_theme_id`, `resolve_reading_font_id`, `resolve_code_font_id`, and `resolve_size_id` for their catalogs; a representation id or `"none"` for the visual representation, where a stored display label such as `"Soki"` resolves to its id; a lowercase `#rrggbb` colour for the blank screen, the value format of its `<input type="color">`; and `"true"` or `"false"` for `otis_dio_wide_column` and `otis_dio_prompt_box_maximized`.

- The read answers the recognised value, else the preference's default, the value a fresh install starts with. It never writes the default back, so the stored string stays until the next write of that preference.
- An absent entry is the state of a fresh install and reads as the default silently.
- A present entry the build does not recognise writes one entry to the diagnostics log, `preference · <key>`, which quotes the stored value in full and names the default it read as. It does so once per entry and page load, because the reads run on every navigation and the browser log keeps only its most recent entries.

`otis_dio_expert_world_ids` is a JSON entry and falls under Unreadable stored data, below.

## IndexedDB

The personal data database, `otis_dio_personal_data`, version 1 (`src/storage/indexed_db.ts`). Changing that number is governed by Schema versions and breaking changes, below. Object stores:

- `conversations` — keyed by `conversation_id`, with a `by_category` index on `category_id`, which a conversation carries only while it has a category, so the index holds exactly the conversations with one.
- `conversation_categories` — keyed by `category_id` (the categories of the shelf).
- `notebooks` — keyed by `notebook_id` (subject pages). The store holds at most one record, the notebook.
- `person_information` — keyed by `person_information_id` (the `Who I'm thinking with` string). The store holds at most one record.
- `meetings` — keyed by `meeting_kind`, whose one value is `"meet_otis"`.
- `custom_styles` — keyed by `style_id` (the saved styles for the visual worlds).
- `tool_results` — keyed `[turn_id, tool_use_id]`, with a `by_turn_id` index; the structured record of a tool call that never crossed the wire (the `ruse_generator`'s `faulty_statement`, `altered_fact` and `sources`; the conversation-history write tools' record of what they changed), joined back in at render time by the transcript's own `tool_use_id`. Deleting a conversation removes its rows through that index, turn by turn.

Every store keys its records by a field of the record, because the Backup reads the records without their keys and the restore writes them back without a key argument (Backup and restore). A single-record store follows the same rule: `Stored_notebook` carries `notebook_id`, whose one value is `"notebook"`, and `Stored_person_information` carries `person_information_id`, whose one value is `"person_information"`. Each validator admits only that value, so a record under any other key fails on read and on write, and neither store can hold a second record.

The log database, `otis_dio_log` (version 1, one store `log_entries` with auto-increment keys), holds the diagnostics log — not the person's data, never part of backup/restore (`platform/technology.md`, Diagnostics log).

## Schema versions and breaking changes

The person's stored data is irreplaceable. The application is deployed and publicly reachable, testers use it daily, people unknown to this project may use it too, and a conversation a person cares about exists nowhere else. Every change to a stored shape answers to that, and a breaking change is a designed piece of work rather than a side effect of another change.

Three version numbers carry the generations, each a whole integer owned by one file:

- `database_version` (`src/storage/indexed_db.ts`) — the personal data database, `otis_dio_personal_data`.
- `log_database_version` (`src/diagnostics/browser_log_store.ts`) — the log database, `otis_dio_log`, that holds the diagnostics log.
- `backup_format_version` (`src/backup/backup_archive.ts`) — the archive layout, written into `manifest.json` and checked on every restore.

A breaking change obliges three things together: the bump of the version number that covers it, an upgrade path for the data sitting in a browser, and an upgrade path for the archives written under the older number. None of the three is optional, because an install and an archive can each be older than the build that meets them.

### What a version change does

No upgrade path is implemented, and every mechanism a breaking change meets refuses rather than proceeding:

- `open_personal_data_database` refuses both directions of a version mismatch, which arrive by different routes. A stored version below the one the build opens runs the upgrade handler: a database that has never existed reports an old version of zero and only then are the object stores created, while any other value makes the opener abort the version-change transaction, which rolls the upgrade back and leaves both the records and the stored version untouched. A stored version above the one the build opens never runs that handler at all — the request fails outright with a `VersionError` — so the opener recognises that error, reads the stored number back through a versionless open, which attaches to the existing database without triggering an upgrade, and refuses on that. Either route rejects with `Database_upgrade_refused` carrying both numbers.
- `open_storage_database` (`src/storage/seam/database_seam.ts`) hands that refusal to its own halt handler (`src/storage/database_upgrade_refusal.ts`, registered in `src/main.ts` through `src/database_upgrade_halt.ts`), which replaces the application with a notice carrying both version numbers and the statement that nothing has been changed or deleted. The handler is separate from the unreadable-data one because the two failures are not the same statement: an unreadable record names a value that can be repaired by hand, while a version the build does not open names a condition the person cannot act on. The notice reads the two numbers to tell the directions apart: stored data below the build's version is the ordinary consequence of a version bump, while stored data above it cannot arise on a machine moving forward through time, so that case says so and asks the person to report both numbers — the one route by which the project would learn how it happened. Reporting runs before the raise, as it does for an unreadable record, so a refusal reached from a floating promise halts the application just as one reached from an awaited call does. Both handlers render into the same element, so they arbitrate through one latch (`src/halt_notice_latch.ts`): the first failure to reach the screen keeps it, and a failure behind it is logged without replacing what is shown, since the first is the cause and the ones behind it are its consequences.
- `read_manifest` compares an archive's `format_version` for equality and refuses any other value as unreadable, so a bump of `backup_format_version` makes every archive written under the older number unrestorable.
- `assert_store_sets_match` (`src/backup/persisted_state_transfer.ts`) refuses an archive whose set of object stores differs from the live database's, in either direction.
- A breaking change inside a record shape passes the store-set check and is caught by the record validators, so an archive carrying the older shape is refused with the record and the field named (Restore).

Refusing is the correct behaviour in the absence of an upgrade path: nothing is lost, and because the archive is a zip of text files it can be repaired in an editor and restored in full. Designing the upgrade mechanism — for the database and for the archive alike — is separate work.

### Reaching the halt from outside the seam

`src/backup/persisted_state_transfer.ts` opens the database without the seam and would otherwise miss the halt.

The two functions the Backup and restore page calls, `read_all_object_stores` and `read_live_object_store_names`, report a refusal to the halt handler themselves. A page that cannot open the database cannot do its work, so stopping states the situation where a status line would understate it. Both also write the failure to the diagnostics log before raising, because the page catches what they throw and a caught failure never reaches the global unhandled-rejection logging.

`replace_all_object_stores` needs neither. It is reached only from `restore_from_backup_file`, behind the store-set check, the record validators, and the person's own confirmation, and its database open precedes any transaction — so a refusal throws before a store is touched.

Neither path is reachable while the application opens the database through the seam at boot, which refuses a mismatched version before any page is shown. The reporting stands so that the module's behaviour holds on its own rather than resting on that ordering, which nothing enforces.

### Which changes are breaking

The two schemas are enforced in different places, and a change can break one without touching the other. `database_version` governs the structure IndexedDB itself knows about: the object stores and their indexes. The shape of a record inside a store is enforced by the app's own validators, which the database knows nothing about, so a record-shape change can break every read while IndexedDB reports no version change at all.

Absorbed without a bump:

- A new optional field on a record. The validator accepts it absent, so existing records and older archives read unchanged.
- A new localStorage key with the storage prefix. The Backup enumerates the keys at runtime and takes it, and a restore passes an unknown prefixed key through unvalidated.

Breaking:

- A new required field, a renamed field, or a retyped field on a record. Existing records fail the validator, which halts the application (Unreadable stored data).
- An object store or an index added or removed. `onupgradeneeded` runs only on a version increase, so the structure cannot change without a bump, and a bump on an existing database refuses until an upgrade path carries it.

## The storage seam

Every contact with localStorage and IndexedDB happens in one layer, `src/storage/seam/`. A store module keeps its `Stored_*` interface and the validator beside it and calls the seam; the seam takes that validator as a parameter and knows no domain type of its own. Four modules:

- `record_validation.ts` — the building blocks every validator is composed from (a string, a non-empty string, a boolean, a number, an array, an object, a `Blob`, one of a fixed set of literals, and an optional variant of each) and `Record_validation_error`, which carries the field path. Pure: it knows nothing about storage or the DOM.
- `storage_failure.ts` — the `Storage_failure` error, the handler registry, and `report_storage_failure`, which builds the failure, hands it to the registered handler, and then raises it.
- `local_storage_seam.ts` — the JSON entries and the string entries, all in localStorage. Every key it takes has the type `Prefixed_storage_identifier` (`src/storage/storage_prefix.ts`), a string that starts with the storage prefix, so a key without it fails the typecheck.
- `database_seam.ts` — the object stores: the single-request operations, the transaction handle, and the read-modify-write primitive.

The contract holds everywhere:

- Validation runs on every read and on every write, through the same function, so a record can only be written in a shape it can be read back in. A value that fails it raises, naming the location and the field; nothing is substituted and nothing is repaired.
- One unreadable record fails the whole read. A collection read returns every record validated or it raises, because a partial result is a substitute under another name.
- Validators are hand-written, shallow, and constructing. Each one builds the typed value field by field from the building blocks rather than checking a value in place and casting it, so a field added to the interface fails `tsc` inside the validator and the two cannot drift. Shallow means required keys present with the right primitive or container type, optional keys absent or right, and `Blob` fields checked with `instanceof`; the app's own nested types validate recursively, each turn inside a conversation among them. The SDK's own types validate by container only — `messages` is an array, `conversation_opening` is an object, `usage` is an object, and nothing below that is checked — because their shape is the provider's to define rather than this app's. There is no schema library.
- Keys are validated and never passed bare. A usable key is a plain non-empty string, or an array of usable keys for a compound key; there are no branded key types, since no defect of the wrong-kind-of-id class exists. Every index query is wrapped in `IDBKeyRange.only` regardless, which fails closed on an unusable value: `IDBIndex.getAll` treats an absent query as "every record in the index", so a bare `undefined` would otherwise read every record in place of the ones asked for. Reading or counting a whole store is an operation of its own, `read_all_records` and `count_records` (`get_all_records` and `count_records` on the transaction handle), and takes no key: it answers every record of the store, validated, in primary-key order, or the number of records.
- Multi-step work runs on a transaction handle whose operations take continuations and return nothing. An IndexedDB transaction commits the moment no request is pending, so a follow-up request must be issued from a previous request's `onsuccess` and never awaited; a chain built that way lands whole or not at all. A throw anywhere inside aborts the transaction, once, and the original failure reaches the caller instead of the transaction's own error. The handle is always `readwrite`; the seam has no multi-step readonly transaction.
- Writes from several stores compose into one transaction as steps. A `Storage_transaction_step` receives the handle and a continuation, and `run_storage_transaction_steps` starts each step from the previous step's continuation. A step continues only after it has issued every request that depends on an earlier result of its own, because IndexedDB executes requests in the order they are issued; it continues exactly once on every path; and it is synchronous, continuing only from inside handle callbacks. A step that continues twice aborts the transaction. A step that never continues leaves the later steps unissued, IndexedDB commits what was issued, and `run_storage_transaction_steps` rejects with the index of the stalled step. Each store exports a step for each write it owns (`sort_conversation_step`, `write_notebook_page_step`, `put_category_step`, and so on), and its single-operation function runs that step as a one-step transaction, so each change exists once.
- A write that may skip reports its outcome — `written`, `created`, `absent`, or `unchanged` — and each caller decides at its site what a skip means.

A failure halts the application before it raises. `install_storage_failure_halt` (`src/storage_failure_halt.ts`) registers the handler in `src/main.ts` before anything reads; the handler logs the failure and replaces the application with the notice, and `report_storage_failure` raises only once it has run. No caller ever receives a substitute, and no catch further up can hide the halt — at most it can decide what its own path does afterwards.

`src/storage/indexed_db.ts` keeps the schema (`onupgradeneeded`, the store and index names, the version constant) and the opener, single-sourced, and the seam opens the database through it. `run_write_transaction` and `await_request` also live there, for the four modules that reach storage raw by design: the diagnostics log store, the Backup's `src/backup/persisted_state_transfer.ts`, and the two dev dump helpers.

The seam's reach is a test, not a convention. `tests/storage/seam_boundary.test.ts` reads every file under `src/` as text and fails on `localStorage`, `sessionStorage`, `indexedDB`, an `IDB` type name, `open_personal_data_database`, or an `as Stored_` cast outside `src/storage/seam/` and outside a short allowlist: `src/backup/`, which enumerates storage at runtime by design, `src/diagnostics/`, which owns the separate log database and the logging flag, `src/dev/`, and the schema module.

## Unreadable stored data

Stored data that cannot be read is an unexpected error with no automatic repair. The rule is to stop rather than continue on a substitute:

- A read that fails raises an error naming what could not be read, down to the field.
- Nothing is written or deleted on that path.
- No migration, no repair, no fallback value.

Continuing after such a failure enlarges the damage instead of containing it, because every write that follows is computed from a state already known to be wrong.

The rule covers every record and every JSON entry the seam validates: conversations, conversation categories, notebooks, person information, meetings, custom styles, tool results, the expert worlds, the watch time, the folded categories, and the usage records. The diagnostics log is outside it — not the person's data, its own database, and a failure there stays quiet rather than stopping the application. Every string entry is outside it in the other direction, because a string cannot fail to parse: the string preferences (Preferences, above), the active conversation's id, the onboarding completion flag, the onboarding resume step, the unsent prompts, and the per-install technical configuration — the API key, the API key removal flag, the cache settings, and the model selection. Each read in `src/storage/technical_config_storage.ts` checks the stored string itself and answers the default for anything it does not recognise, without ever writing that default back; an absent API key is not an error at all but the state that routes to the Technical Configuration page, on a fresh install and after a confirmed-invalid API key was removed (`platform/model_providers.md`, API key and cost).

The usage records are inside the rule although nothing else depends on them, because they are written on every response and a corrupt ledger would otherwise stay invisible. `record_model_usage` (`src/anthropic/record_model_usage.ts`) still guards its whole body and only warns, so the turn it observes runs on — but the handler has already replaced the application by the time that catch runs, because the failure is reported before it is raised.

Absent is not unreadable. A storage key that does not exist is a legitimately empty state and reads as one: the seam returns `null` for a missing entry, and only a parse or validation failure raises. `read_folded_categories` turns that `null` into the empty list, so a fresh install has no folded category rather than a broken list, while an entry whose content cannot be understood refuses every read and, because each writer reads before it writes, every write with it.

There is no readability check at boot. Each JSON entry is read where its value is used, and its writer reads it before it writes, so an unreadable entry halts the path that reads it and leaves every path open that does not, typing a thought into the prompt box included. A malformed `otis_dio_folded_categories` halts Home, and a malformed `otis_dio_watch_time_by_world` halts Conversation start.

The failure replaces the application with `render_storage_failure_notice` (`src/storage_failure_notice.ts`) in one of two phases, which the halt handler tells apart by whether the first page has rendered yet (`install_storage_failure_halt`, `src/storage_failure_halt.ts`). At boot, before the first page, the notice states that the application stopped before it did anything, so nothing stored has been changed or deleted. Mid-session, on any later operation, it states that the application stopped at a storage operation that failed, so nothing was written or deleted on that operation. Both carry the failure's own sentence, which names the store or entry, the field, and what was wrong with the value. Error text is never translated, so the notice is English.

The rule reaches backwards into a restore, which is the one path that brings in stored data from outside the install. An archive is run through the same validators before it is allowed to overwrite anything (`src/backup/archive_validation.ts`), so a record the app could not read afterwards is refused now rather than written and discovered later. The validators are called there as plain functions rather than through a storage read, so a refusal raises `Archive_validation_error` and never reports to the halt handler: the running application is left exactly as it was.

## Data model

One install belongs to one person. There are no users and no authentication: no stored record, key, or index names a user. The personal data database holds the person's conversations, categories, notebook, person information, meeting, custom styles, and tool results. The localStorage entries hold the rest of the install: the preferences, the watch time, the active conversation's id, the onboarding completion flag and resume step, the folded categories, the unsent prompts, the usage records, and the technical configuration. No page of the app erases the install; clearing the browser's site data does.

A **conversation** (`Stored_conversation`: `conversation_id`, `intent_id`, `created_at`, `conversation_opening`, `turns[]`, and the optional sort fields `title`, `summary`, `category_id`, `sorted_at`) holds the notes for one thing being thought about. The person's words are kept in one place only, `Stored_turn.user_prompt`; the shortened forms the shelf and the history renderings need are derived on demand from the turn that holds the prompt, never stored beside it. The sort fields are written together when the person sorts the conversation (`sort_conversation`): the title, the summary (may be empty), the category, and the ISO time of the sort. `category_id` is present exactly while the conversation has a category. `conversation_opening` is a `Message_param` rendered once when the conversation is created and stored statically thereafter — the conversation's fixed anchor in the transcript (`platform/model_providers.md`, `otis/prompt_composition.md`).

A **conversation category** (`Stored_conversation_category`: `category_id`, `name`, `created_at`, owned by `src/storage/conversation_category_store.ts`) is the one-level container a conversation is sorted into: no nesting, no description. Names are unique under one matching rule, `find_category_by_name` — trimmed, inner whitespace collapsed, compared case-insensitively — which every caller that takes a name applies before creating one; the store itself writes the name it is given, trimmed and collapsed. Both `read_all_conversations` and `read_all_categories` read their whole store and return creation order, oldest first, and callers order further.

A category exists only while a conversation is in it. `sort_conversation`, `move_conversations`, and `delete_conversation` (`src/storage/conversation_store.ts`) each run as one multi-store transaction: the conversation's own write first, then a count on the `by_category` index for each category the conversations left, and the deletion of every category whose count is zero. The category a conversation moves into is never counted, so re-sorting a conversation into its current category counts nothing. `delete_conversation` also removes the conversation's `tool_results` rows in the same transaction, and after the transaction has resolved it removes the conversation's unsent prompt, without asking.

A **turn** (`Stored_turn`) carries `turn_id`, `intent_id`, `user_prompt`, `turn_status` (`ready_to_reveal` → `complete`), `created_at`, an optional `resolved_status`, and `messages: Message_param[]` — the verbatim wire transcript this turn contributed: the recall message when it travelled with this turn, the new user message, and everything actually exchanged with the model — alongside the terminal response's own `message_id`. Nothing here is reconstructed at read time: replaying a conversation is a direct concatenation of the `conversation_opening` and each turn's stored `messages`, in order. A turn's own tool calls are not part of this transcript — their structured record lives in the `tool_results` side table, joined back in by matching each `messages` entry's `tool_use_id`.

A turn is stored only when it succeeded, together with everything it wrote (Unsent prompts and atomic turns, below). A failed turn stores nothing. The validator also reads shapes that nothing writes:

- `turn_status: "awaiting_reply"`, a turn without `messages`. The Conversation page removes such turns and their `tool_results` rows when it opens their conversation (`remove_awaiting_reply_turns`). Until then they are visible to the conversation-history read tools.
- `resolved_status`, a failure stored as a `complete` turn, with `send_attempt_count` and the `send_attempts_exhausted` discriminant among its forms. Such a turn renders its system notice; a request-level failure among them carries an empty `messages` array, so replay skips it.

There is a shelf of conversations and at most one active conversation, named by the active conversation's id, `otis_dio_active_conversation_id`. A conversation is never "ended" — it is the active one or on the shelf. Starting or continuing a conversation sets the id; Back to Home clears it. On app-open a stored id resumes the conversation, otherwise the person lands on Home.

Conversations outside the conversation loop (meet-Otis) are kept in full in the `meetings` store, turn by turn, on the same representation: `Stored_meeting_turn` carries `messages` and `message_id` exactly like a conversation turn, and replaying the conversation is the same concatenation — no separate reconstruction function. Every conversation with Otis is persisted turn by turn: a meeting turn is stored only when it succeeded, together with everything it wrote (Unsent prompts and atomic turns, below). `messages` and `message_id` are optional in the meeting-turn validator, because stored meetings may hold turns written without them; `commit_meeting_turn` always writes both. A meeting that is not wrapped has no resume: the meet-Otis step discards it on load, together with the person information and the notebook, in one transaction (`src/storage/unwrapped_meeting_discard.ts`). The rule and what it covers are `onboarding/meet_otis.md`.

The notebook (subject pages) and the person information (`Who I'm thinking with`) each have their own store; their tools and behaviour are described separately.

## Unsent prompts and atomic turns

Everything a person types into a conversation's prompt box survives navigation, a reload, a closed tab, a network loss, and a failed turn, until the turn that sends it has succeeded. A conversation turn is binary: either Otis completes it and everything lands in one transaction, or nothing is stored and the text is still in the prompt box. A meeting turn is binary in the same way (The atomic meeting turn, below). The meeting keeps no unsent prompt, and a reload restarts it (`onboarding/meet_otis.md`).

### The unsent prompt

- The prompt box saves the text under its conversation 1 s after the last input (`src/pages/prompt_box.ts`). The pending save captures the `conversation_id` when it is scheduled, and the timer is not cancelled by navigation, so a save pending when the person leaves lands under the right conversation.
- Pending saves are a module-level map keyed by `conversation_id`. One `pagehide` listener runs every pending save synchronously, so a reload or a closed tab loses nothing.
- On the start page, the first non-whitespace input creates the conversation record and sets the active conversation's id (`persist_if_needed`, memoised), so a new conversation with only an unsent prompt is on the shelf and a reload opens it.
- The prompt box on the Conversation page restores its conversation's unsent prompt; the start page always opens empty. Home leaves the unsent prompt in place, so switching between conversations keeps each conversation's text.
- Send cancels the pending save and writes the text synchronously. It neither clears the textarea nor removes the unsent prompt.

### The atomic turn

- Send starts the turn through `start_conversation_turn` (`src/otis/conversation_turn.ts`). Nothing is written at Send.
- During the turn, the notebook, person-information, and conversation-history tools do not touch storage. They stage their writes in a `Turn_write_set` (`src/otis/turn_write_set.ts`), and a read inside the same turn sees the turn's own staged writes: the notebook pages through the staged effects, the history snapshot through the pure overlay `apply_staged_history_writes` (`src/conversation_history/staged_history_writes.ts`), which mirrors the store rules, including the emptied-category rule. A new category becomes a record when it is staged, and a sort stages its `sorted_at`, so the overlay and the commit hold the same values.
- On `reply_ready`, `commit_conversation_turn` (`src/storage/conversation_turn_commit.ts`) writes, in one transaction over `conversations`, `conversation_categories`, `notebooks`, `person_information`, and `tool_results`: the turn as `ready_to_reveal` first, then the staged writes in staging order, then the `tool_results` rows. The staged writes are replayed as change steps against the stored records, never as records computed during the turn, so a conversation deleted during the turn makes the commit abort instead of coming back. After the commit, the unsent prompt is removed.
- Any other outcome writes nothing, and the unsent prompt stays.
- "Show me" marks the turn `complete`.

Not staged: the usage ledger (`record_model_usage`), which records every response the provider billed, and the diagnostics log.

### The atomic meeting turn

- Send or the rather-not-say button starts the turn in `submit_new_turn` (`src/pages/onboarding/meet_otis_step.ts`). Nothing is written at Send, and the pending turn exists in memory only.
- During the turn, the notebook and person-information tools stage their writes in the turn's own `Turn_write_set`, and a read inside the same turn sees the turn's own staged writes. The meeting composes no history bundle, so it stages no history write.
- On `reply_ready`, `commit_meeting_turn` (`src/storage/meeting_turn_commit.ts`) writes, in one transaction over `meetings`, `notebooks`, and `person_information`: the complete turn first — `user_message`, `wraps`, `messages`, `message_id` — through `append_meeting_turn_step`, which creates the meeting record on the first turn and sets `wrapped` when the turn closes the meeting; then the staged writes in staging order.
- The stored `messages` of a rather-not-say turn hold its new user message as two text blocks, the label and the meeting note (`onboarding/meet_otis.md`, Composition and tools). The stored `user_message` is the label alone. No stored shape changes: `validate_stored_meeting_turn` checks `messages` only as an array, and user messages with block-array content occur in every turn that calls a tool.
- Any other outcome — an absent API key, an outcome other than `reply_ready`, or a throw — writes nothing. A message the person typed returns to the textarea exactly as it was at Send. A failed rather-not-say turn writes nothing to the textarea. When no API key is stored once the turn has settled, the page navigates to the Technical Configuration page, and the typed message is discarded with the page (`onboarding/meet_otis.md`, The meeting runs in one go).
- Not staged, as in a conversation turn: the usage ledger and the diagnostics log. The empty person information that the meet-Otis step creates on load is a direct write outside any turn.

### Turns in flight

`start_conversation_turn` registers the running turn in a module-level map keyed by `conversation_id`; a second start while it runs does nothing. A reply removes the entry, because the committed turn is in storage. A failure stays registered until a page has shown it (`dismiss_conversation_turn_failure`), so a person who went elsewhere during the turn sees the failure when they return. Nothing re-sends on load: a reload in flight loses the registry, and the text is in the prompt box.

## Context-window strategy

One big context: the full transcript is always what gets replayed, and in practice that is all that is needed. If a conversation ever genuinely outgrows the model's window, that surfaces as `context_exhausted` and trimming is a design decision to make then — nothing is scheduled (`platform/model_providers.md`).

## Backup and restore

Configuration → Backup and restore (`src/pages/backup_restore_page.ts`, modules under `src/backup/`). A backup is one zip archive of the whole install, and a restore replaces everything with the archive's contents. There is no merging, and the person is warned before the overwrite. The zip is built and read with `fflate`.

### What the backup holds

The backup enumerates storage at runtime rather than naming each entry (`src/backup/persisted_state_transfer.ts`): every localStorage key that starts with the storage prefix (`storage_prefix`, `src/storage/storage_prefix.ts`), as its raw string, and every object store of the personal data database, read whole. A key or store added later is picked up without that module knowing about it. Deliberately left out:

- `otis_dio_anthropic_api_key` — per install, never written to an archive, and untouched by a restore.
- `otis_dio_API_key_removal_flag` — likewise, because it describes the stored API key of this install; carried into another install, it would name a removal that never happened there.
- `otis_dio_log` — the diagnostics log database.
- `otis_dio_logging_enabled` — the console log stream flag.
- The dev gallery's `otis_dio_thinking_visuals_gallery/settings/…` keys, matched by their prefix.

A restore writes only the keys the backup takes. An archived entry under a key left out above, or under a key without the storage prefix, is not written, and the live value stays.

### The archive

`src/backup/backup_archive.ts`. Layout: `manifest.json` (format name, format version, creation time), `local_storage.json` (key to raw string), `indexed_db/<store>.json` (the store's records as JSON), and `blobs/<index>.<extension>` (each Blob found inside a record, stored uncompressed; the record holds a typed reference in its place). Every record is walked completely: JSON values pass, a Blob is externalised, and any other value the structured clone could hold (a `Date`, a `Map`) fails the backup with the record's location, so a new kind of stored value is refused loudly rather than written out mangled. Today the only Blob is the custom style's `image_blob`.

The archive is handed to the browser as an ordinary download named `OTIS_backup_<YYYY-MM-DD>_<HH-mm>.zip` in local time (`src/ui/file_download.ts`). Whether a save dialog appears or the file lands in the downloads folder is the browser's own setting; this is the one download route every browser offers, and no Chromium-only file-system API is used.

### Restore

`src/backup/restore_backup.ts`. The archive is parsed and checked in memory before the person is asked anything, in three steps. An unreadable file — not a zip, no manifest, a manifest naming another format or carrying no backup format version, a missing blob — is refused as not a backup, while an archive naming a backup format version other than the one this build reads is refused on that alone, with both numbers named, since a backup from another generation is a different statement from a file that is no backup; an archive whose set of object stores differs from the live database's is refused as made with a different version of the app, since no upgrade path exists to carry it across (Schema versions and breaking changes); and every archived record then runs through its store's validator, with the four JSON entries (the usage records, the expert worlds, the watch time, the folded categories) through theirs, each selected by its exact key, so a defect inside an otherwise well-formed archive is caught before the overwrite question rather than after it. String entries and unknown prefixed keys pass unvalidated by decision, because storage is enumerated at runtime and an archive legitimately carries entries this build has never heard of. A refusal names the archived record or entry and the field, and since the archive is a zip of text files, the defect can be repaired in an editor and the archive restored in full. A native confirm dialog then names the backup's creation time and states that everything currently stored will be replaced. On confirmation the object stores are cleared and refilled in one transaction across all of them, so the replacement lands whole or not at all; the localStorage keys are replaced only after that transaction has committed; then the page reloads, so every in-memory cache rebuilds from storage and the app comes back at the restored state: past onboarding when the archive carries the onboarding completion flag, and in the restored active conversation.

The restore control (`src/backup/restore_backup_control.ts`) also appears on the Technical configuration page while no trace is stored, so a fresh install can be restored before any API key is entered (`experience/application_flow.md`). A trace is a localStorage key the Backup takes, other than the keys `src/storage/technical_config_storage.ts` owns (`technical_config_storage_keys`), or a record in any object store of the personal data database (`is_any_trace_stored`, `src/backup/trace_check.ts`). The settings of the Technical configuration page are no trace, because the person sets them again in a few clicks; a restore replaces them with the values of the Backup. The check looks for emptiness only and validates nothing, because the existence of the database says nothing: booting an install that holds nothing creates it.
