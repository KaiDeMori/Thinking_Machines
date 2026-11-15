import "fake-indexeddb/auto";

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

import { otis_model } from "@src/anthropic/anthropic_models";
import { build_backup_archive, type Persisted_state } from "@src/backup/backup_archive";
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
import { Storage_failure } from "@src/storage/seam/storage_failure";
import { install_stored_default_model_upgrade_handler } from "@src/storage/stored_default_model_upgrade";
import { otis_model_storage_key } from "@src/storage/technical_config_storage";

import { reset_storage_around_every_test, sample_opening, sample_timestamp, sample_usage_record } from "./helpers";

reset_storage_around_every_test();

const personal_data_database_name = "otis_dio_personal_data";
const usage_record_ledger_storage_key = "otis_dio_usage_records";
const usage_record_ledger = JSON.stringify([sample_usage_record]);

const conversation_without_settings = {
  conversation_id: "conversation_without_settings",
  intent_id: "discuss",
  created_at: sample_timestamp,
  conversation_opening: sample_opening,
  turns: [],
};

const conversation_with_settings = {
  ...conversation_without_settings,
  conversation_id: "conversation_with_settings",
  settings: { model: "claude-sonnet-5-5" },
};

/** Its user message lacks the message timestamp block, so the move changes the conversation and its copy store receives it. */
const conversation_the_move_changes = {
  ...conversation_without_settings,
  conversation_id: "conversation_the_move_changes",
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

/** Underneath the seam, which refuses an earlier shape, and at the stored version, so planting runs no upgrade handler. */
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

function run_update(): Promise<unknown> {
  install_native_fetch_pair_upgrade_handler();
  install_stored_default_model_upgrade_handler();
  const opened_version = database_version_of_this_build();
  return new Promise((resolve) => {
    const open_request = indexedDB.open(personal_data_database_name, opened_version);
    let failure: unknown = null;
    open_request.onupgradeneeded = (event) => {
      run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version,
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
}

/** Opened without a version, so the database is read at whatever version the update left it. */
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
      transaction.oncomplete = () => {
        database.close();
        resolve({ version: database.version, store_names, object_stores });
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

async function observe_the_update_from_version_1(): Promise<unknown> {
  window.localStorage.setItem(otis_model_storage_key, "claude-fable-5-1");
  window.localStorage.setItem(usage_record_ledger_storage_key, usage_record_ledger);
  await create_version_1_database([usage_records_store_name, pagemarks_store_name]);
  await plant_records(conversations_store_name, [conversation_without_settings, conversation_with_settings]);
  const failure = await run_update();
  const state = await read_database_state();
  return {
    failure,
    missing_stores_created:
      state.store_names.includes(usage_records_store_name) && state.store_names.includes(pagemarks_store_name),
    without_settings: stored_conversation(state, conversations_store_name, conversation_without_settings.conversation_id),
    with_settings: stored_conversation(state, conversations_store_name, conversation_with_settings.conversation_id),
    usage_record_ledger: window.localStorage.getItem(usage_record_ledger_storage_key),
    stored_default: window.localStorage.getItem(otis_model_storage_key),
  };
}

async function observe_unreadable_settings(): Promise<unknown> {
  await create_version_1_database();
  await plant_records(conversations_store_name, [
    conversation_without_settings,
    { ...conversation_with_settings, settings: { model: "" } },
  ]);
  const before = await read_database_state();
  const failure = await run_update();
  const after = await read_database_state();
  return {
    halted_with_a_storage_failure: failure instanceof Storage_failure,
    database_unchanged: JSON.stringify(after) === JSON.stringify(before),
  };
}

async function observe_the_copy_of_a_moved_conversation(): Promise<unknown> {
  await create_version_1_database();
  await plant_records(conversations_store_name, [conversation_the_move_changes]);
  const failure = await run_update();
  const state = await read_database_state();
  return {
    failure,
    copy: stored_conversation(state, conversations_of_version_1_store_name, conversation_the_move_changes.conversation_id),
  };
}

/** Lacks the usage records store and the pagemarks store, which an archive may lack. */
async function build_archive_without_a_database_version(): Promise<Uint8Array> {
  const state: Persisted_state = {
    local_storage: { [otis_model_storage_key]: "claude-fable-5-1", [usage_record_ledger_storage_key]: usage_record_ledger },
    object_stores: {
      [conversations_store_name]: [conversation_without_settings],
      [conversation_categories_store_name]: [],
      [notebooks_store_name]: [],
      [person_information_store_name]: [],
      [meetings_store_name]: [],
      [custom_styles_store_name]: [],
      [tool_results_store_name]: [],
    },
  };
  const files = unzipSync(await build_backup_archive(state, new Date(sample_timestamp), 1));
  const manifest = JSON.parse(strFromU8(files["manifest.json"]!)) as Record<string, unknown>;
  delete manifest.database_version;
  manifest.format_version = 2;
  files["manifest.json"] = strToU8(JSON.stringify(manifest));
  return zipSync(files);
}

async function observe_the_restore_of_an_archive_without_a_database_version(): Promise<unknown> {
  const database = await open_personal_data_database();
  database.close();
  window.localStorage.setItem(otis_model_storage_key, "claude-sonnet-5-5");
  const archive_bytes = await build_archive_without_a_database_version();
  const outcome = await restore_from_backup_file(new File([new Uint8Array(archive_bytes)], "backup.zip"), {
    confirm_overwrite: () => true,
  });
  const conversation = await read_conversation_by_id(conversation_without_settings.conversation_id);
  return {
    outcome,
    settings: conversation?.settings,
    usage_record_ledger: window.localStorage.getItem(usage_record_ledger_storage_key),
    stored_default: window.localStorage.getItem(otis_model_storage_key),
  };
}

describe("The database version", () => {
  test("The update from database version 1 creates the missing stores, backfills the settings, deletes the usage record ledger, and changes a stored default of claude-fable-5-1 to claude-fable-5-2", async () => {
    expect(await observe_the_update_from_version_1()).toEqual({
      failure: null,
      missing_stores_created: true,
      without_settings: { ...conversation_without_settings, settings: { model: "claude-fable-5-1" } },
      with_settings: conversation_with_settings,
      usage_record_ledger: null,
      stored_default: "claude-fable-5-2",
    });
  });

  test("Unreadable settings halt the update, and nothing is written", async () => {
    expect(await observe_unreadable_settings()).toEqual({
      halted_with_a_storage_failure: true,
      database_unchanged: true,
    });
  });

  test("A conversation the move changes lands in its copy store with its settings", async () => {
    expect(await observe_the_copy_of_a_moved_conversation()).toEqual({
      failure: null,
      copy: { ...conversation_the_move_changes, settings: { model: otis_model } },
    });
  });

  test("A restore brings an archive without a database version into the shape of this build and changes its stored default of claude-fable-5-1 to claude-fable-5-2", async () => {
    expect(await observe_the_restore_of_an_archive_without_a_database_version()).toEqual({
      outcome: "restored",
      settings: { model: "claude-fable-5-1" },
      usage_record_ledger: null,
      stored_default: "claude-fable-5-2",
    });
  });
});
