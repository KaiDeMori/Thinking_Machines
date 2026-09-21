# Data loss prevention — analysis

An audit of every location where the code can destroy a user or a conversation without being asked to.

## Status

Four of the thirteen findings are fixed. Nine are open and unchanged.

| Finding | State |
| --- | --- |
| C1 — the boot sweep destroys the entire user roster | Fixed |
| C2 — deleting one user can delete every user's conversations | Fixed, verified in the browser |
| H1 — every preference write rebuilds the roster from the same degrading read | Fixed |
| H5 — a throwing write callback leaves partial writes to commit | Fixed, verified in the browser |
| H2, H3, H4, M1, M2, M3, L1, L2, L3 | Open |

C1 and H1 are one change, not two, and carry `tsc` and the targeted tests rather than a browser reproduction. The rule the fixes implement is stated in `documentation/platform/data_and_storage.md`, under Unreadable stored data.

Two further items are open and recorded after the findings, outside the numbered set because neither is data loss: cross-user exposure on read, and the C2 failure not being visible on the Users page.

## What counts as data loss here

The audit targets one failure pattern, in three steps:

1. A read of persisted data hits something unexpected — a `JSON.parse` throw, a missing key, a renamed or missing field, a validator rejecting a value, an IndexedDB lookup returning `undefined`.
2. The code swallows the problem and substitutes a default: `null`, `undefined`, `[]`, `{}`, a constant, `?? fallback`, `catch { return [] }`.
3. Execution continues as if the substitute were the truth. A later write persists it, or a deletion decision is computed from it.

Step 3 is where the data is destroyed. Steps 1 and 2 alone cause no loss as long as nothing writes.

Two destructive shapes follow:

- Overwrite — the degraded value is written back over the intact record.
- Sweep by predicate — a deletion decided from a degraded read.

## What is out of scope

- Backup and restore (`src/backup/`), by decision.
- Intentional overwrites: the notebook write, the person-information write, `sort_conversation` writing the sort fields, `tabula_rasa`.

## The standard this audit measures against

Data corruption is not expected. A missing bracket in stored JSON is a serious error with no automatic fix. The required behaviour is therefore not repair and not migration. It is:

- Surface the failure cleanly, naming what could not be read.
- Write nothing on that path.

A silent fallback that keeps the application running is the defect.

## Root cause — ambiguous defaults

Almost every finding reduces to one thing: a read collapses "absent" and "unreadable" into the same value. The write path then treats that value as "absent" and proceeds to seed, rebuild, or sweep.

The application never distinguishes the two states. Nothing in the storage layer can express "this record exists but could not be read, so do not write".

## Risk ranked by storage mechanism

The severity of a tolerant read depends on which storage mechanism underlies it.

1. localStorage holding one JSON blob — highest risk. The whole value is parsed in one step, so one bad byte degrades every record at once, and every write rewrites the whole blob. This covers `thinking_machines.users`, `thinking_machines.session_state.<user_id>`, and `thinking_machines.usage_records`.
2. IndexedDB field dereference — real risk. A record can be present and intact while one field reads as `undefined`, which is exactly what a renamed key produces. `record?.field ?? default` cannot tell this apart from a missing record.
3. IndexedDB record lookup — low risk. `store.get(key)` returns `undefined` only when the key genuinely has no record. It does not parse, so it does not fail the way JSON does.

This ranking is why the user store accounts for most of the findings in this report.

## Findings

Each finding states its precondition. Some require corruption or a schema change. Others can occur today with intact data, which makes them independently actionable.

### C1 — The boot sweep destroys the entire user roster

Severity: critical. Precondition: corruption of one localStorage key. Status: fixed — `read_all_users` now raises instead of substituting `[]`, and `src/main.ts` stops before the sweep and renders the storage failure notice.

`read_all_users` in `src/storage/user_store.ts` is the sole gateway to the user roster, and it swallows every failure:

```ts
export function read_all_users(): Stored_user[] {
  const raw = window.localStorage.getItem(users_storage_key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Stored_user[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
```

`src/main.ts` calls `delete_unnamed_user_records` unconditionally at module top level, before routing and before the first render:

```ts
clear_onboarding_user_id();
delete_unnamed_user_records();
```

That function rebuilds the roster from the degraded read and commits it:

```ts
export function delete_unnamed_user_records(): void {
  write_all_users(read_all_users().filter((user) => user.username !== ""));
}
```

Filtering `[]` yields `[]`. `write_all_users` then executes `setItem(users_storage_key, "[]")`, replacing the intact-but-unparseable original.

Consequences:

- Every user record is destroyed: `username`, `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, `expert_world_ids`, `watch_time_by_world`, `blank_screen_color`, `wide_column`, `prompt_box_maximized`.
- `determine_initial_route` in `src/initial_route.ts` then finds no current user and routes to onboarding, so the application presents itself as a fresh install.
- Every IndexedDB row keyed by those user ids survives physically but becomes unreachable. No interface path can select a user who is no longer in the roster.
- The destruction happens with no user action, no error message, and no trace.

This is the single highest-value repair in the report. The sweep is the only write on this path that fires unattended on every boot.

One detail worth recording, because it is a genuine strength: the predicate is `user.username !== ""`, a strict comparison. A record whose `username` field were renamed reads as `undefined`, and `undefined !== ""` is true, so the record is kept. A field rename alone does not sweep named users. The danger is the blob-level fallback, not the predicate.

### C2 — Deleting one user can delete every user's conversations

Severity: critical. Precondition: a user record whose `user_id` field reads as `undefined`, which a key rename produces. Status: fixed and verified — `delete_user_database_records` validates `user_id` before the database is opened.

`delete_user_database_records` in `src/storage/user_database_deletion.ts` identifies a user's rows through index queries:

```ts
const conversations_request = conversations.index(conversations_by_user_index_name).getAll(user_id);
```

`IDBIndex.getAll` treats an `undefined` query as "no query" and matches every record in the index. The same applies to the two `getAllKeys` calls for categories and custom styles. `user_id` is typed as `string`, but that guarantee is compile-time only. The value originates in `read_all_users`, which casts the parse result with `as Stored_user[]` and validates nothing beyond `Array.isArray`.

Confirmed in the browser against a profile holding three users with two conversations each. A query for one real user id returned that user's two conversations. The same query with `undefined` returned all six, across all three users.

The trigger chain is reachable through the interface. `src/pages/users_page.ts` builds its rows from `read_named_users`, which filters on `username` and never on `user_id`, so a record with no `user_id` is listed normally. Its delete button passes that value straight through:

```ts
await delete_user(user.user_id);
```

The sequencing determines the outcome. In `delete_user_database_records` the three index queries are issued first, with their `onsuccess` handlers already attached. Only afterwards does this line run:

```ts
transaction.objectStore(notebooks_store_name).delete(user_id);
```

`IDBObjectStore.delete` requires a valid key, so `undefined` throws `DataError` synchronously. That throw occurs in the plain body of the `operate` callback, not inside a request event handler, so IndexedDB does not treat it as a reason to abort. In `run_multi_store_write_transaction` the throw escapes before `oncomplete`, `onerror`, and `onabort` are assigned, so it rejects the wrapping promise and leaves the transaction unobserved. The already-queued requests still complete, their handlers still issue their deletes, and the transaction still commits.

Consequences:

- Every conversation, every category, and every custom style belonging to every user is deleted, along with the `tool_results` rows of every turn of those conversations.
- The promise rejects, so the caller reads the operation as failed. The click handler in `src/pages/users_page.ts` awaits without a try/catch, so the rejection surfaces only as an unhandled promise rejection and the page does not re-render.
- `delete_user` never reaches `delete_user_record`, so the one user the person actually chose to delete survives in the roster.

The failure presents as "nothing happened" while the data of every other user is already gone.

Reproduced end to end in the browser. A profile held three users with six conversations and two categories between them. The `user_id` field was removed from one non-current user record. That user remained listed on the Users page after a reload, confirming that `read_named_users` filters on `username` alone. Deleting that user through the interface produced no visible change and one uncaught `DataError` from the `notebooks` delete, exactly at the predicted line. The measured result:

- Conversations fell from six to zero. Only two belonged to the targeted user.
- Categories fell from two to zero.
- The user roster stayed at three. The targeted user survived, because `delete_user` never reached `delete_user_record`.

Every element of the finding is confirmed: the index query matched all users, the deletes committed while the promise rejected, the targeted record survived, and the interface reported nothing.

### H1 — Every preference write rebuilds the roster from the same degrading read

Severity: high. Precondition: corruption of the users key, at any moment during a session. Status: fixed by the same change as C1 — every writer listed below reads through `read_all_users`, so a failed read now refuses the write instead of rebuilding the roster from a substitute.

`update_user_by_id` is the shared write path for all user preferences:

```ts
function update_user_by_id(user_id: string, changes: Partial<Omit<Stored_user, "user_id">>): void {
  const updated = read_all_users().map((user) =>
    user.user_id === user_id ? { ...user, ...changes } : user,
  );
  write_all_users(updated);
}
```

Mapping over `[]` yields `[]`. Any of the following then writes an empty roster:

- `src/pages/user_appearance_page.ts` — username, language, visual representation.
- `src/pages/appearance_controls.ts` — theme, font size, reading font, code font.
- `src/pages/prompt_box.ts` — prompt box maximised state.
- `src/ui/column_width.ts` — wide column toggle.
- `src/thinking_visuals/visuals/blank_screen.ts` — blank screen colour.
- `src/thinking_visuals/panels/world_panels.ts` — expert world membership.
- `src/pages/conversation_page.ts` — accumulated watch time.
- `src/pages/onboarding/language_step.ts` and `src/pages/onboarding/visual_representation_step.ts`.

`append_new_user` has the same shape in the other direction. It writes `[...read_all_users(), user]`, so creating a user against a degraded read leaves exactly one user and discards the rest. `delete_user_record` writes `read_all_users().filter(...)`, so deleting one user against a degraded read deletes all of them, and the `read_named_users()` call immediately after in `delete_user` then finds nothing and clears the current-user pointer.

Watch time deserves separate mention. `add_watch_time` fires whenever a thinking visual is watched, which is frequent and requires no deliberate action, so it materially lengthens the interval during which a corrupt roster can be committed.

### H2 — The send path clears the draft after a write that wrote nothing

Severity: high. Precondition: none. This can occur today with entirely intact data. Status: open.

`mutate_conversations_in_transaction` in `src/storage/conversation_store.ts` guards its write:

```ts
get_request.onsuccess = () => {
  const conversation = get_request.result as Stored_conversation | undefined;
  if (conversation) {
    change(conversation);
    conversations.put(conversation);
  }
  mutate_next();
};
```

When the conversation record is absent, the transaction completes having written nothing and the promise resolves successfully. Nothing distinguishes "written" from "skipped".

`handle_send` in `src/pages/prompt_box.ts` treats that resolution as proof of persistence:

```ts
await append_turn_to_conversation(conversation_id, pending_turn);
prompt_input.value = "";
clear_turn_draft();
```

The text area is emptied and the persisted draft is deleted immediately afterwards. If the append wrote nothing, the person's typed words are destroyed in both places at once, with no error.

The gap is reachable because `persist_if_needed` is a no-op for a resumed conversation. In `src/pages/conversation_session.ts`, `resume_conversation_session` returns:

```ts
async persist_if_needed() {
},
```

A resumed session holds a `Stored_conversation` object captured at page load. If the record is deleted in the meantime — from the shelf in a second tab, or by the user deletion path — the send silently discards the prompt.

### H3 — A model reply is discarded when its turn is not found

Severity: high. Precondition: none. Status: open.

`store_reply_awaiting_reveal`, `store_resolved_failure`, `mark_turn_revealed`, and `record_send_attempt` in `src/storage/conversation_store.ts` all share the same guard:

```ts
const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
if (turn) {
```

`execute_pending_turn` in `src/otis/conversation_turn.ts` treats a successful resolution as a completed store:

```ts
await store_reply_awaiting_reveal(conversation_id, pending_turn.turn_id, {
  messages: turn_messages,
  message_id: outcome.message_id,
});
return { kind: "reply_ready" };
```

If the turn is not found, the reply is dropped. The transcript is a paid-for, unreproducible artefact, so this is a genuine loss rather than an inconvenience. The interface then advances to the reveal state and finds nothing to reveal.

`record_send_attempt` fails in the same way with a different consequence. It returns `0` when the turn is missing, so `attempt_number > max_send_attempts` never holds and the attempt cap silently stops applying.

The guards themselves are correct — they prevent a phantom write. The defect is that the caller cannot tell the difference between a write and a skip.

### H4 — Session state is narrowed on overwrite and removed outright on clear

Severity: high. Precondition: corruption of one per-user localStorage key. Status: open.

`read_session_state` in `src/storage/session_state_store.ts` degrades to `{}`, and `update_current_session_state` writes the mutated object back:

```ts
const state = read_session_state(user_id);
change(state);
if (Object.keys(state).length === 0) {
  window.localStorage.removeItem(session_state_key(user_id));
  return;
}
window.localStorage.setItem(session_state_key(user_id), JSON.stringify(state));
```

Two distinct losses follow:

- Overwrite. `save_turn_draft` sets only `turn_draft` on the `{}` substitute and writes it, discarding `active_conversation_id`, `onboarding_resume_step`, and `folded_category_ids`. Draft autosave runs after one second of idle typing, so this fires quickly and repeatedly.
- Removal. `clear_turn_draft` performs `delete state.turn_draft` against `{}`, which changes nothing, leaves the object empty, and triggers `removeItem`. The entire per-user session state key is deleted, including the fields the degraded read never saw.

The removal branch is the more destructive of the two. Clearing one field erases the whole key.

### H5 — A synchronous throw in a write callback leaves the transaction unobserved and committing

Severity: high. Precondition: any synchronous throw inside an `operate` callback. This is the mechanism that made C2 destructive, and it is not specific to C2. Status: fixed and verified — both helpers attach their handlers before the callback and abort the transaction when it throws.

Both helpers in `src/storage/indexed_db.ts` assign their transaction handlers after invoking the callback:

```ts
const transaction = database.transaction(store_names, "readwrite");
operate(transaction);
transaction.oncomplete = () => resolve();
transaction.onerror = () => reject(transaction.error);
transaction.onabort = () => reject(transaction.error);
```

If `operate` throws, three things follow at once. The promise rejects, because the throw escapes the executor. The three handlers are never attached, so the transaction runs with nothing observing it. And the transaction is never aborted, so every request already queued inside `operate` proceeds and commits.

The caller therefore sees a rejection, which reads as "the operation failed and nothing happened", while the writes issued before the throw land on disk. C2 is one instance. Any future callback that throws part way through — a malformed key, a missing store, a null dereference while building a record — behaves the same way.

The correct pattern already exists in this codebase. `src/backup/persistence_sweep.ts` wraps its callback body and aborts explicitly, with a comment naming this exact hazard: without the abort, the clears issued so far would commit on their own. The two shared helpers do not do this.

Fixing this one place would have contained C2 even with the invalid `user_id` still present.

### M1 — The meeting step seeds an empty string over unreadable person information

Severity: medium. Precondition: a `person_information` record whose `content` field reads as `undefined`, which a key rename produces. Status: open.

`read_person_information` in `src/storage/person_information_store.ts` dereferences a field and collapses two states into one:

```ts
return record?.content ?? null;
```

`null` now means either "no record exists" or "a record exists but its content could not be read". `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts` treats it unconditionally as the first case:

```ts
const person_information = await read_person_information(user_id);
if (person_information === null) {
  await write_person_information(user_id, "");
}
```

`write_person_information` performs a direct `put`, so the record is replaced with `{ user_id, content: "" }`. Otis's accumulated read of the person is destroyed before the person says anything.

This is the cleanest instance of the pattern in the codebase. The read is ambiguous, the write resolves the ambiguity in the destructive direction, and the trigger is a field rename — precisely the scenario this audit was commissioned to find.

### M2 — A second tab sweeps the first tab's onboarding placeholder

Severity: medium. Precondition: none. Two tabs are sufficient. Status: open.

The onboarding pointer lives in sessionStorage and is therefore per tab. The roster lives in localStorage and is shared across tabs. `create_onboarding_user` creates a record with `username: ""`.

The sequence:

1. Tab A begins onboarding. `begin_or_resume_onboarding_user` creates an unnamed placeholder in the shared roster.
2. Tab B is opened or reloaded. Its `main.ts` runs `delete_unnamed_user_records`, which deletes every record with an empty username — including Tab A's placeholder.
3. Tab A reaches the name step and calls `update_onboarding_user({ username })`. `update_user_by_id` finds no matching id, maps over the roster unchanged, and writes it back. The username is never persisted and no error is raised.
4. `promote_onboarding_user_to_current` then runs unconditionally. It never checks that the id still resolves to a record, so it points the shared current-user pointer at an id with no backing record.

Every later onboarding step writes through the same dangling id and silently does nothing. On the next reload the person is returned to the language step as though onboarding had never started.

No named user is destroyed, because the swept record was still unnamed. The loss is the onboarding session's work and the integrity of the current-user pointer.

### M3 — The usage ledger is replaced on the next append

Severity: medium. Precondition: corruption of one localStorage key. Status: open, and deliberately outside the halt rule, since the usage records are not user data.

`append_usage_record` in `src/storage/usage_records_store.ts` is a read-modify-write over one JSON array:

```ts
export function append_usage_record(record: Usage_record): void {
  const records = read_usage_records();
  records.push(record);
  window.localStorage.setItem(usage_records_storage_key, JSON.stringify(records));
}
```

`read_usage_records` degrades to `[]` on a parse failure. The next model response therefore replaces the entire token-usage history with a single record. This fires on essentially every model call, so the interval between corruption and destruction is short.

This is cost and diagnostics data rather than user-authored content, which is why it ranks below the findings above. It is nonetheless a full silent overwrite, and it is included in the backup.

### L1 — Field-level collapse in expert worlds and watch time

Severity: low. Precondition: a user record whose `expert_world_ids` or `watch_time_by_world` field reads as `undefined`. Status: open.

Both reads substitute an empty container:

```ts
export function read_expert_world_ids(): string[] {
  return read_effective_current_user()?.expert_world_ids ?? [];
}

export function read_watch_time_by_world(): Record<string, number> {
  return read_effective_current_user()?.watch_time_by_world ?? {};
}
```

`write_expert_world_membership` and `add_watch_time` compute the next value from that substitute and write it back through `update_effective_current_user`. A field that reads as `undefined` while the record is otherwise intact is therefore replaced by a container holding only the one world just touched. Every other expert world membership and every other world's accumulated watch time is discarded.

The `?.` covers a missing user. The `??` is what covers a missing field, and that is the half that destroys data.

### L2 — The notebook read-modify-write spans two transactions

Severity: low. Precondition: none. Concurrent writes are sufficient. Status: open.

`update_notebook` in `src/storage/notebook_store.ts` reads in one transaction and writes in another:

```ts
const existing = await read_notebook(user_id);
const next = change(existing ?? { user_id, pages: {} });
const database = await open_thinking_machines_database();
try {
  await run_write_transaction(database, notebooks_store_name, (store) => store.put(next));
```

`read_notebook` opens its own read-only transaction and closes the database before the write transaction opens. Two concurrent notebook writes therefore interleave, and the second `put` replaces the whole `pages` object built from a stale read. The first write's page is lost.

This contradicts the documented intent. The comment on `run_write_transaction` states that a get-then-put inside it runs as one atomic read-modify-write, and every other store follows that rule. The notebook performs its get outside.

Within a single conversation turn the tool dispatch awaits each call in sequence, so the realistic trigger is two tabs open on the same user. The correct pattern is already present in `mutate_meeting` and `mutate_conversations_in_transaction`.

### L3 — A failed custom-style load is invisible

Severity: low. No data is lost. Precondition: any failure of the boot-time load. Status: open.

`src/main.ts` starts the load without observing it:

```ts
void load_custom_styles_for_current_user();
```

If it rejects, the in-memory cache stays empty and the shelf renders with no saved styles. Nothing is written, so the records are intact on disk. The hazard is the person's reaction: the interface states, without qualification, that their saved styles do not exist, which invites them to recreate or delete work that is still there.

## Adjacent finding — cross-user exposure on read

Not data loss, so outside this audit's definition, but the same root cause as C2 and recorded here rather than left in a conversation.

Four read functions scope their results by an index query on `user_id`:

- `read_conversations_for_user` and `count_conversations_for_user` in `src/storage/conversation_store.ts`
- `read_categories_for_user` in `src/storage/conversation_category_store.ts`
- `read_custom_styles_for_user` in `src/storage/custom_style_store.ts`

Each passes `user_id` straight to `getAll` or `count`. On an `undefined` id they return every user's records instead of none, for the reason established and measured in C2. Nothing is destroyed, but one person would see another person's conversations on the shelf, and Otis's history read tools would take them into the prompt.

Status: open. The C2 fix does not cover these, because it guards the deletion path only.

## Known gap — the C2 failure is not visible on the Users page

`src/pages/users_page.ts` awaits `delete_user` without a `try`/`catch`, so the error the C2 guard raises reaches the console and nothing else. The interface shows no change at all.

Nothing is destroyed, so "nothing happened" is now an accurate description rather than a false one, but the person is told nothing. Error text is not translated in this project, so closing this needs no catalog work.

Status: open.

## Verified safe

These were read in full and found sound. They are recorded so the next audit does not repeat the work.

- `src/storage/conversation_store.ts` — every mutation is a get-then-put inside one transaction. Missing records are skipped rather than recreated. `delete_conversation` returns early when the record is absent. The findings above concern callers misreading a successful resolution, not the store's own writes.
- `src/storage/meeting_store.ts` — `mutate_meeting` performs its get inside the write transaction and falls back to a fresh record only on a genuine key miss. This is the reference pattern for the codebase.
- `src/storage/conversation_category_store.ts` — get-then-put inside the transaction, guarded, with a direct `put` for creation.
- `src/storage/tool_result_store.ts` — pure writes of fully specified records. No read-modify-write anywhere.
- `src/storage/custom_style_store.ts` — direct puts and deletes by explicit id. No partial record is ever assembled from a prior read.
- `src/storage/technical_config_storage.ts` — the model and effort reads validate against the selectable sets and fall back to the constants in `src/anthropic/anthropic_models.ts`, but no fallback value is ever written back. Every write takes a fresh value from a `change` event in `src/pages/technical_config_page.ts`. Traced through every call site.
- `delete_categories_left_empty` in `src/storage/conversation_store.ts` — the emptied-category rule counts the `by_category` index inside the same transaction that performed the writes, so it always observes the post-write state. `previous_category_ids` is only ever populated from a truthy `category_id`, so a degraded field cannot feed the deletion decision. At worst a category is never reconsidered for cleanup, which leaks rather than destroys.
- `delete_tool_results_of_turns` in `src/storage/conversation_store.ts` — wraps the identifier in `IDBKeyRange.only`, which rejects `undefined` instead of matching everything. This is the same primitive as finding C2, used the safe way, and it fails closed inside a request handler so the transaction aborts.
- `build_username_control` in `src/pages/user_appearance_page.ts` — refuses an empty commit and restores the last committed name. This is a deliberate guard against writing `username: ""`, which would make the record a target of the boot sweep.
- `src/pages/conversation_page.ts` — `prepare_reveal_from_storage`, `reload_to_latest`, and `resume_unfinished_turn` all use `refreshed?.turns ?? []`, but every one of them feeds rendering only. No write descends from those reads.
- `delete_oldest_entries` in `src/diagnostics/browser_log_store.ts` — a bounded first-in-first-out cap driven by a live `count()` inside the same transaction, on the separate diagnostics database. Not a degraded-read sweep.
- `src/storage/indexed_db.ts` — `run_write_transaction` and `run_multi_store_write_transaction` resolve on the transaction and reject on error or abort. An unhandled request error bubbles to the transaction and aborts it, so a failed request inside a write does not resolve as success. Finding C2 is the one path that escapes this, because its throw occurs outside a request handler.

## Deletion inventory

Every site in `src/` that deletes persisted data, excluding `src/backup/`.

| Site | What it deletes | Trigger | Predicate |
| --- | --- | --- | --- |
| `delete_unnamed_user_records` | User records with an empty username | Unconditional, every boot | `user.username !== ""`. Vulnerable — see C1 |
| `delete_user_record` | One user record | Explicit delete, confirmed | `user.user_id !== user_id`. Shares the roster fallback — see H1 |
| `delete_user` | Orchestrates user removal and reassigns the current-user pointer | Explicit delete, confirmed | Id equality; falls back to the first named user or clears the pointer |
| `delete_user_database_records` | All rows of one user across seven stores | `delete_user` | `by_user` index match. Vulnerable — see C2 |
| `delete_conversation` | One conversation, its tool results, and any emptied category | Explicit delete, confirmed, from the shelf | Exact `conversation_id`; `IDBKeyRange.only` for turns; index count of zero for categories |
| `delete_tool_results_of_turns` | Tool-result rows for given turns | `delete_conversation`, `delete_user_database_records` | `IDBKeyRange.only(turn_id)`, exact, fails closed |
| `delete_categories_left_empty` | One category row | `sort_conversation`, `move_conversations`, `delete_conversation` | Index count of zero, restricted to categories just left |
| `delete_custom_style_record` | One custom style | Explicit two-step confirm in the style dialog | Exact `style_id` from the open dialog |
| `delete_notebook_page` | One notebook page | The `notebook_delete_page` tool | Exact title match, confirmed present in a fresh read |
| `delete_session_state` | One per-user session-state key | `delete_user` | Direct key removal |
| `clear_active_conversation_pointer`, `clear_onboarding_resume_step`, `clear_turn_draft` | One session-state field each | Explicit navigation and prompt-box actions | Can remove the whole key — see H4 |
| `clear_onboarding_user_id` | The per-tab onboarding pointer | Every boot, and on promotion | Unconditional |
| `clear_current_user_id` | The current-user pointer | `delete_user`, when no named user remains | Roster is empty after deletion |
| `clear_stored_api_key` | The stored API key | Never called. Dead code | Not applicable |
| `clear_usage_records` | The usage ledger | Console helper only | Unconditional |
| `delete_oldest_entries` | Oldest diagnostics log rows | Every log write above the cap | Bounded count, correct |
| `tabula_rasa` | All of localStorage and every IndexedDB database | Console only, behind a native confirm | Two deliberate actions required. Ships in production builds |

`tabula_rasa` was checked specifically. It is reachable only by typing `otis.tabula_rasa()` into the console and then confirming a native dialog. No interface control, timer, or boot path reaches it. It calls `localStorage.clear()`, so it also removes the API key, which no backup holds.

## Direction for a repair

Superseded. The list below was written before the decision to correct the architecture rather than the findings, and is kept because the individual mechanics are still accurate. The path forward is `data_loss_prevention_the_real_fix.md`, which closes most of these by construction rather than one at a time.

Four findings have since been repaired individually (C1, C2, H1, H5). The rest should wait for the seam, since several would disappear rather than be repaired.

1. Separate "absent" from "unreadable" at the read. A read that fails should not return the same value as a read that found nothing. This single distinction closes C1, M1, M3, H4, and L1.
2. Make a failed read of the roster refuse every write. The users key is the highest-value target because one blob holds every record and every write rewrites all of it. Until the read succeeds, `write_all_users` should not execute at all.
3. Make a skipped write observable. The `if (conversation)` and `if (turn)` guards are correct in themselves, but the callers cannot distinguish a write from a skip. Returning that outcome closes H2 and H3, and is the only change that addresses a loss reachable today with intact data.
4. Abort the transaction when a write callback throws. Wrapping the `operate` call in the two helpers in `src/storage/indexed_db.ts`, and calling `transaction.abort()` before rejecting, closes H5 and contains C2 at the same time. `src/backup/persistence_sweep.ts` already does exactly this. This is the highest leverage single change in the list, because it converts a whole class of partial writes into clean, total failures.
5. Validate `user_id` before it reaches an index query, or wrap it in `IDBKeyRange.only` as `delete_tool_results_of_turns` already does. Either closes C2 at its source rather than containing it.
6. Move the notebook's get inside its write transaction, matching `mutate_meeting`. This closes L2.
7. Reconsider running an unattended destructive sweep before the first render. C1 is severe mainly because `delete_unnamed_user_records` fires on every boot with no user present to see a failure. Deferring it until a read has demonstrably succeeded removes the unattended path entirely.
