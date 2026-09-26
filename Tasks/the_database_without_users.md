# The database without users

The specification is the step "The database without users" in `Milestones/one_install_one_person.milestone.md`, read together with that file's chapters Terminology, Facts, Decisions, and Out of scope. The step carries out the Decisions under "The database". This plan describes the code before the change and names every change the step makes.

## Design

### Overview

After this step, no record, key, or index of the personal data database `otis_dio_personal_data` refers to a user, no function of its stores takes a user id, and no caller passes one:

- `conversations`, `conversation_categories`, and `custom_styles` lose the field `user_id` and the index `by_user`. `conversations` also loses the index `by_created_at`.
- `notebooks` and `person_information` are single-record stores. Their records carry `notebook_id` and `person_information_id`, each field with one allowed value, and each field is its store's key path.
- `meetings` is keyed by `meeting_kind`.
- The collection reads read a whole store through the new seam operation `read_all_records`, and the history intent's check counts a whole store through the new `count_records`.
- `src/storage/user_database_deletion.ts` and `src/thinking_visuals/custom_style_user.ts` are deleted.
- `Otis_user_context` becomes `Recall_context` and loses `language_hint`, which the two turn runners read themselves.

The guards that act on the absence of a current user keep their check; only the passing of the id goes (The guards, below). The roster, `current_user_id`, `onboarding_user_id`, and every other part of the removed user outside the database stay until the step "Onboarding without users".

`database_version` stays `1`. Its line, including its comment, is not touched.

In the code blocks of this plan, a comment in parentheses, such as `// (comment from Comment texts)`, stands for text that Comment texts gives or that the code keeps. It is never written literally.

### The schema

`src/storage/indexed_db.ts`.

Deleted constants: `conversations_created_at_index_name`, `conversations_by_user_index_name`, `conversation_categories_by_user_index_name`, and `custom_styles_by_user_index_name`. Every other store name and index name constant stays.

`create_object_stores` after the step. The comment above the function and the comment above the `by_category` index stay as they are:

```ts
function create_object_stores(database: IDBDatabase): void {
  if (!database.objectStoreNames.contains(conversations_store_name)) {
    const conversations = database.createObjectStore(conversations_store_name, { keyPath: "conversation_id" });
    // A conversation without a category carries no category_id and is absent from this index, so it holds exactly the conversations with a category and a count on it tells whether a category is empty.
    conversations.createIndex(conversations_by_category_index_name, "category_id");
  }
  if (!database.objectStoreNames.contains(conversation_categories_store_name)) {
    database.createObjectStore(conversation_categories_store_name, { keyPath: "category_id" });
  }
  if (!database.objectStoreNames.contains(notebooks_store_name)) {
    database.createObjectStore(notebooks_store_name, { keyPath: "notebook_id" });
  }
  if (!database.objectStoreNames.contains(person_information_store_name)) {
    database.createObjectStore(person_information_store_name, { keyPath: "person_information_id" });
  }
  if (!database.objectStoreNames.contains(meetings_store_name)) {
    database.createObjectStore(meetings_store_name, { keyPath: "meeting_kind" });
  }
  if (!database.objectStoreNames.contains(custom_styles_store_name)) {
    database.createObjectStore(custom_styles_store_name, { keyPath: "style_id" });
  }
  if (!database.objectStoreNames.contains(tool_results_store_name)) {
    const tool_results = database.createObjectStore(tool_results_store_name, {
      keyPath: ["turn_id", "tool_use_id"],
    });
    tool_results.createIndex(tool_results_by_turn_index_name, "turn_id");
  }
}
```

A store without an index is created without a local variable, because `tsconfig.json` sets `noUnusedLocals`.

### The storage seam

`src/storage/seam/database_seam.ts`.

New on `Storage_transaction_handle`: `get_all_records`, placed after `get_record`, and `count_records`, placed before `count_records_by_index_key`:

```ts
  get_all_records<Record_type>(parts: {
    store_name: string;
    validate: Record_validator<Record_type>;
    receive_records: (records: Record_type[]) => void;
  }): void;

  count_records(parts: { store_name: string; receive_count: (count: number) => void }): void;
```

Their implementations in `create_transaction_handle`, in the same positions:

```ts
    get_all_records(parts) {
      const location = all_records_location(parts.store_name);
      const request = transaction.objectStore(parts.store_name).getAll();
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          const raw_records = request.result as unknown[];
          const records = raw_records.map((raw_record) => validate_or_report(location, raw_record, parts.validate));
          parts.receive_records(records);
        });
    },

    count_records(parts) {
      const request = transaction.objectStore(parts.store_name).count();
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          parts.receive_count(request.result);
        });
    },
```

New private helper, placed after `record_location`:

```ts
function all_records_location(store_name: string): string {
  return `a record in store "${store_name}"`;
}
```

New standalone operations, placed after `read_record`. Each is one call of `run_transaction` in `readonly` mode with a one-store handle, like `read_record`:

```ts
export async function read_all_records<Record_type>(parts: {
  store_name: string;
  validate: Record_validator<Record_type>;
}): Promise<Record_type[]> {
  let result: Record_type[] = [];
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readonly",
    operate: (handle) => {
      handle.get_all_records({
        store_name: parts.store_name,
        validate: parts.validate,
        receive_records: (records) => {
          result = records;
        },
      });
    },
  });
  return result;
}

export async function count_records(parts: { store_name: string }): Promise<number> {
  let result = 0;
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readonly",
    operate: (handle) => {
      handle.count_records({
        store_name: parts.store_name,
        receive_count: (count) => {
          result = count;
        },
      });
    },
  });
  return result;
}
```

Behaviour:

- `read_all_records` answers every record of the store, each validated, in ascending primary-key order, and `[]` for an empty store. One record that fails its validator fails the whole read: `validate_or_report` reports a `Storage_failure` at `a record in store "<store_name>", field "<field path>"`, the registered handler halts the application, and the read rejects with that failure.
- `count_records` answers the number of records in the store. It reads no record value and validates nothing.
- Neither operation takes a key, so neither calls `assert_usable_storage_key` or `index_key_range`.

Deleted from the module:

- The standalone `read_records_by_index_key` and the standalone `count_records_by_index_key`. The handle operations `get_records_by_index_key`, `get_primary_keys_by_index_key`, and `count_records_by_index_key` stay, with their callers in `src/storage/tool_result_store.ts` and `src/storage/conversation_store.ts`.
- `delete_records_with_key_prefix`, from `Storage_transaction_handle` and from `create_transaction_handle`, together with the comment inside its implementation, and the private `prefix_location`.

The comment above `assert_usable_storage_key` stays. The comment above `run_transaction` stays; the two new standalone operations keep the rule it states.

### The conversation store

`src/storage/conversation_store.ts`.

```ts
export interface Stored_conversation {
  conversation_id: string;
  intent_id: string;
  created_at: string;
  // (the existing comment on conversation_opening)
  conversation_opening: Message_param;
  turns: Stored_turn[];
  // (the existing comment on the sort fields)
  title?: string;
  summary?: string;
  category_id?: string;
  sorted_at?: string;
}
```

- `validate_stored_conversation` loses the line that builds `user_id`. Nothing else in it changes. A stored record that still carries `user_id` validates, and the validated record lacks it, as for every constructing validator.
- `create_conversation(parts: { conversation_id: string; intent_id: string; conversation_opening: Message_param }): Promise<Stored_conversation>` builds the record without `user_id`.
- `read_conversations_for_user(user_id: string)` becomes `read_all_conversations(): Promise<Stored_conversation[]>`, with the comment from Comment texts:

```ts
export async function read_all_conversations(): Promise<Stored_conversation[]> {
  const conversations = await read_all_records({
    store_name: conversations_store_name,
    validate: validate_stored_conversation,
  });
  return conversations.sort(compare_by_created_at);
}
```

- `count_conversations_for_user(user_id: string)` becomes:

```ts
export async function count_conversations(): Promise<number> {
  return count_records({ store_name: conversations_store_name });
}
```

- Imports: `conversations_by_user_index_name` goes from the import of `./indexed_db`; `count_records_by_index_key` and `read_records_by_index_key` go from the import of `./seam/database_seam`, and `count_records` and `read_all_records` come in.

Unchanged: `Stored_turn`, `Stored_reply_status`, `Sort_fields`, `validate_stored_reply_status`, `validate_stored_turn`, `Conversation_absent_error`, `Turn_absent_error`, `compare_by_created_at`, `read_conversation_by_id`, `read_active_conversation`, `update_conversation_intent`, `append_turn_step`, `mark_turn_revealed`, `sort_conversation_step`, `sort_conversation`, `move_conversations_step`, `move_conversations`, `delete_conversation`, `remove_awaiting_reply_turns`, `delete_categories_left_empty`, and `delete_tool_results_of_turns`, which stays exported.

### The conversation category store

`src/storage/conversation_category_store.ts`.

```ts
export interface Stored_conversation_category {
  category_id: string;
  name: string;
  created_at: string;
}
```

- `validate_stored_conversation_category` loses the line that builds `user_id`.
- `read_categories_for_user(user_id: string)` becomes `read_all_categories(): Promise<Stored_conversation_category[]>`. It reads `read_all_records({ store_name: conversation_categories_store_name, validate: validate_stored_conversation_category })` and answers the records sorted with `compare_by_created_at`. Its comment `// Creation order, oldest first.` stays.
- `build_category_record(name: string): Stored_conversation_category` answers `{ category_id: crypto.randomUUID(), name: normalise_category_name(name), created_at: new Date().toISOString() }`.
- `create_category(name: string): Promise<Stored_conversation_category>` builds its record with `build_category_record(name)`. Its comment changes as in Comment texts.
- Imports: `conversation_categories_by_user_index_name` goes from the import of `./indexed_db`; `read_records_by_index_key` goes from the import of `./seam/database_seam`, and `read_all_records` comes in.

Unchanged: `Category_absent_error`, `put_category_step`, `rename_category_step`, `rename_category`, `find_category_by_name`, `normalise_category_name`, and the comment above `Stored_conversation_category`.

Category names are unique across the store under the matching rule, which the callers apply as before.

### The notebook store

`src/storage/notebook_store.ts`. The store holds at most one record.

```ts
export type Notebook_id = "notebook";

// (comment from Comment texts)
export const single_notebook_id: Notebook_id = "notebook";

export interface Stored_notebook {
  notebook_id: Notebook_id;
  pages: Record<string, string>;
}
```

`validate_stored_notebook` builds `notebook_id` first, then `pages` as before:

```ts
    notebook_id: expect_one_of(record.notebook_id, [single_notebook_id], join_field_path(field_path_prefix, "notebook_id")),
```

Functions:

- `read_notebook(): Promise<Stored_notebook | null>` answers `read_record({ store_name: notebooks_store_name, key: single_notebook_id, validate: validate_stored_notebook })`.
- `write_notebook_page_step(page_title: string, markdown: string): Storage_transaction_step`.
- `delete_notebook_page_step(page_title: string): Storage_transaction_step`.
- `write_notebook_page(page_title: string, markdown: string): Promise<void>`.
- `delete_notebook_page(page_title: string): Promise<void>`.

Both steps call `handle.mutate_record<Stored_notebook>` with `key: single_notebook_id` and `create: () => ({ notebook_id: single_notebook_id, pages: {} })`. Their `change` and `receive_outcome` callbacks are unchanged. The comment above `write_notebook_page_step` changes as in Comment texts.

Behaviour: a record whose `notebook_id` is anything other than `"notebook"`, or absent, fails `validate_stored_notebook` at the field `notebook_id`, on every read and write through the seam and in the restore. A record written before this step carries `user_id` and no `notebook_id`, so it fails the same way.

Imports from `./seam/record_validation`: `expect_non_empty_string` goes and `expect_one_of` comes in.

### The person information store

`src/storage/person_information_store.ts`. The store holds at most one record.

```ts
export type Person_information_id = "person_information";

// (comment from Comment texts)
export const single_person_information_id: Person_information_id = "person_information";

export interface Stored_person_information {
  person_information_id: Person_information_id;
  content: string;
}
```

`validate_stored_person_information` builds:

```ts
    person_information_id: expect_one_of(
      record.person_information_id,
      [single_person_information_id],
      join_field_path(field_path_prefix, "person_information_id"),
    ),
    content: expect_string(record.content, join_field_path(field_path_prefix, "content")),
```

Functions:

- `read_person_information(): Promise<string | null>` reads the key `single_person_information_id` and answers the record's `content`, or `null` when no record exists.
- `write_person_information_step(content: string): Storage_transaction_step` puts `{ person_information_id: single_person_information_id, content }`.
- `write_person_information(content: string): Promise<void>` runs that step as a one-step transaction.

Imports from `./seam/record_validation`: `expect_non_empty_string` goes and `expect_one_of` comes in. `person_information_heading` is unchanged.

### The meeting store

`src/storage/meeting_store.ts`.

```ts
export interface Stored_meeting {
  meeting_kind: Meeting_kind;
  wrapped: boolean;
  created_at: string;
  turns: Stored_meeting_turn[];
}
```

- `validate_stored_meeting` loses the line that builds `user_id`.
- `read_meeting(meeting_kind: Meeting_kind): Promise<Stored_meeting | null>` reads the key `meeting_kind`.
- The private `build_meeting_record(meeting_kind: Meeting_kind): Stored_meeting` answers `{ meeting_kind, wrapped: false, created_at: new Date().toISOString(), turns: [] }`.
- `append_meeting_turn_step(parts: { meeting_kind: Meeting_kind; turn: Complete_meeting_turn; closes_meeting: boolean }): Storage_transaction_step` calls `handle.mutate_record<Stored_meeting>` with `key: parts.meeting_kind` and `create: () => build_meeting_record(parts.meeting_kind)`. Its `change` and `receive_outcome` are unchanged.

Unchanged: `Meeting_kind`, `meeting_kinds`, `Stored_meeting_turn`, `Complete_meeting_turn`, `build_meeting_turn_record`, `validate_stored_meeting_turn`, `is_meeting_wrapped`, and every comment in the file.

### The custom style store

`src/storage/custom_style_store.ts`.

- `Stored_custom_style` loses `user_id`. Its doc comments stay.
- `build_custom_style_record(parts: { style_id: string; world_id: string; display_name: string; hotkey: string | undefined; created_at: string; image_blob: Blob; settings: object }): Stored_custom_style` builds the record without `user_id`; the rest of its body is unchanged.
- `validate_stored_custom_style` loses the line that builds `user_id`.
- `read_custom_styles_for_user(user_id: string)` becomes `read_all_custom_styles(): Promise<Stored_custom_style[]>`, which answers `read_all_records({ store_name: custom_styles_store_name, validate: validate_stored_custom_style })`. The records arrive in primary-key order; the cache orders them by `created_at` where the order matters.
- Imports: `custom_styles_by_user_index_name` goes from the import of `./indexed_db`; `read_records_by_index_key` goes from the import of `./seam/database_seam`, and `read_all_records` comes in.

Unchanged: `mint_style_id`, `put_custom_style`, and `delete_custom_style_record`.

### The unwrapped-meeting discard

`src/storage/unwrapped_meeting_discard.ts`:

```ts
import { meetings_store_name, notebooks_store_name, person_information_store_name } from "./indexed_db";
import { is_meeting_wrapped, validate_stored_meeting, type Meeting_kind, type Stored_meeting } from "./meeting_store";
import { single_notebook_id } from "./notebook_store";
import { single_person_information_id } from "./person_information_store";
import { run_storage_transaction } from "./seam/database_seam";

// (unwrapped_meeting_discard_store_names unchanged)

// (comment from Comment texts)
export async function discard_unwrapped_meeting(meeting_kind: Meeting_kind): Promise<Stored_meeting | null> {
  let surviving_meeting: Stored_meeting | null = null;
  await run_storage_transaction({
    store_names: unwrapped_meeting_discard_store_names,
    operate: (handle) => {
      handle.get_record({
        store_name: meetings_store_name,
        key: meeting_kind,
        validate: validate_stored_meeting,
        receive_record: (record) => {
          if (record === null) return;
          if (is_meeting_wrapped(record)) {
            surviving_meeting = record;
            return;
          }
          handle.delete_record({ store_name: notebooks_store_name, key: single_notebook_id });
          handle.delete_record({ store_name: person_information_store_name, key: single_person_information_id });
          handle.delete_record({ store_name: meetings_store_name, key: meeting_kind });
        },
      });
    },
  });
  return surviving_meeting;
}
```

The meeting record is deleted by its key. The comment about the prefix delete's precondition goes with the prefix delete.

### The turn commits

- `commit_meeting_turn` (`src/storage/meeting_turn_commit.ts`) takes `parts: { meeting_kind: Meeting_kind; turn: Complete_meeting_turn; closes_meeting: boolean; staged_steps: readonly Storage_transaction_step[] }` and passes `{ meeting_kind: parts.meeting_kind, turn: parts.turn, closes_meeting: parts.closes_meeting }` to `append_meeting_turn_step`. The store names, the step order, and the doc comment are unchanged.
- `commit_conversation_turn` (`src/storage/conversation_turn_commit.ts`) is unchanged. It takes no user id, and the staged steps it replays come from the write set, which carries none after this step.

### The user database deletion

- `src/storage/user_database_deletion.ts` is deleted, with `user_database_store_names` and `delete_user_database_records`.
- `delete_user` (`src/storage/user_deletion.ts`): the import of `delete_user_database_records` and the line `await delete_user_database_records(user_id);` go. Nothing else in the file changes; `delete_user` keeps `async`, its parameter, and its current-user handling, which belong to the step "Onboarding without users". It deletes no record of the database.

### The turn write set

`src/otis/turn_write_set.ts`:

```ts
type Staged_turn_write =
  | { kind: "notebook_write"; page_title: string; content: string }
  | { kind: "notebook_delete"; page_title: string }
  | { kind: "person_information"; content: string }
  | { kind: "history"; write: Staged_history_write };

export interface Turn_write_set extends Otis_tool_storage {
  read_history_snapshot(active_conversation_id: string): Promise<Conversation_history_snapshot>;
  stage_history_effect(effect: Conversation_history_write_effect): void;
  staged_steps(): Storage_transaction_step[];
}
```

Inside `create_turn_write_set`:

- `read_notebook_pages(): Promise<Record<string, string>>` copies `await direct_otis_tool_storage.read_notebook_pages()` and applies every staged `notebook_write` and `notebook_delete` in staging order, as before, without a user id comparison.
- `apply_notebook_effect(effect: Notebook_effect): Promise<void>` pushes `{ kind: "notebook_write", page_title: effect.page_title, content: effect.content }` or `{ kind: "notebook_delete", page_title: effect.page_title }`, and nothing for `none`.
- `write_person_information(content: string): Promise<void>` pushes `{ kind: "person_information", content }`.
- `read_history_snapshot(active_conversation_id: string)` reads `read_conversation_history_snapshot(active_conversation_id)` and applies `apply_staged_history_writes` with the staged history writes, as before.
- The inner `stage_category_target(target: Category_target): string` builds a new category with `build_category_record(target.name)`.
- `stage_history_effect(effect: Conversation_history_write_effect): void` calls `stage_category_target(effect.category)` in its `sort` and `move` cases; everything else in it is unchanged.
- `staged_steps()` maps `notebook_write` to `write_notebook_page_step(write.page_title, write.content)`, `notebook_delete` to `delete_notebook_page_step(write.page_title)`, `person_information` to `write_person_information_step(write.content)`, and `history` to `to_storage_step(write.write)`.

Every comment in the file stays.

### The tool storage and the tool bundles

`src/otis/otis_tool_storage.ts`:

```ts
export interface Otis_tool_storage {
  read_notebook_pages(): Promise<Record<string, string>>;
  apply_notebook_effect(effect: Notebook_effect): Promise<void>;
  write_person_information(content: string): Promise<void>;
}
```

`direct_otis_tool_storage`: `read_notebook_pages()` answers `(await read_notebook())?.pages ?? {}` in the existing two-line form; `apply_notebook_effect(effect)` calls `write_notebook_page(effect.page_title, effect.content)` or `delete_notebook_page(effect.page_title)`, and returns for `none`; `write_person_information(content)` calls `put_person_information(content)`. The comment above the interface stays.

`src/otis/notebook_tools.ts`:

```ts
export function create_notebook_dispatch(tool_storage: Otis_tool_storage): Tool_dispatch {
  return async (tool_use) => {
    const pages = await tool_storage.read_notebook_pages();
    const { result, effect } = evaluate_notebook_tool(pages, tool_use);
    if (effect.kind !== "none") await tool_storage.apply_notebook_effect(effect);
    return result;
  };
}

export function notebook_tool_bundle(tool_storage: Otis_tool_storage): Tool_bundle {
  return { tools: notebook_tools, dispatch: create_notebook_dispatch(tool_storage) };
}
```

`src/otis/person_information_tool.ts`: `create_person_information_dispatch(tool_storage: Otis_tool_storage): Tool_dispatch` calls `tool_storage.write_person_information(effect.content)` for a `write` effect; `person_information_tool_bundle(tool_storage: Otis_tool_storage): Tool_bundle` passes `tool_storage` on. Everything else is unchanged.

`src/otis/tool_composition.ts`:

```ts
export function otis_tool_bundles(tool_storage: Otis_tool_storage): Tool_bundle[] {
  return [notebook_tool_bundle(tool_storage), person_information_tool_bundle(tool_storage)];
}
```

### The conversation history: snapshot, tools, and sort flow

`src/conversation_history/conversation_history_snapshot.ts`, with the comment from Comment texts above `Conversation_history_snapshot`:

```ts
export async function read_conversation_history_snapshot(
  active_conversation_id: string,
): Promise<Conversation_history_snapshot> {
  const [conversations, categories] = await Promise.all([read_all_conversations(), read_all_categories()]);
  return { conversations, categories, active_conversation_id };
}
```

`src/conversation_history/conversation_history_read_tools.ts`:

- `create_conversation_history_read_dispatch(active_conversation_id: string, write_set: Turn_write_set): Tool_dispatch` evaluates over `await write_set.read_history_snapshot(active_conversation_id)`.
- `conversation_history_read_tool_bundle(active_conversation_id: string, write_set: Turn_write_set): Tool_bundle` passes both on.

`src/conversation_history/conversation_history_write_tools.ts`:

- `create_conversation_history_write_dispatch(active_conversation_id: string, write_set: Turn_write_set): Tool_dispatch` reads `await write_set.read_history_snapshot(active_conversation_id)` and, for an effect other than `none`, calls `write_set.stage_history_effect(effect)`. The rest of its body is unchanged.
- `conversation_history_write_tool_bundle(active_conversation_id: string, write_set: Turn_write_set): Tool_bundle` passes both on.

`src/conversation_history/sort_conversation_flow.ts`:

- `run_sort_conversation_flow` reads `const categories = await read_all_categories();` and creates a new category with `create_category(result.category.name)`. It reads no field of the conversation record for a user.
- `request_proposal_for` reads `Promise.all([read_all_conversations(), read_all_categories()])`. Everything else in it is unchanged.
- Imports: `read_all_categories` replaces `read_categories_for_user`; `read_all_conversations` replaces `read_conversations_for_user`.

The dialog receives every stored category, and the proposal call receives every stored conversation and category.

### The recall context

`src/otis/otis_user_context.ts` is replaced by `src/otis/recall_context.ts`, named after the interface it holds; `src/otis/otis_user_context.ts` is deleted. The new module:

```ts
import { read_current_user } from "../storage/user_store";
import { read_notebook, type Stored_notebook } from "../storage/notebook_store";
import { read_person_information } from "../storage/person_information_store";

export interface Recall_context {
  person_information: string | null;
  notebook_page_titles: string[] | null;
}

export async function build_recall_context(): Promise<Recall_context> {
  if (!read_current_user()) return assemble_recall_context(null, null);
  const [notebook, person_information] = await Promise.all([read_notebook(), read_person_information()]);
  return assemble_recall_context(person_information, notebook);
}

export function assemble_recall_context(
  person_information: string | null,
  notebook: Stored_notebook | null,
): Recall_context {
  const page_titles = notebook ? Object.keys(notebook.pages) : [];
  return {
    person_information,
    notebook_page_titles: page_titles.length > 0 ? page_titles : null,
  };
}
```

Renamed: `Otis_user_context` to `Recall_context`, `build_user_context_for_current_user` to `build_recall_context`, and `assemble_user_context` to `assemble_recall_context`, whose parameter `language_hint` goes. The imports of `read_language` and `language_hint_for_locale` go from this module.

`src/otis/recall_message.ts`: the type import becomes `import type { Recall_context } from "./recall_context";`, and `render_recall_message(recall_context: Recall_context): Message_param | null` reads `recall_context.notebook_page_titles` and `recall_context.person_information`. Its output is unchanged.

The two call sites that read the language hint, each through `language_hint_for_locale(read_language())` in the `language_hint` option of `run_otis_turn`:

- `run_conversation_turn` (`src/otis/conversation_turn.ts`), in the branch that calls `run_otis_turn`.
- `submit_new_turn` in `initialize_meet_otis_step` (`src/pages/onboarding/meet_otis_step.ts`).

Each imports `language_hint_for_locale` from `src/localisation/language_hint.ts` and `read_language` from `src/storage/preference_store.ts`. The local variable `user_context` in both becomes `recall_context`:

```ts
      const recall_context = await build_recall_context();
      recall_message = recall_message_to_append(render_recall_message(recall_context), replayed_turns);
      outcome = await run_otis_turn({
        api_key: parts.api_key,
        prose_layers: build_prose_layers(parts.intent),
        language_hint: language_hint_for_locale(read_language()),
        // (the remaining options unchanged)
      });
```

In `submit_new_turn` the same two lines precede its `run_otis_turn` call, whose `recall_message` is its own `const`, and its option reads `language_hint: language_hint_for_locale(read_language())`.

### The conversation turn

`src/otis/conversation_turn.ts`:

- `start_conversation_turn(parts: { api_key: string; conversation_id: string; intent: Available_intent; user_prompt: string }): void` and the private `run_conversation_turn` with the same `parts` type: `user_id` goes from both.
- The tool bundles of `run_conversation_turn`: `...otis_tool_bundles(write_set)`, `conversation_history_read_tool_bundle(parts.conversation_id, write_set)`, and, on the `talked_about` intent, `conversation_history_write_tool_bundle(parts.conversation_id, write_set)`. The other bundles are unchanged.
- The recall context and the language hint as in The recall context.
- The guard `if (!read_current_user()) { return { kind: "could_not_complete", detail: "No current user for this turn." }; }` stays as it is.

### The meet-Otis step

`initialize_meet_otis_step` (`src/pages/onboarding/meet_otis_step.ts`):

- The branch without a current user stays as it is: `const current_user = read_current_user(); if (!current_user) { ...; return; }`. `current_user` is then read only by that check.
- `const user_id = current_user.user_id;` goes.
- The load reads `await discard_unwrapped_meeting(meet_otis_meeting_kind)`, then `await read_person_information()`, and writes `await write_person_information("")` when that answered `null`. The comment `// The discard removes the person information, so the empty creation runs after it.` stays.
- `submit_new_turn` composes `[...otis_tool_bundles(write_set), realm_tool_bundle, end_meeting_bundle]`, reads the recall context and the language hint as in The recall context, and commits with `commit_meeting_turn({ meeting_kind: meet_otis_meeting_kind, turn: complete_turn, closes_meeting, staged_steps: write_set.staged_steps() })`.
- Imports: `build_recall_context` from `../../otis/recall_context` replaces `build_user_context_for_current_user`; `language_hint_for_locale` from `../../localisation/language_hint` and `read_language` from `../../storage/preference_store` come in.
- The alt text of the scene stays; the step "Onboarding without users" changes it.

### The custom styles cache and controller

`src/thinking_visuals/custom_styles.ts`:

- `load_custom_styles_for_user(user_id: string)` and `load_custom_styles_for_current_user()` become one function:

```ts
export async function load_custom_styles(): Promise<void> {
  const records = await read_all_custom_styles();
  for (const item of items) revoke_object_url(item.image_url);
  items = records.map((record) => ({ record, image_url: make_object_url(record.image_blob) }));
  notify();
}
```

- `save_new_custom_style(parts: { world_id: string; display_name: string; hotkey: string | undefined; settings: object; image_blob: Blob }): Promise<Custom_style_entry>` builds its record without `user_id`.
- `update_custom_style` builds `next_record` without `user_id`; nothing else in it changes.
- Imports: `read_all_custom_styles` replaces `read_custom_styles_for_user`; the import of `resolve_custom_style_user_id` goes.
- The comments change as in Comment texts.

`src/thinking_visuals/custom_style_controller.ts`: `begin_save_new` calls `save_new_custom_style({ world_id, display_name: result.display_name, hotkey: result.hotkey, settings, image_blob: result.image_blob })`; the import of `resolve_custom_style_user_id` goes.

`src/thinking_visuals/custom_style_user.ts` is deleted, with `gallery_user_id` and `resolve_custom_style_user_id`.

The callers of the former `load_custom_styles_for_current_user` import and call `load_custom_styles`: `src/main.ts` (`void load_custom_styles();` in the boot `try` block), `src/pages/users_page.ts` (both calls in `build_user_row`), and `src/pages/onboarding/name_step.ts` (in the forward step). In `build_user_row`, the three-line comment above the call in the delete handler is deleted, because it describes a cache keyed by the current user and a fallback to the gallery id. Nothing else in these three files changes.

Booting an install that holds nothing still creates the personal data database: `src/main.ts` calls `load_custom_styles`, which reads `custom_styles` through `read_all_records`.

A style saved in the dev gallery (`src/dev/thinking_visuals_gallery.html`) is written to the one `custom_styles` store, so it shows on the app's shelf on the same HTTP origin.

### Home, Conversation start, the session, the prompt box, and the title and category line

- `render_home` (`src/pages/home_page.ts`) reads `Promise.all([read_all_conversations(), read_all_categories()])`. Its guard stays as it is. Imports: `read_all_categories` replaces `read_categories_for_user`, and `read_all_conversations` replaces `read_conversations_for_user`.
- `render_conversation_start` (`src/pages/conversation_start_page.ts`): `const current_user_id = current_user.user_id;` goes, and the intent button calls `begin_new_conversation_session(intent)`. Its guard stays as it is.
- `begin_new_conversation_session(intent: Available_intent): Conversation_session` (`src/pages/conversation_session.ts`): `persist_if_needed` calls `create_conversation({ conversation_id, intent_id: current_intent.intent_id, conversation_opening: render_conversation_opening() })`. `resume_conversation_session` is unchanged.
- `handle_send` in `create_prompt_box` (`src/pages/prompt_box.ts`): the two lines `const user_id = read_current_user_id();` and `if (!user_id) return;` become the one line `if (!read_current_user_id()) return;`, and the call of `start_conversation_turn` loses `user_id`.
- `show_title_and_category` in `create_conversation_title_and_category` (`src/pages/conversation_title_and_category.ts`) finds the category in `await read_all_categories()`. The import of `read_all_categories` replaces `read_categories_for_user`; the comment changes as in Comment texts.

### The earned history intent and the listener taste

`src/otis/dynamic_intents.ts`:

```ts
export async function has_any_conversation(
  read_conversation_count: () => Promise<number> = count_conversations,
): Promise<boolean> {
  if (!read_current_user_id()) return false;
  return (await read_conversation_count()) > 0;
}
```

The parameter `count_conversations` is renamed `read_conversation_count`, because a parameter named like the store function it defaults to would reference itself. The import of `count_conversations` replaces `count_conversations_for_user`.

`read_listener_taste` (`src/thinking_visuals/thinking_visual_content.ts`):

```ts
export async function read_listener_taste(): Promise<string> {
  if (!read_current_user_id()) return "";
  const [person_information, notebook] = await Promise.all([read_person_information(), read_notebook()]);
  // (the rest of the body unchanged)
}
```

### The dev console helpers

`src/dev/conversation_history_console_helper.ts`, `list_conversations`, with the comment from Comment texts:

```ts
async function list_conversations(): Promise<void> {
  if (!read_current_user_id()) {
    console.log("No current user.");
    return;
  }
  const [conversations, categories] = await Promise.all([read_all_conversations(), read_all_categories()]);
  // (the rest of the body unchanged)
}
```

`src/dev/notebook_dump_console_helper.ts`: `username_by_user_id` and `owner_of` are deleted, with the owner in the output. The raw reads with `getAll()` stay.

- `dump_notebook` keeps its structure: the two raw reads, the two messages for an empty store, `` `No '${person_information_heading}' stored yet.` `` and `"No notebooks stored yet."`, and the two loops over the records the raw reads answer. The loops call `log_person_information(record)` and `log_notebook(notebook)`; the argument `owner_of` goes.
- `log_person_information(record: Stored_person_information): void` calls `` console.log(`══ ${person_information_heading} ══`, record.content || "(empty)") ``.
- `log_notebook(notebook: Stored_notebook): void` calls `console.log("══ notebook ══", { page_count: Object.keys(notebook.pages).length }, notebook.pages)`.
- The import of `read_named_users` goes.

`src/dev/meeting_dump_console_helper.ts`: `username_by_user_id` and the owner are deleted. The raw read with `getAll()` stays.

- The header in `format_all_meetings` is `` `══ ${meeting.meeting_kind} — ${meeting.turns.length} turn(s), ${wrap_state} ══` ``.
- The import of `read_named_users` goes.

### The guards

Each guard that acts on the absence of a current user keeps its check and answers exactly what it answered before. Only the reading or passing of the id changes:

- `render_home` (`src/pages/home_page.ts`): `const current_user = read_current_user(); if (!current_user) { navigate({ name: "onboarding", step: "language" }); return; }` stays as it is.
- `render_conversation_start` (`src/pages/conversation_start_page.ts`): its check stays as it is.
- `render_user_appearance_page` (`src/pages/user_appearance_page.ts`): not touched by this step.
- `run_conversation_turn` (`src/otis/conversation_turn.ts`): its check stays as it is.
- `handle_send` (`src/pages/prompt_box.ts`): `if (!read_current_user_id()) return;`.
- `build_recall_context` (`src/otis/recall_context.ts`): `if (!read_current_user()) return assemble_recall_context(null, null);`.
- `has_any_conversation` (`src/otis/dynamic_intents.ts`): `if (!read_current_user_id()) return false;`.
- `read_listener_taste` (`src/thinking_visuals/thinking_visual_content.ts`): `if (!read_current_user_id()) return "";`.
- `list_conversations` (`src/dev/conversation_history_console_helper.ts`): `if (!read_current_user_id()) { console.log("No current user."); return; }`.
- `initialize_meet_otis_step` (`src/pages/onboarding/meet_otis_step.ts`): its branch without a current user stays as it is.

### The callers that pass a user id today

Each is handled in the section named after it:

- `run_sort_conversation_flow` and `request_proposal_for` read `conversation.user_id`: The conversation history: snapshot, tools, and sort flow.
- `show_title_and_category` reads `conversation.user_id`: Home, Conversation start, the session, the prompt box, and the title and category line.
- `update_custom_style` copies `item.record.user_id`, and `begin_save_new` passes `resolve_custom_style_user_id()`: The custom styles cache and controller.
- `src/main.ts`, `src/pages/users_page.ts`, and `src/pages/onboarding/name_step.ts` call `load_custom_styles_for_current_user`: The custom styles cache and controller.
- `render_home` passes `current_user.user_id`; `render_conversation_start` passes it to `begin_new_conversation_session`, which passes it to `create_conversation`; `handle_send` passes the id to `start_conversation_turn`: Home, Conversation start, the session, the prompt box, and the title and category line.
- `run_conversation_turn` passes `parts.user_id` to the tool bundles: The conversation turn.
- `initialize_meet_otis_step` passes `current_user.user_id` to the discard, the person information, the tool bundles, and the commit: The meet-Otis step.
- `build_user_context_for_current_user` passes `current_user.user_id`: The recall context.
- `has_any_conversation` and `read_listener_taste`: The earned history intent and the listener taste.
- `list_conversations`, `dump_notebook`, and `format_all_meetings`: The dev console helpers.
- `delete_user` calls `delete_user_database_records`: The user database deletion.

After this step, no function of a store of the personal data database reads the current user or `current_user_id`. `src/storage/user_store.ts` and `delete_user` still read it; both belong to the step "Onboarding without users".

### Comment texts

Every comment the code receives, verbatim. Comments not listed stay as they are, including every comment that names the API's `user` role, such as the comment on `messages` in `Stored_turn` and the comment above `is_recall_message`.

`src/storage/conversation_store.ts`, above `read_all_conversations`, replacing the comment above the former `read_conversations_for_user`:

```ts
// Creation order, oldest first; callers order further. The store hands back its records in primary-key order, and the primary keys are random UUIDs, so the sort produces creation order.
```

`src/storage/conversation_category_store.ts`, above `create_category`:

```ts
// Uniqueness of the name is the caller's duty through find_category_by_name; the store writes what it is given.
```

`src/storage/notebook_store.ts`, above `single_notebook_id`:

```ts
// The notebook is the store's only record. Its key is a field of the record, because the Backup carries records without their keys, and the validator admits no other value, so no second record can be written.
```

`src/storage/notebook_store.ts`, above `write_notebook_page_step`:

```ts
// The notebook the change receives is the object the seam re-validates and puts, so a change edits it in place rather than handing back a new one. Get and put share one transaction, so two writes in flight cannot lose a page, and the create callback covers the first page, written while the store holds no notebook yet.
```

`src/storage/person_information_store.ts`, above `single_person_information_id`:

```ts
// The person information is the store's only record. Its key is a field of the record, because the Backup carries records without their keys, and the validator admits no other value, so no second record can be written.
```

`src/storage/unwrapped_meeting_discard.ts`, above `discard_unwrapped_meeting`, replacing the existing two comment lines with their text on one line:

```ts
// Only a wrapped meeting is ever returned. An unwrapped meeting is discarded together with everything the abandoned run wrote — the meeting record, the person information, and the notebook — in one transaction.
```

`src/conversation_history/conversation_history_snapshot.ts`, above `Conversation_history_snapshot`:

```ts
// What a history tool evaluates over: every stored conversation and category as read once per call, and the conversation the call comes from, which is never on the shelf.
```

`src/conversation_history/shelf.ts`, the second line of the doc comment of `build_shelf_regions`:

```ts
 * A conversation whose category_id names none of the given categories counts as unsorted, so nothing is ever hidden.
```

`src/pages/conversation_title_and_category.ts`, in `show_title_and_category`, above `category_name`:

```ts
    // A category_id that names no stored category counts as unsorted, the rule the shelf applies, so the line never stays empty.
```

`src/otis/otis_prose_layers.ts`, the doc comment of `talked_about_intent`:

```ts
/**
 * The conversation history's intent: earned once there is a conversation to look back on.
 */
```

`src/dev/conversation_history_console_helper.ts`, above `list_conversations`:

```ts
// One line per stored conversation: id, creation time, category, and shelf title, so the shelf state can be read from the console.
```

`src/thinking_visuals/custom_styles.ts`, above `let items`:

```ts
// Custom styles and their images load fully at startup and change only one style at a time, so the whole set lives here in memory; the shelf reads it synchronously and re-renders on change. Each item keeps its record (Blob included) so an update or delete needs no re-read.
```

`src/thinking_visuals/custom_styles.ts`, above `all_custom_styles`:

```ts
/** Every saved style across all worlds, in creation order — the shelf's bottom band reads this. */
```

`src/thinking_visuals/custom_styles.ts`, above `load_custom_styles`, replacing the doc comments of the two former load functions:

```ts
/** Loads every saved style into the cache, replacing whatever was held and revoking its image URLs. The one asynchronous entry point; every reader afterwards is synchronous. */
```

`src/thinking_visuals/custom_style_dialog.ts`, the doc comment of `hotkey_owners` in `Custom_style_dialog_options`:

```ts
  /** Every hotkey this style cannot take, mapped to the caption of the button that carries it: the shipped buttons and every other saved style. */
```

Deleted comments: the comment inside the implementation of `delete_records_with_key_prefix` (`src/storage/seam/database_seam.ts`), the prefix-delete comment in `discard_unwrapped_meeting`, the three comment lines above `void load_custom_styles_for_current_user();` in the delete handler of `build_user_row` (`src/pages/users_page.ts`), and every comment of the two deleted modules.

### The Backup

The modules under `src/backup/` do not change:

- `read_all_object_stores` reads each store whole with `getAll()`, and `replace_all_object_stores` writes each record with `store.put(record)` and no key argument. Every store keeps an inline key path, and the new key paths `notebook_id`, `person_information_id`, and `meeting_kind` are fields of the records, so each restored record is keyed by its own field.
- `object_store_validators` (`src/backup/archive_validation.ts`) selects the validators by store name. The store names do not change, and the validators it imports change their shape with their stores.
- `JSON_entry_validators` keeps `users_storage_key` and `validate_stored_user_roster`, which belong to the step "Onboarding without users".

### Archives written before this step and the dev database

- An archive written before this step holds `notebooks` and `person_information` records without `notebook_id` and `person_information_id`. `assert_archived_state_valid` refuses it at the first such record, for example at `the archived record notebooks[0], field "notebook_id"`, before the overwrite question. This covers the Otis 1 archives as well; restoring them is the converter's work (`Tasks/Notes/Otis_2_journeymap.md`, Step 6: restoring Otis 1 Backups), outside this milestone.
- A record of another store written before this step carries `user_id`. It passes its validator, and the restore writes the archived record unchanged.
- No stored value is migrated. After this step, the dev database `otis_dio_personal_data` on localhost is cleared with `tabula_rasa`, because `create_object_stores` runs only on a database that does not exist.

### The in-between state

Until the step "Onboarding without users", the roster, `current_user_id`, the Users page, and a second onboarding exist beside a database without users. No design handles that state. Its effects, accepted for the time between the two steps:

- Every user sees every conversation, category, and custom style, the one notebook, and the one person information. Switching the current user changes no read of the database.
- A second onboarding reaches meet-Otis, finds the wrapped meeting of the install, and shows `Continue`. The person information is not created again, because it exists.
- `delete_user` deletes the roster record only; every record of the database stays.
- The Users page and the name step reload the custom styles cache, which holds every stored style either way.

### What does not change

- `database_version`, `log_database_version`, and `backup_format_version`; `open_personal_data_database`, `read_stored_database_version`, `run_write_transaction`, and `await_request`.
- The store names, `conversations_by_category_index_name`, `tool_results_by_turn_index_name`, and the store `tool_results` with its index `by_turn_id`.
- In the seam: `read_record`, `put_record`, `delete_record`, `mutate_record`, `run_storage_transaction`, `run_storage_transaction_steps`, `Storage_transaction_step`, and the handle operations `get_record`, `get_records_by_index_key`, `get_primary_keys_by_index_key`, `count_records_by_index_key`, `put_record`, `delete_record`, and `mutate_record`; `assert_usable_storage_key`, `index_key_range`, `as_valid_key`, `record_location`, `index_location`, and `put_location`.
- `src/storage/tool_result_store.ts`, `src/storage/conversation_turn_commit.ts`, and `src/conversation_history/staged_history_writes.ts`.
- The emptied-category rule in `sort_conversation`, `move_conversations`, and `delete_conversation`.
- `recall_message_to_append`, `place_recall_message`, `is_recall_message`, the output of `render_recall_message`, and `run_otis_turn` with its `language_hint` option.
- The guards' checks (The guards).
- The roster, `current_user_id`, `onboarding_user_id`, `src/storage/user_store.ts`, the Users page, the name step, the username field, `delete_user` apart from its call of `delete_user_database_records`, `determine_initial_route`, `current_user_past_onboarding`, the restore offer, the readability check at boot with its comment in `src/main.ts`, the alt text of the meet-Otis scene, and the UI strings.
- The raw reads of the two dev dump helpers and `tabula_rasa`.
- The field names `user_prompt` in `Stored_turn` and `user_message` in `Stored_meeting_turn`.

## Implementation steps

The gate of every step: `tsc` reports no errors in any file under `src/`. Errors in files under `tests/` are listed in the step's report, not fixed. No step changes a file under `tests/` or `documentation/`. Each step names the state it leaves for a later step, and an implementer does not anticipate a later step.

Every step also adjusts the imports its changes require. An import that loses its last use goes in the same step, because `tsconfig.json` sets `noUnusedLocals` and `noUnusedParameters`, so an unused import, local, or parameter fails `tsc`.

1. The whole-store operations of the storage seam.
   - `src/storage/seam/database_seam.ts`: add `get_all_records` and `count_records` to `Storage_transaction_handle` and to `create_transaction_handle`, the private `all_records_location`, and the standalone `read_all_records` and `count_records`, as in Design, The storage seam. Delete nothing in this step.
   - Gate: `tsc` passes, because the step only adds code and every new private function has a caller.
2. The deletion of the user database deletion.
   - `src/storage/user_deletion.ts`: remove the import of `delete_user_database_records` and the line `await delete_user_database_records(user_id);`, as in Design, The user database deletion.
   - Delete `src/storage/user_database_deletion.ts`.
   - Gate: `tsc` passes in `src/`, because `src/storage/user_deletion.ts` was the only importer of the deleted module. The index constants and `delete_records_with_key_prefix` keep their other users until later steps.
3. The conversation categories.
   - `src/storage/indexed_db.ts`: create `conversation_categories` without the `by_user` index and without a local variable; delete `conversation_categories_by_user_index_name`.
   - `src/storage/conversation_category_store.ts`: as in Design, The conversation category store, with its comment.
   - `src/otis/turn_write_set.ts`: `stage_history_effect(effect)` in `Turn_write_set` and in its implementation, and the inner `stage_category_target(target)`, as in Design, The turn write set. `read_history_snapshot` keeps its `user_id` in this step; step 4 removes it.
   - `src/conversation_history/conversation_history_write_tools.ts`: `create_conversation_history_write_dispatch` calls `write_set.stage_history_effect(effect)`. Its `user_id` parameter stays in this step, for `read_history_snapshot`.
   - `src/conversation_history/conversation_history_snapshot.ts`: read `read_all_categories()` in place of `read_categories_for_user(user_id)`. The `user_id` parameter stays in this step, for `read_conversations_for_user`.
   - `src/conversation_history/sort_conversation_flow.ts`: `read_all_categories()` in both functions and `create_category(result.category.name)`. `read_conversations_for_user(conversation.user_id)` stays in this step.
   - `src/pages/home_page.ts`: `read_all_categories()`. `read_conversations_for_user(current_user.user_id)` stays in this step.
   - `src/pages/conversation_title_and_category.ts`: `read_all_categories()`, with its comment.
   - `src/dev/conversation_history_console_helper.ts`: `read_all_categories()`. The conversations read and the guard stay in this step.
   - `src/conversation_history/shelf.ts`: the doc comment of `build_shelf_regions`.
   - Gate: `tsc` passes in `src/`, because every caller of `build_category_record`, `create_category`, `read_categories_for_user`, and `stage_history_effect` changes in this step, and every remaining `user_id` parameter still has a use.
4. The conversations.
   - `src/storage/indexed_db.ts`: create `conversations` with the `by_category` index only; delete `conversations_created_at_index_name` and `conversations_by_user_index_name`.
   - `src/storage/seam/database_seam.ts`: delete the standalone `count_records_by_index_key`.
   - `src/storage/conversation_store.ts`: as in Design, The conversation store, with its comment.
   - `src/conversation_history/conversation_history_snapshot.ts`: as in Design, with its comment.
   - `src/otis/turn_write_set.ts`: `read_history_snapshot(active_conversation_id)` in `Turn_write_set` and in its implementation.
   - `src/conversation_history/conversation_history_read_tools.ts` and `src/conversation_history/conversation_history_write_tools.ts`: the dispatches and bundles without `user_id`, as in Design.
   - `src/otis/conversation_turn.ts`: `conversation_history_read_tool_bundle(parts.conversation_id, write_set)` and `conversation_history_write_tool_bundle(parts.conversation_id, write_set)`. `parts.user_id` stays in this step, for `otis_tool_bundles`.
   - `src/conversation_history/sort_conversation_flow.ts`: `read_all_conversations()` in `request_proposal_for`.
   - `src/pages/home_page.ts`: `read_all_conversations()`.
   - `src/dev/conversation_history_console_helper.ts`: `list_conversations` as in Design, The dev console helpers, with its comment.
   - `src/otis/dynamic_intents.ts`: `has_any_conversation` as in Design.
   - `src/otis/otis_prose_layers.ts`: the doc comment of `talked_about_intent`.
   - `src/pages/conversation_session.ts` and `src/pages/conversation_start_page.ts`: as in Design.
   - Gate: `tsc` passes in `src/`, because every reader of `Stored_conversation.user_id` and every caller of `create_conversation`, `read_conversations_for_user`, `count_conversations_for_user`, `read_conversation_history_snapshot`, the history dispatches, and the history bundles changes in this step.
5. The notebook and the person information.
   - `src/storage/indexed_db.ts`: the key paths `notebook_id` and `person_information_id`.
   - `src/storage/notebook_store.ts` and `src/storage/person_information_store.ts`: as in Design, with their comments.
   - `src/otis/otis_tool_storage.ts`: as in Design, The tool storage and the tool bundles.
   - `src/otis/turn_write_set.ts`: `Staged_turn_write`, `read_notebook_pages`, `apply_notebook_effect`, `write_person_information`, and `staged_steps`, as in Design, The turn write set.
   - `src/otis/notebook_tools.ts`, `src/otis/person_information_tool.ts`, and `src/otis/tool_composition.ts`: as in Design.
   - `src/otis/conversation_turn.ts`: `...otis_tool_bundles(write_set)`. `parts.user_id` stays declared, unused, in this step; step 8 removes it.
   - `src/pages/onboarding/meet_otis_step.ts`: `otis_tool_bundles(write_set)`, `read_person_information()`, and `write_person_information("")`. `const user_id = current_user.user_id;` stays in this step, for the discard and the commit.
   - `src/otis/otis_user_context.ts`: `build_user_context_for_current_user` reads `read_notebook()` and `read_person_information()`. Nothing else in the module changes in this step; step 8 replaces it.
   - `src/thinking_visuals/thinking_visual_content.ts`: `read_listener_taste` as in Design.
   - `src/storage/unwrapped_meeting_discard.ts`: import `single_notebook_id` and `single_person_information_id`, and delete the notebook and the person information by those keys. The meeting key `[user_id, meeting_kind]`, the prefix delete, and the `user_id` parameter stay in this step.
   - `src/dev/notebook_dump_console_helper.ts`: as in Design, The dev console helpers.
   - Gate: `tsc` passes in `src/`, because every caller of the notebook and person information store functions, of `Otis_tool_storage`, of the notebook and person-information bundles, and of `otis_tool_bundles` changes in this step. An unused property in the type of `parts` is no `tsc` error.
6. The meetings.
   - `src/storage/indexed_db.ts`: the key path `meeting_kind`.
   - `src/storage/meeting_store.ts` and `src/storage/meeting_turn_commit.ts`: as in Design.
   - `src/storage/unwrapped_meeting_discard.ts`: as in Design, with its comment.
   - `src/storage/seam/database_seam.ts`: delete `delete_records_with_key_prefix` and `prefix_location`.
   - `src/pages/onboarding/meet_otis_step.ts`: `discard_unwrapped_meeting(meet_otis_meeting_kind)` and `commit_meeting_turn` without `user_id`; delete `const user_id = current_user.user_id;`.
   - `src/dev/meeting_dump_console_helper.ts`: as in Design.
   - Gate: `tsc` passes in `src/`, because every reader of `Stored_meeting.user_id`, every caller of the meeting functions and the discard, and the last caller of `delete_records_with_key_prefix` change in this step.
7. The custom styles.
   - `src/storage/indexed_db.ts`: create `custom_styles` without the `by_user` index and without a local variable; delete `custom_styles_by_user_index_name`.
   - `src/storage/seam/database_seam.ts`: delete the standalone `read_records_by_index_key`.
   - `src/storage/custom_style_store.ts`, `src/thinking_visuals/custom_styles.ts`, and `src/thinking_visuals/custom_style_controller.ts`: as in Design, with their comments.
   - Delete `src/thinking_visuals/custom_style_user.ts`.
   - `src/thinking_visuals/custom_style_dialog.ts`: the doc comment of `hotkey_owners`.
   - `src/main.ts`, `src/pages/users_page.ts`, and `src/pages/onboarding/name_step.ts`: import and call `load_custom_styles`; in `src/pages/users_page.ts`, delete the three comment lines named in Comment texts.
   - Gate: `tsc` passes in `src/`, because every caller of the custom style functions, of `resolve_custom_style_user_id`, and of the two former load functions, and the last caller of `read_records_by_index_key`, change in this step.
8. The conversation turn and the recall context.
   - Create `src/otis/recall_context.ts` as in Design, The recall context, and delete `src/otis/otis_user_context.ts`.
   - `src/otis/recall_message.ts`: as in Design.
   - `src/otis/conversation_turn.ts`: `user_id` goes from the `parts` of `start_conversation_turn` and `run_conversation_turn`; the recall context and the language hint as in Design; the imports.
   - `src/pages/prompt_box.ts`: `handle_send` as in Design.
   - `src/pages/onboarding/meet_otis_step.ts`: the recall context and the language hint in `submit_new_turn`, as in Design; the imports.
   - Gate: `tsc` passes in `src/`, because every importer of `src/otis/otis_user_context.ts` and the one caller of `start_conversation_turn` change in this step.

## Documentation

The main model writes these statements after the tests pass.

- `documentation/platform/data_and_storage.md`
  - IndexedDB
  - The storage seam
  - Data model
- `documentation/experience/conversation_history.md`
  - Data model
  - Otis reads the history
  - Otis restructures the history
- `documentation/experience/interaction_loop.md`
  - Session start — the intent buttons
  - Assembling Otis
  - Looking back — the conversation history
- `documentation/experience/application_flow.md`
  - Conversation
- `documentation/experience/custom_styles_plan.md`
  - The wrapper
  - The store and the cache
  - The controller and the world binding
- `documentation/experience/thinking_visuals.md`
  - The shelf
  - Custom styles
- `documentation/otis/notebook.md`
  - The notebook
  - Person information
- `documentation/otis/prompt_composition.md`
  - The layers
  - The conversation
  - Conversation history — a tools concern
- `documentation/onboarding/meet_otis.md`
  - The meeting runs in one go
- `documentation/prose/Why_is_Otis.md`
  - Where the persona lives, and how it's held

Statements about users that this step makes untrue for the in-between state, left to the step "Onboarding without users" by its scope: `documentation/Otis_Manual.md`, Overview, Configuration → Users, Configuration → Backup and restore, and Glossary (a user's own conversations, a deleted user's conversations, and every user with their conversations in a backup); `documentation/platform/data_and_storage.md`, Backup and restore (a backup of every user, never a per-user cut).

Outside `documentation/`: `Tasks/Notes/persisted_shape_check.md` is dated to commit `6ac11a1`. After this step, its Result and its finding Backup archives no longer describe `HEAD`, because the Otis 2 validators refuse an Otis 1 notebook and person information record.

## Asserted behaviours

Shorthands, used by the items below:

- Every behaviour runs on a fresh `fake-indexeddb` factory, without the personal data database, and an empty localStorage, unless it names stored records or entries.
- "A current user exists": localStorage holds `otis_dio_users` as `[{"user_id":"u1","username":"Ada"}]` and `otis_dio_current_user_id` as `"u1"`.
- "The raw record": the value that the object store's own `get` answers when the store is read outside the seam, through `open_personal_data_database` and `await_request`.
- "Conversation `<id>`": the record `{ conversation_id: "<id>", intent_id: "learn_about", created_at: "2026-01-01T00:00:00.000Z", conversation_opening: { role: "user", content: "opening" }, turns: [] }`, with another `created_at`, `title`, or `category_id` where the item names one, stored with `put_record` and `validate_stored_conversation`.
- "Category `<id>` named `<name>`": the record `{ category_id: "<id>", name: "<name>", created_at: "2026-01-01T00:00:00.000Z" }`, with another `created_at` where the item names one, stored with `put_record` and `validate_stored_conversation_category`.
- "A complete meeting turn": `{ turn_id: "t1", user_message: "hi", wraps: false, created_at: "2026-01-01T00:00:00.000Z", messages: [], message_id: null }`.
- "An unwrapped meeting": `{ meeting_kind: "meet_otis", wrapped: false, created_at: "2026-01-01T00:00:00.000Z", turns: [<a complete meeting turn>] }`, stored with `put_record` and `validate_stored_meeting`; "a wrapped meeting" is the same record with `wrapped: true`.
- "A stored turn": `{ turn_id: "t9", intent_id: "learn_about", user_prompt: "hi", turn_status: "ready_to_reveal", created_at: "2026-01-01T00:00:00.000Z", messages: [], message_id: null }`.
- "The notebook pages `<pages>` stored": one `write_notebook_page(<title>, <content>)` per page. "The notebook page `A` stored": the notebook pages `{ A: "1" }` stored.
- "The person information `<text>` stored": `write_person_information(<text>)`.
- "The mocked `run_otis_turn`": a mock of `src/otis/run_otis_turn.ts` whose `run_otis_turn` answers `{ status: "reply_ready", reply_text: "r", entries: [], messages: [{ role: "assistant", content: [{ type: "text", text: "r" }] }], message_id: "m1" }`.
- "A tool use of `<name>` with `<input>`": `{ type: "tool_use", id: "u1", name: "<name>", input: <input> }`, passed to a bundle's `dispatch`.

### The schema

- After `open_personal_data_database()`, `objectStoreNames` holds exactly `conversations`, `conversation_categories`, `notebooks`, `person_information`, `meetings`, `custom_styles`, and `tool_results`.
- The database's `version` is `1`.
- `conversations` has the key path `"conversation_id"`, and its `indexNames` hold exactly `by_category`, whose key path is `"category_id"`.
- `conversation_categories` has the key path `"category_id"` and no index.
- `notebooks` has the key path `"notebook_id"` and no index.
- `person_information` has the key path `"person_information_id"` and no index.
- `meetings` has the key path `"meeting_kind"` and no index.
- `custom_styles` has the key path `"style_id"` and no index.
- `tool_results` has the key path `["turn_id", "tool_use_id"]`, and its `indexNames` hold exactly `by_turn_id`.

### The storage seam

- `read_all_records({ store_name: "conversation_categories", validate: validate_stored_conversation_category })` on an empty store answers `[]`.
- With category `"b"` named `"B"` and category `"a"` named `"A"` stored, `read_all_records` over `conversation_categories` answers the records of `"a"`, then `"b"`.
- With the category record `{ category_id: "a", name: "", created_at: "2026-01-01T00:00:00.000Z" }` written outside the seam with the object store's own `put`, `read_all_records` over `conversation_categories` rejects with a `Storage_failure` whose `location` is `a record in store "conversation_categories", field "name"`.
- In the same case, the handler registered with `register_storage_failure_handler` is called once.
- `count_records({ store_name: "conversations" })` on an empty store answers `0`.
- With conversations `"a"`, `"b"`, and `"c"` stored, `count_records({ store_name: "conversations" })` answers `3`.
- Inside one `run_storage_transaction` over `conversation_categories`, a `get_all_records` issued after the `put_record` of category `"a"` receives a list that holds category `"a"`.

### The conversation store

- `validate_stored_conversation` of the record of conversation `"c1"`, without `user_id`, answers a record deep-equal to its input.
- `validate_stored_conversation` of that record with `user_id: "u1"` added answers a record without the property `user_id`.
- After `create_conversation({ conversation_id: "c1", intent_id: "learn_about", conversation_opening: { role: "user", content: "opening" } })`, the raw record under `"c1"` has exactly the keys `conversation_id`, `intent_id`, `created_at`, `conversation_opening`, and `turns`.
- With conversation `"a"` created at `"2026-03-01T00:00:00.000Z"`, conversation `"b"` at `"2026-01-01T00:00:00.000Z"`, and conversation `"c"` at `"2026-02-01T00:00:00.000Z"` stored, `read_all_conversations()` answers the ids `"b"`, `"c"`, `"a"`, in that order.
- `count_conversations()` on an empty store answers `0`.
- With conversations `"a"` and `"b"` stored, `count_conversations()` answers `2`.

### The conversation category store

- `build_category_record("  Deep   Sea ")` answers a record with exactly the keys `category_id`, `name`, and `created_at`, whose `name` is `"Deep Sea"`.
- After `create_category("Physics")`, the raw record under the answered `category_id` has exactly the keys `category_id`, `name`, and `created_at`.
- With category `"x"` named `"X"` created at `"2026-02-01T00:00:00.000Z"` and category `"y"` named `"Y"` created at `"2026-01-01T00:00:00.000Z"` stored, `read_all_categories()` answers `"y"`, then `"x"`.

### The notebook store

- `validate_stored_notebook({ notebook_id: "notebook", pages: { A: "1" } })` answers a record deep-equal to its input.
- `validate_stored_notebook({ notebook_id: "other", pages: {} })` throws a `Record_validation_error` whose `field_path` is `"notebook_id"`.
- `validate_stored_notebook({ user_id: "u1", pages: {} })` throws a `Record_validation_error` whose `field_path` is `"notebook_id"`.
- `read_notebook()` on an empty store answers `null`.
- After `write_notebook_page("Topic", "text")`, `read_notebook()` answers `{ notebook_id: "notebook", pages: { Topic: "text" } }`.
- After `write_notebook_page("A", "1")` and `write_notebook_page("B", "2")`, the `notebooks` store holds exactly one record, under the key `"notebook"`, whose `pages` are `{ A: "1", B: "2" }`.
- After `write_notebook_page("A", "1")` and `delete_notebook_page("A")`, `read_notebook()` answers `{ notebook_id: "notebook", pages: {} }`.
- `put_record({ store_name: "notebooks", record: { notebook_id: "other", pages: {} }, validate: validate_stored_notebook })`, with the record cast to `Stored_notebook`, rejects with a `Storage_failure` whose `location` is `a record put into store "notebooks", field "notebook_id"`.

### The person information store

- `validate_stored_person_information({ person_information_id: "person_information", content: "x" })` answers a record deep-equal to its input.
- `validate_stored_person_information({ person_information_id: "other", content: "x" })` throws a `Record_validation_error` whose `field_path` is `"person_information_id"`.
- `read_person_information()` on an empty store answers `null`.
- After `write_person_information("first")` and `write_person_information("second")`, `read_person_information()` answers `"second"`.
- In the same case, the `person_information` store holds exactly one record, under the key `"person_information"`.

### The meeting store and the meeting turn commit

- `validate_stored_meeting` of `{ meeting_kind: "meet_otis", wrapped: false, created_at: "2026-01-01T00:00:00.000Z", turns: [] }` answers a record deep-equal to its input.
- After `commit_meeting_turn({ meeting_kind: "meet_otis", turn: <a complete meeting turn>, closes_meeting: false, staged_steps: [] })`, `read_meeting("meet_otis")` answers a meeting with one turn and `wrapped` `false`.
- In the same case, the raw record under `"meet_otis"` has exactly the keys `meeting_kind`, `wrapped`, `created_at`, and `turns`.
- After two such `commit_meeting_turn` calls, the `meetings` store holds exactly one record, whose `turns` has length `2`.
- After `commit_meeting_turn` with `closes_meeting: true`, `read_meeting("meet_otis")` answers a meeting whose `wrapped` is `true`.

### The unwrapped-meeting discard

- With no meeting stored, `discard_unwrapped_meeting("meet_otis")` answers `null`.
- With an unwrapped meeting, the notebook page `A`, and the person information `"x"` stored, `discard_unwrapped_meeting("meet_otis")` answers `null`.
- In the same case, the stores `meetings`, `notebooks`, and `person_information` are empty afterwards.
- With a wrapped meeting stored, `discard_unwrapped_meeting("meet_otis")` answers a meeting whose `wrapped` is `true`.
- With a wrapped meeting and the notebook page `A` stored, after `discard_unwrapped_meeting("meet_otis")`, `read_notebook()` answers the pages `{ A: "1" }`.

### The turn write set and the turn commits

- On a new write set, after `apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })`, `read_notebook_pages()` answers `{ A: "1" }`.
- In the same case, `read_notebook()` answers `null`.
- With the notebook page `A` stored, after `apply_notebook_effect({ kind: "delete", page_title: "A" })` on a new write set, `read_notebook_pages()` answers `{}`.
- On a new write set, after `write_person_information("x")`, `staged_steps()` has length `1`.
- In the same case, `read_person_information()` answers `null`.
- With conversation `"c1"` stored, after `stage_history_effect({ kind: "sort", conversation_id: "c1", title: "T", summary: "S", category: { kind: "new", name: "Physics" } })`, `read_history_snapshot("active")` answers exactly one category, named `"Physics"`, whose record has exactly the keys `category_id`, `name`, and `created_at`.
- In the same case, the snapshot's conversation `"c1"` carries that category's `category_id`.
- With conversations `"c1"` and `"c2"` and category `"x"` named `"X"` stored, `read_history_snapshot("c2")` answers both conversations, the category `"x"`, and `active_conversation_id` `"c2"`.
- With conversation `"c1"` stored and a write set that staged `apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })` and `write_person_information("x")`, after `commit_conversation_turn({ conversation_id: "c1", turn: <a stored turn>, tool_results: [], staged_steps: write_set.staged_steps() })`, `read_notebook()` answers the pages `{ A: "1" }`.
- In the same case, `read_person_information()` answers `"x"`.
- With a write set that staged `apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })`, after `commit_meeting_turn({ meeting_kind: "meet_otis", turn: <a complete meeting turn>, closes_meeting: false, staged_steps: write_set.staged_steps() })`, `read_notebook()` answers the pages `{ A: "1" }`.

### The tool storage and the tool bundles

- `direct_otis_tool_storage.read_notebook_pages()` on an empty store answers `{}`.
- After `direct_otis_tool_storage.apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })`, `read_notebook()` answers the pages `{ A: "1" }`.
- After `direct_otis_tool_storage.write_person_information("x")`, `read_person_information()` answers `"x"`.
- `otis_tool_bundles(create_turn_write_set())` answers two bundles whose tool names are, in order, `notebook_page_titles`, `notebook_read_page`, `notebook_create_page`, `notebook_write_page`, `notebook_delete_page`, and `person_information_write`.
- After a tool use of `notebook_create_page` with `{ page_title: "A" }` through `notebook_tool_bundle(write_set).dispatch`, `write_set.read_notebook_pages()` answers `{ A: "" }`.
- After a tool use of `person_information_write` with `{ full_content: "x" }` through `person_information_tool_bundle(write_set).dispatch`, `write_set.staged_steps()` has length `1`.

### The conversation-history tools

- With conversations `"c1"` and `"active"` stored, a tool use of `conversation_history_overview` with `{ uncapped: true }` through `conversation_history_read_tool_bundle("active", write_set).dispatch` answers a text that contains `conversation_id: c1`.
- In the same case, the text does not contain `conversation_id: active`.
- With conversations `"c1"` and `"active"` stored, after a tool use of `conversation_history_sort` with `{ conversation_id: "c1", title: "T", summary: "S", category_name: "Physics" }` through `conversation_history_write_tool_bundle("active", write_set).dispatch` and `commit_conversation_turn({ conversation_id: "active", turn: <a stored turn>, tool_results: [], staged_steps: write_set.staged_steps() })`, `read_all_categories()` answers exactly one category, named `"Physics"`.
- In the same case, `read_conversation_by_id("c1")` answers `title` `"T"`, `summary` `"S"`, and the `category_id` of that category.

### The sort flow

`open_sort_conversation_dialog` (`src/conversation_history/sort_conversation_dialog.ts`) is mocked in every item.

- With conversation `"c1"`, category `"x"` named `"X"` created at `"2026-02-01T00:00:00.000Z"`, and category `"y"` named `"Y"` created at `"2026-01-01T00:00:00.000Z"` stored, and the dialog mocked to resolve `{ action: "cancel" }`, `run_sort_conversation_flow("c1")` hands the dialog `categories` with the ids `"y"`, `"x"`, in that order.
- With conversation `"c1"` stored and the dialog mocked to resolve `{ action: "sort", title: "T", summary: "S", category: { kind: "new", name: "Physics" } }`, `run_sort_conversation_flow("c1")` answers `"sorted"`.
- In the same case, `read_all_categories()` answers exactly one category, named `"Physics"`.
- In the same case, `read_conversation_by_id("c1")` answers the `category_id` of that category.
- With conversations `"c1"` and `"c2"` and category `"x"` named `"X"` stored, the API key stored in `otis_dio_anthropic_api_key`, `request_sort_proposal` (`src/conversation_history/sort_proposal.ts`) mocked, and the dialog mocked to call its `request_proposal` option once and then resolve `{ action: "cancel" }`, `request_sort_proposal` receives, as its third argument, the conversations `"c1"` and `"c2"`.
- In the same case, `request_sort_proposal` receives, as its fourth argument, exactly the category `"x"`.

### The title and category line

- With category `"x"` named `"Physics"` stored, `show_title_and_category` for conversation `"c1"` with `category_id` `"x"` sets the category line's text to `"Physics"`.
- With no category stored, `show_title_and_category` for conversation `"c1"` with `category_id` `"x"` sets the category line's text to `"Unsorted"`.

### Home and the conversation session

- While a current user exists, with conversations `"c1"` and `"c2"` stored, `render_home_page` renders two elements with the class `home-shelf__row`.
- `begin_new_conversation_session(available_intents[0])` followed by `persist_if_needed()` stores a conversation under `get_conversation_id()` whose raw record has no key `user_id`.

### The earned history intent

- While a current user exists, `has_any_conversation(async () => 2)` answers `true`.
- While a current user exists, `has_any_conversation(async () => 0)` answers `false`.
- While a current user exists, with conversation `"c1"` stored, `has_any_conversation()` answers `true`.
- While a current user exists, with no conversation stored, `has_any_conversation()` answers `false`.

### The listener taste

- While a current user exists, with the person information `"calm"` and the notebook pages `{ Listening: "jazz", Other: "x" }` stored, `read_listener_taste()` answers `"calm\n\njazz"`.

### The recall context

- `assemble_recall_context("x", { notebook_id: "notebook", pages: { A: "1", B: "2" } })` answers an object with exactly the keys `person_information` and `notebook_page_titles`, deep-equal to `{ person_information: "x", notebook_page_titles: ["A", "B"] }`.
- `assemble_recall_context(null, null)` answers `{ person_information: null, notebook_page_titles: null }`.
- `assemble_recall_context(null, { notebook_id: "notebook", pages: {} })` answers `{ person_information: null, notebook_page_titles: null }`.
- While a current user exists, with the person information `"x"` and the notebook page `A` stored, `build_recall_context()` answers `{ person_information: "x", notebook_page_titles: ["A"] }`.

### The conversation turn

`run_otis_turn` is mocked in every item, a current user exists, and conversation `"c1"` is stored. `apply_artificial_thinking_delay` (`src/dev/artificial_thinking_delay.ts`) is mocked to resolve at once, because it waits 5 s in a DEV build. `start_conversation_turn({ api_key: "k", conversation_id: "c1", intent: available_intents[0], user_prompt: "hi" })` starts the turn, and each item awaits `registered_conversation_turn("c1").result`.

- With `otis_dio_language` holding `"deutsch"`, the mocked `run_otis_turn` receives `language_hint` `"German"`.
- With `otis_dio_language` absent, the mocked `run_otis_turn` receives `language_hint` `"English"`.
- With the person information `"Ada likes tides"` stored, the mocked `run_otis_turn` receives a `recall_message` whose `content` contains `Ada likes tides`.
- With the mocked `run_otis_turn` calling `compose_tool_bundles(options.tool_bundles).dispatch` with a tool use of `notebook_create_page` with `{ page_title: "A" }` before it answers, the turn's result is `{ kind: "reply_ready" }`.
- In the same case, `read_notebook()` answers the pages `{ A: "" }` after the turn.

### The meeting turn

`run_otis_turn` is mocked in every item, a current user exists, the API key is stored in `otis_dio_anthropic_api_key`, and the step is rendered with `render_meet_otis_step`.

- With no person information stored, after the step has loaded, `read_person_information()` answers `""`.
- With an unwrapped meeting, the notebook page `A`, and the person information `"x"` stored, after the step has loaded, `read_notebook()` answers `null`.
- In the same case, `read_person_information()` answers `""`.
- With `otis_dio_language` holding `"deutsch"`, a Send of the typed text `"hello"` makes the mocked `run_otis_turn` receive `language_hint` `"German"`.
- After a Send of the typed text `"hello"` has settled, `read_meeting("meet_otis")` answers a meeting with one turn whose `user_message` is `"hello"`.

### The custom styles

- `build_custom_style_record({ style_id: "s1", world_id: "fractal_clouds", display_name: "Mine", hotkey: undefined, created_at: "2026-01-01T00:00:00.000Z", image_blob: new Blob(["x"]), settings: {} })` answers a record with exactly the keys `style_id`, `world_id`, `display_name`, `created_at`, `image_blob`, and `settings`.
- `validate_stored_custom_style` of that record answers a record deep-equal to it.
- After `save_new_custom_style({ world_id: "fractal_clouds", display_name: "Mine", hotkey: undefined, settings: {}, image_blob: new Blob(["x"]) })`, `all_custom_styles()` holds one entry, whose `display_name` is `"Mine"`.
- In the same case, `read_all_custom_styles()` answers one record, whose `display_name` is `"Mine"`.
- With the styles `"s1"` created at `"2026-02-01T00:00:00.000Z"` and `"s2"` created at `"2026-01-01T00:00:00.000Z"` stored with `put_custom_style`, after `load_custom_styles()`, `all_custom_styles()` answers `"s2"`, then `"s1"`.
- With one style stored and no `otis_dio_current_user_id`, after `load_custom_styles()`, `all_custom_styles()` has length `1`.
- On an install without the personal data database, after `load_custom_styles()`, `indexedDB.databases()` lists `otis_dio_personal_data`.
- With `open_custom_style_dialog` (`src/thinking_visuals/custom_style_dialog.ts`) mocked to resolve `{ action: "save", display_name: "Mine", hotkey: undefined, image_blob: new Blob(["x"]) }`, `begin_save_new(document.body, "fractal_clouds", {})` answers `{ kind: "saved", style_id }`, whose `style_id` is the `style_id` of the one record `read_all_custom_styles()` answers.

### The restore

- `assert_archived_state_valid({ local_storage: {}, object_stores: { notebooks: [{ user_id: "u1", pages: {} }] } })` throws an `Archive_validation_error` whose `location` is `the archived record notebooks[0], field "notebook_id"`.
- `assert_archived_state_valid({ local_storage: {}, object_stores: { person_information: [{ person_information_id: "other", content: "" }] } })` throws an `Archive_validation_error` whose `location` is `the archived record person_information[0], field "person_information_id"`.
- `assert_archived_state_valid({ local_storage: {}, object_stores: { notebooks: [{ notebook_id: "notebook", pages: { A: "1" } }], conversations: [<the record of conversation "c1">] } })` does not throw.

### The dev console helpers

Each helper is installed with its `install_*` function and `install_otis_console`, and called through `window.otis`; `console.log` is observed through a spy.

- While a current user exists, with category `"x"` named `"Physics"` and conversation `"c1"` with `title` `"Sea"` and `category_id` `"x"` stored, `otis.list_conversations()` logs exactly the one string `c1  2026-01-01T00:00:00.000Z  [Physics]  Sea`.
- With the notebook pages `{ A: "1" }` stored, `otis.dump_notebook()` calls `console.log` with `"══ notebook ══"`, `{ page_count: 1 }`, and `{ A: "1" }`.
- With the person information `"x"` stored, `otis.dump_notebook()` calls `console.log` with `"══ Who I'm thinking with ══"` and `"x"`.
- With nothing stored, `otis.dump_notebook()` calls `console.log` with `"No 'Who I'm thinking with' stored yet."`, and then with `"No notebooks stored yet."`.
- With an unwrapped meeting stored, `otis.dump_meetings()` logs a text whose first line is `══ meet_otis — 1 turn(s), open ══`.

### Not asserted

The step "Onboarding without users" changes these behaviours, so the test-writer leaves them out:

- The guards on the absence of a current user in `render_home`, `render_conversation_start`, `run_conversation_turn`, `handle_send`, `build_recall_context`, `has_any_conversation`, `read_listener_taste`, `list_conversations`, and `initialize_meet_otis_step`.
- `delete_user`, the Users page, the name step, and the reloads of the custom styles cache they trigger.
- The effects of the in-between state: several users that see the same records, and a second onboarding that finds the wrapped meeting.
- The alt text of the meet-Otis scene.

## Out of scope

- The other steps of `Milestones/one_install_one_person.milestone.md`. This plan neither plans them nor removes code they own.
- "The storage prefix" is built. `otis_dio_personal_data`, `open_personal_data_database`, and `Prefixed_storage_identifier` stay.
- "One entry per stored value" is built. Its entries and stores stay; the two turn runners reuse its `read_language`.
- "Onboarding without users" owns the roster (`Stored_user`, `users_storage_key`, `validate_stored_user_roster`), `current_user_id`, `onboarding_user_id`, the Users page, the name step, the username field, `delete_user` apart from its call of `delete_user_database_records`, the onboarding completion flag, `determine_initial_route`, `current_user_past_onboarding`, the restore offer, the readability check at boot, the checks of the guards, the meet-Otis branch without a current user, the UI strings, and every documentation statement about users, the current user, the Users page, and onboarding. In this step, `src/pages/users_page.ts` and `src/pages/onboarding/name_step.ts` change only for the rename of `load_custom_styles`. Comments outside this step's area that keep a meaning of a user also belong to that step, for example the doc comment of `create_world_panels` (`src/thinking_visuals/panels/world_panels.ts`) and the comment on the user band in `src/styles/thinking_visual_shelf.css`.
- "Test reconciliation" restores green and re-asserts every step of the milestone. The test-writer of this step works after step 8, from the section Asserted behaviours.
- `Otis_Recommendations.md` and its recommendation of OS user accounts.
- The order of pages at first startup.
- The whitelist of unvaulted values in `Tasks/Notes/data_vaulting_map.md`.
- The version numbers `database_version`, `log_database_version`, and `backup_format_version`, which stay unchanged.
- Persona prose under `otis/`.
- Restoring an Otis 1 archive, which is the converter's work (`Tasks/Notes/Otis_2_journeymap.md`, Step 6: restoring Otis 1 Backups).
