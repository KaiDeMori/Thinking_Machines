import "fake-indexeddb/auto";

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

import { otis_model } from "@src/anthropic/anthropic_models";
import { Archive_validation_error, Backup_from_a_later_version_error } from "@src/backup/archive_validation";
import { build_backup_archive, parse_backup_archive, type Persisted_state } from "@src/backup/backup_archive";
import { read_all_object_stores_with_database_version } from "@src/backup/persisted_state_transfer";
import { restore_from_backup_file } from "@src/backup/restore_backup";
import { read_conversation_by_id } from "@src/storage/conversation_store";
import {
  conversation_categories_store_name,
  conversations_of_version_1_store_name,
  conversations_store_name,
  create_object_stores,
  custom_styles_store_name,
  database_version_of_this_build,
  meetings_store_name,
  notebooks_store_name,
  open_personal_data_database,
  open_personal_data_database_at_stored_version,
  pagemarks_store_name,
  person_information_store_name,
  run_version_change,
  tool_results_store_name,
  usage_records_store_name,
} from "@src/storage/indexed_db";
import { install_native_fetch_pair_upgrade_handler } from "@src/storage/native_fetch_pair_upgrade";
import { read_all_pagemarks } from "@src/storage/pagemark_store";
import { Storage_failure } from "@src/storage/seam/storage_failure";
import { otis_model_storage_key } from "@src/storage/technical_config_storage";
import { read_usage_records } from "@src/storage/usage_records_store";

import {
  local_storage_entries,
  reset_storage_around_every_test,
  sample_opening,
  sample_timestamp,
  sample_usage_record,
} from "./helpers";

reset_storage_around_every_test();

const personal_data_database_name = "otis_dio_personal_data";
const usage_record_ledger_storage_key = "otis_dio_usage_records";

const conversation_without_settings = {
  conversation_id: "conversation_without_settings",
  intent_id: "discuss",
  created_at: sample_timestamp,
  conversation_opening: sample_opening,
  turns: [],
};

const conversation_with_settings = {
  conversation_id: "conversation_with_settings",
  intent_id: "discuss",
  created_at: sample_timestamp,
  conversation_opening: sample_opening,
  settings: { model: "claude-sonnet-5-5" },
  turns: [],
};

// Its user message lacks the message timestamp block, so the move changes the conversation and its copy store receives it.
const conversation_without_settings_the_move_changes = {
  conversation_id: "conversation_the_move_changes",
  intent_id: "discuss",
  created_at: sample_timestamp,
  conversation_opening: sample_opening,
  turns: [
    {
      turn_id: "turn_one",
      intent_id: "discuss",
      user_prompt: "hello",
      turn_status: "complete",
      created_at: sample_timestamp,
      messages: [
        { role: "user", content: [{ type: "text", text: "hello" }] },
        { role: "assistant", content: [{ type: "text", text: "hi" }] },
      ],
      message_id: "message_one",
    },
  ],
};

// The model entries a person can have stored, each with the model of the default conversation settings it gives.
const model_entry_cases = [
  { entry: "claude-fable-5-1", model: "claude-fable-5-1" },
  { entry: undefined, model: otis_model },
  { entry: "claude-retired-1", model: otis_model },
];

// A database as a build at database version 1 created it, the only version the upgrade handler of database version 2 receives: every store of the schema but the ones left out, which a build from before those stores were added never created.
function create_version_1_database(store_names_left_out: readonly string[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name, 1);
    open_request.onupgradeneeded = () => {
      const database = open_request.result;
      create_object_stores(database);
      for (const store_name of store_names_left_out) database.deleteObjectStore(store_name);
    };
    open_request.onsuccess = () => {
      open_request.result.close();
      resolve();
    };
    open_request.onerror = () => reject(open_request.error);
  });
}

// A record is validated before it is put, so a record of an earlier shape can only be planted underneath the seam, at the version the database holds, so planting runs no upgrade handler.
async function plant_records(store_name: string, records: readonly unknown[]): Promise<void> {
  const database = await open_personal_data_database_at_stored_version();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readwrite");
      for (const record of records) transaction.objectStore(store_name).put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

// The open at version 2 the update makes once the database version is raised, with the upgrade handlers registered as src/main.ts registers them. Resolves with the failure that halted the update, or null.
function run_update_to_version_2(): Promise<unknown> {
  install_native_fetch_pair_upgrade_handler();
  return new Promise((resolve) => {
    const open_request = indexedDB.open(personal_data_database_name, 2);
    let failure: unknown = null;
    open_request.onupgradeneeded = (event) => {
      run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version: 2,
        record_failure_and_abort: (error) => {
          if (failure !== null) return;
          failure = error;
          open_request.transaction?.abort();
        },
      });
    };
    open_request.onsuccess = () => {
      open_request.result.close();
      resolve(null);
    };
    open_request.onerror = () => resolve(failure ?? open_request.error);
  });
}

interface Database_state {
  version: number;
  store_names: string[];
  object_stores: Record<string, unknown[]>;
  pagemarks_index_names: string[];
  usage_records_key_generator: boolean;
}

// Opened without a version, so the database is read at whatever version the update left it.
function read_database_state(): Promise<Database_state> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name);
    open_request.onsuccess = () => {
      const database = open_request.result;
      const store_names = Array.from(database.objectStoreNames).sort();
      const transaction = database.transaction(store_names, "readonly");
      const object_stores: Record<string, unknown[]> = {};
      for (const store_name of store_names) {
        const request = transaction.objectStore(store_name).getAll();
        request.onsuccess = () => {
          object_stores[store_name] = request.result;
        };
      }
      const has_pagemarks = store_names.includes(pagemarks_store_name);
      const has_usage_records = store_names.includes(usage_records_store_name);
      const pagemarks_index_names = has_pagemarks
        ? Array.from(transaction.objectStore(pagemarks_store_name).indexNames)
        : [];
      const usage_records_key_generator = has_usage_records
        ? transaction.objectStore(usage_records_store_name).autoIncrement
        : false;
      transaction.oncomplete = () => {
        database.close();
        resolve({
          version: database.version,
          store_names,
          object_stores,
          pagemarks_index_names,
          usage_records_key_generator,
        });
      };
      transaction.onerror = () => reject(transaction.error);
    };
    open_request.onerror = () => reject(open_request.error);
  });
}

function stored_conversation(state: Database_state, store_name: string, conversation_id: string): unknown {
  return state.object_stores[store_name]?.find(
    (record) => (record as { conversation_id: string }).conversation_id === conversation_id,
  );
}

async function create_version_1_database_with(conversations: readonly unknown[]): Promise<void> {
  await create_version_1_database();
  await plant_records(conversations_store_name, conversations);
}

// The database at the version of this build, as the app creates it: what a restore replaces.
async function create_current_database(): Promise<void> {
  const database = await open_personal_data_database();
  database.close();
}

function store_model_entry(entry: string | undefined): void {
  if (entry !== undefined) window.localStorage.setItem(otis_model_storage_key, entry);
}

async function observe_stores_after_the_update(): Promise<unknown> {
  await create_version_1_database([usage_records_store_name, pagemarks_store_name]);
  const failure = await run_update_to_version_2();
  const state = await read_database_state();
  return {
    failure,
    version: state.version,
    store_names: state.store_names,
    pagemarks_index_names: state.pagemarks_index_names,
    usage_records_key_generator: state.usage_records_key_generator,
  };
}

async function observe_backfill(model_entry: string | undefined): Promise<unknown> {
  store_model_entry(model_entry);
  await create_version_1_database_with([conversation_without_settings]);
  const failure = await run_update_to_version_2();
  const state = await read_database_state();
  return {
    failure,
    conversation: stored_conversation(state, conversations_store_name, conversation_without_settings.conversation_id),
  };
}

async function observe_conversation_with_settings(): Promise<unknown> {
  store_model_entry("claude-fable-5-1");
  await create_version_1_database_with([conversation_with_settings]);
  const failure = await run_update_to_version_2();
  const state = await read_database_state();
  return {
    failure,
    conversation: stored_conversation(state, conversations_store_name, conversation_with_settings.conversation_id),
  };
}

async function observe_unreadable_settings(): Promise<unknown> {
  const conversation_with_unreadable_settings = { ...conversation_with_settings, settings: { model: "" } };
  await create_version_1_database_with([conversation_without_settings, conversation_with_unreadable_settings]);
  const before = await read_database_state();
  const failure = await run_update_to_version_2();
  const after = await read_database_state();
  return {
    halted_with_a_storage_failure: failure instanceof Storage_failure,
    names_the_conversation:
      failure instanceof Error && failure.message.includes(`"${conversation_with_settings.conversation_id}"`),
    database_unchanged: JSON.stringify(after) === JSON.stringify(before),
  };
}

async function observe_copy_of_a_moved_conversation(): Promise<unknown> {
  await create_version_1_database_with([conversation_without_settings_the_move_changes]);
  const failure = await run_update_to_version_2();
  const state = await read_database_state();
  const conversation_id = conversation_without_settings_the_move_changes.conversation_id;
  const moved = stored_conversation(state, conversations_store_name, conversation_id) as { settings: unknown };
  return {
    failure,
    copy: stored_conversation(state, conversations_of_version_1_store_name, conversation_id),
    settings_of_the_moved_conversation: moved.settings,
  };
}

async function observe_usage_record_ledger_after_the_update(): Promise<unknown> {
  window.localStorage.setItem(usage_record_ledger_storage_key, JSON.stringify([sample_usage_record]));
  window.localStorage.setItem("otis_dio_theme", "dark");
  await create_version_1_database();
  const failure = await run_update_to_version_2();
  return { failure, local_storage: local_storage_entries() };
}

// An archive as a Backup from a database without the usage records store and the pagemarks store holds it.
function archived_state(parts: { conversations: unknown[]; local_storage: Record<string, string> }): Persisted_state {
  return {
    local_storage: parts.local_storage,
    object_stores: {
      [conversations_store_name]: parts.conversations,
      [conversation_categories_store_name]: [],
      [notebooks_store_name]: [],
      [person_information_store_name]: [],
      [meetings_store_name]: [],
      [custom_styles_store_name]: [],
      [tool_results_store_name]: [],
    },
  };
}

function restore_archive(archive_bytes: Uint8Array): Promise<string> {
  return restore_from_backup_file(new File([new Uint8Array(archive_bytes)], "backup.zip"), {
    confirm_overwrite: () => true,
  });
}

async function restore(state: Persisted_state, database_version = 1): Promise<string> {
  return restore_archive(await build_backup_archive(state, new Date(sample_timestamp), database_version));
}

// An archive as a build wrote it before the manifest named the database version.
async function build_unversioned_archive(state: Persisted_state): Promise<Uint8Array> {
  const files = unzipSync(await build_backup_archive(state, new Date(sample_timestamp), 1));
  const manifest = JSON.parse(strFromU8(files["manifest.json"]!)) as Record<string, unknown>;
  delete manifest.database_version;
  manifest.format_version = 2;
  files["manifest.json"] = strToU8(JSON.stringify(manifest));
  return zipSync(files);
}

function failure_of(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (error: unknown) => error,
  );
}

const archived_local_storage_with_the_ledger = {
  [usage_record_ledger_storage_key]: JSON.stringify([sample_usage_record]),
  otis_dio_theme: "dark",
};

async function observe_restore_of_a_version_1_archive_with_the_ledger(): Promise<unknown> {
  await create_current_database();
  const outcome = await restore(
    archived_state({ conversations: [], local_storage: archived_local_storage_with_the_ledger }),
  );
  return { outcome, local_storage: local_storage_entries() };
}

async function observe_restore_of_an_unversioned_archive(): Promise<unknown> {
  await create_current_database();
  const outcome = await restore_archive(
    await build_unversioned_archive(
      archived_state({
        conversations: [conversation_without_settings],
        local_storage: archived_local_storage_with_the_ledger,
      }),
    ),
  );
  const conversation = await read_conversation_by_id(conversation_without_settings.conversation_id);
  return { outcome, settings: conversation?.settings, local_storage: local_storage_entries() };
}

async function observe_restore_of_an_archive_of_this_build_without_settings(): Promise<unknown> {
  await create_current_database();
  const failure = await failure_of(
    restore(
      archived_state({ conversations: [conversation_without_settings], local_storage: {} }),
      database_version_of_this_build(),
    ),
  );
  return {
    refused_by_a_validator: failure instanceof Archive_validation_error,
    conversation: await read_conversation_by_id(conversation_without_settings.conversation_id),
  };
}

async function observe_restore_of_an_archive_of_a_later_version(): Promise<unknown> {
  await create_current_database();
  window.localStorage.setItem("otis_dio_theme", "light");
  const failure = await failure_of(
    restore(
      archived_state({ conversations: [conversation_with_settings], local_storage: { otis_dio_theme: "dark" } }),
      database_version_of_this_build() + 1,
    ),
  );
  return {
    versions_named:
      failure instanceof Backup_from_a_later_version_error
        ? [failure.archived_database_version, failure.this_build_database_version]
        : failure,
    conversation: await read_conversation_by_id(conversation_with_settings.conversation_id),
    local_storage: local_storage_entries(),
  };
}

// The read the update makes for its Backup, before the first open at a raised version.
async function observe_database_version_the_update_backup_names(): Promise<unknown> {
  await create_version_1_database();
  const { object_stores, database_version } = await read_all_object_stores_with_database_version("stored_version");
  const archive_bytes = await build_backup_archive({ local_storage: {}, object_stores }, new Date(sample_timestamp), database_version);
  return parse_backup_archive(archive_bytes).database_version;
}

async function observe_restore_of_an_archive_without_the_later_stores(): Promise<unknown> {
  await create_current_database();
  await plant_records(usage_records_store_name, [sample_usage_record]);
  await plant_records(pagemarks_store_name, [
    {
      conversation_id: "conversation_one",
      turn_id: "turn_one",
      glyph: "star",
      colour: "yellow",
      created_at: sample_timestamp,
    },
  ]);
  const outcome = await restore(archived_state({ conversations: [], local_storage: {} }));
  return { outcome, usage_records: await read_usage_records(), pagemarks: await read_all_pagemarks() };
}

async function observe_restored_settings(model_entry: string | undefined): Promise<unknown> {
  window.localStorage.setItem(otis_model_storage_key, "claude-sonnet-5-5");
  await create_current_database();
  const outcome = await restore(
    archived_state({
      conversations: [conversation_without_settings],
      local_storage: model_entry === undefined ? {} : { [otis_model_storage_key]: model_entry },
    }),
  );
  const conversation = await read_conversation_by_id(conversation_without_settings.conversation_id);
  return { outcome, settings: conversation?.settings };
}

describe("The database version", () => {
  test("The upgrade handler of database version 2 creates every object store the database lacks", async () => {
    expect(await observe_stores_after_the_update()).toEqual({
      failure: null,
      version: 2,
      store_names: [
        conversation_categories_store_name,
        conversations_store_name,
        conversations_of_version_1_store_name,
        custom_styles_store_name,
        meetings_store_name,
        "meetings_of_version_1",
        notebooks_store_name,
        pagemarks_store_name,
        person_information_store_name,
        tool_results_store_name,
        usage_records_store_name,
      ].sort(),
      pagemarks_index_names: ["by_conversation_id"],
      usage_records_key_generator: true,
    });
  });

  test.each(model_entry_cases)(
    "The conversation settings backfill gives a stored conversation without settings the model of the default conversation settings (model entry $entry)",
    async ({ entry, model }) => {
      expect(await observe_backfill(entry)).toEqual({
        failure: null,
        conversation: { ...conversation_without_settings, settings: { model } },
      });
    },
  );

  test("A stored conversation with settings keeps them", async () => {
    expect(await observe_conversation_with_settings()).toEqual({
      failure: null,
      conversation: conversation_with_settings,
    });
  });

  test("Unreadable settings halt the update, and nothing is written", async () => {
    expect(await observe_unreadable_settings()).toEqual({
      halted_with_a_storage_failure: true,
      names_the_conversation: true,
      database_unchanged: true,
    });
  });

  test("A stored conversation the move changes lands in its copy store with its settings", async () => {
    expect(await observe_copy_of_a_moved_conversation()).toEqual({
      failure: null,
      copy: { ...conversation_without_settings_the_move_changes, settings: { model: otis_model } },
      settings_of_the_moved_conversation: { model: otis_model },
    });
  });

  test("The upgrade handler of database version 2 removes the usage record ledger", async () => {
    expect(await observe_usage_record_ledger_after_the_update()).toEqual({
      failure: null,
      local_storage: { otis_dio_theme: "dark" },
    });
  });

  test("A restore leaves the usage records store and the pagemarks store empty when the archive lacks them", async () => {
    expect(await observe_restore_of_an_archive_without_the_later_stores()).toEqual({
      outcome: "restored",
      usage_records: [],
      pagemarks: [],
    });
  });

  test.each(model_entry_cases)(
    "A restore gives an archived conversation without settings the model its archived model entry gives (model entry $entry)",
    async ({ entry, model }) => {
      expect(await observe_restored_settings(entry)).toEqual({ outcome: "restored", settings: { model } });
    },
  );

  test("A Backup names the database version its records were read at", async () => {
    expect(await observe_database_version_the_update_backup_names()).toBe(1);
  });

  test("A restore drops the usage record ledger from an archive of database version 1", async () => {
    expect(await observe_restore_of_a_version_1_archive_with_the_ledger()).toEqual({
      outcome: "restored",
      local_storage: { otis_dio_theme: "dark" },
    });
  });

  test("An archive of backup format version 2 counts as database version 1", async () => {
    expect(await observe_restore_of_an_unversioned_archive()).toEqual({
      outcome: "restored",
      settings: { model: otis_model },
      local_storage: { otis_dio_theme: "dark" },
    });
  });

  test("An archive of the database version of this build runs no archive step", async () => {
    expect(await observe_restore_of_an_archive_of_this_build_without_settings()).toEqual({
      refused_by_a_validator: true,
      conversation: null,
    });
  });

  test("An archive of a later database version is refused with both versions, and nothing changes", async () => {
    expect(await observe_restore_of_an_archive_of_a_later_version()).toEqual({
      versions_named: [database_version_of_this_build() + 1, database_version_of_this_build()],
      conversation: null,
      local_storage: { otis_dio_theme: "light" },
    });
  });
});
