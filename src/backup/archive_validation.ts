import { validate_stored_conversation } from "../storage/conversation_store";
import { validate_stored_conversation_category } from "../storage/conversation_category_store";
import { validate_stored_custom_style } from "../storage/custom_style_store";
import {
  conversation_categories_store_name,
  conversations_of_version_1_store_name,
  conversations_store_name,
  custom_styles_store_name,
  database_version_of_this_build,
  meetings_of_version_1_store_name,
  meetings_store_name,
  notebooks_store_name,
  pagemarks_store_name,
  person_information_store_name,
  tool_results_store_name,
  usage_records_store_name,
} from "../storage/indexed_db";
import { validate_stored_meeting } from "../storage/meeting_store";
import {
  backfill_conversation_settings_of_record,
  move_native_fetch_pairs_of_record,
  usage_record_ledger_storage_key,
} from "../storage/native_fetch_pair_upgrade";
import { validate_stored_notebook } from "../storage/notebook_store";
import { validate_stored_pagemark } from "../storage/pagemark_store";
import { validate_stored_person_information } from "../storage/person_information_store";
import { expert_world_ids_storage_key, validate_expert_world_ids } from "../storage/preference_store";
import { folded_categories_storage_key, validate_folded_categories } from "../storage/folded_categories_store";
import { Record_validation_error, type Record_validator } from "../storage/seam/record_validation";
import { otis_model_storage_key, resolve_default_otis_model_entry } from "../storage/technical_config_storage";
import { validate_stored_tool_result } from "../storage/tool_result_store";
import { validate_usage_record } from "../storage/usage_records_store";
import type { Persisted_state } from "./backup_archive";
import { Persistence_schema_error } from "./persisted_state_transfer";

/**
 * An archive is checked against the same validators the live stores read through, before the person is asked whether to overwrite anything.
 * The validators are called here as plain functions rather than through a storage read, so a failure raises this module's own error and never reports to the halt handler: a refused archive leaves the running application exactly as it was.
 */

/** An archived record or an archived JSON entry does not satisfy the validator its store or its key reads through. */
export class Archive_validation_error extends Error {
  readonly location: string;

  constructor(parts: { location: string; detail: string; cause?: unknown }) {
    // The detail may be a validation error's own message, which is a full sentence, so its closing period is dropped before this sentence adds its own.
    const detail = parts.detail.replace(/\.$/, "");
    super(
      `The backup was refused: ${parts.location} could not be read: ${detail}. Nothing was restored and nothing was changed.`,
      parts.cause === undefined ? undefined : { cause: parts.cause },
    );
    this.name = "Archive_validation_error";
    this.location = parts.location;
  }
}

// Both lookup keys come out of the archive, so a Map rather than an object literal: a store named "constructor" would find a function on Object.prototype and the check would call it as a validator.
// A copy store holds records of its own store as version 1 stored them, a conversation with the settings the conversation settings backfill gave it, so it reads through the validator of its own store.
const object_store_validators = new Map<string, Record_validator<unknown>>([
  [conversations_store_name, validate_stored_conversation],
  [conversation_categories_store_name, validate_stored_conversation_category],
  [notebooks_store_name, validate_stored_notebook],
  [pagemarks_store_name, validate_stored_pagemark],
  [person_information_store_name, validate_stored_person_information],
  [meetings_store_name, validate_stored_meeting],
  [custom_styles_store_name, validate_stored_custom_style],
  [tool_results_store_name, validate_stored_tool_result],
  [usage_records_store_name, validate_usage_record],
  [conversations_of_version_1_store_name, validate_stored_conversation],
  [meetings_of_version_1_store_name, validate_stored_meeting],
]);

const JSON_entry_validators = new Map<string, Record_validator<unknown>>([
  [expert_world_ids_storage_key, validate_expert_world_ids],
  [folded_categories_storage_key, validate_folded_categories],
]);

export function assert_archived_state_valid(state: Persisted_state): void {
  assert_archived_records_valid(state.object_stores);
  assert_archived_entries_valid(state.local_storage);
}

type Archive_step = (state: Persisted_state) => Persisted_state;

// Keyed by the database version each step moves an archive into, as the upgrade handlers are keyed. A step runs on an archive what the upgrade handler of its version runs on the stores and in localStorage, through the same functions per record, in the same order.
const archive_steps: Partial<Record<number, Archive_step>> = {
  2: (state) =>
    without_usage_record_ledger(
      move_native_fetch_pairs_of_archived_state(backfill_conversation_settings_of_archived_state(state)),
    ),
};

/** The archive holds records of a later database version than this build opens, which cannot arise on a machine that only moves forward through time, as stored data of a later version cannot (database_upgrade_notice.ts). */
export class Backup_from_a_later_version_error extends Error {
  readonly archived_database_version: number;
  readonly this_build_database_version: number;

  constructor(parts: { archived_database_version: number; this_build_database_version: number }) {
    super(
      `The archive holds records of database version ${String(parts.archived_database_version)}, and this build opens database version ${String(parts.this_build_database_version)}.`,
    );
    this.name = "Backup_from_a_later_version_error";
    this.archived_database_version = parts.archived_database_version;
    this.this_build_database_version = parts.this_build_database_version;
  }
}

/**
 * The archived state in the shape of the database version of this build: the archive step of every version above the one the archive's records were read at runs on it, in order, as the upgrade handler of every version above the stored one runs on the stores.
 * An archive of a later version is refused as a Backup_from_a_later_version_error, and one that needs a version without an archive step as a Persistence_schema_error; nothing is restored.
 */
export function upgrade_archived_state(state: Persisted_state, archived_database_version: number): Persisted_state {
  const this_build_database_version = database_version_of_this_build();
  if (archived_database_version > this_build_database_version) {
    throw new Backup_from_a_later_version_error({ archived_database_version, this_build_database_version });
  }
  let upgraded_state = state;
  for (let version = archived_database_version + 1; version <= this_build_database_version; version += 1) {
    const step = archive_steps[version];
    if (step === undefined) {
      throw new Persistence_schema_error(`This build has no archive step for database version ${String(version)}.`);
    }
    upgraded_state = step(upgraded_state);
  }
  return upgraded_state;
}

// The usage record ledger the upgrade handler of database version 2 removes from localStorage, dropped from the archived entries, so a restore does not write it back.
function without_usage_record_ledger(state: Persisted_state): Persisted_state {
  const local_storage = Object.fromEntries(
    Object.entries(state.local_storage).filter(([key]) => key !== usage_record_ledger_storage_key),
  );
  return { local_storage, object_stores: state.object_stores };
}

/**
 * The archived state with every archived conversation without settings given them, by the conversation settings backfill the upgrade handler of database version 2 runs on the stores (backfill_conversation_settings_of_record), so a Backup from before the settings existed lands with them. The model is the one the archived entry of the model key gives, which is the default conversation settings the restore leaves behind.
 */
function backfill_conversation_settings_of_archived_state(state: Persisted_state): Persisted_state {
  const model = resolve_default_otis_model_entry(state.local_storage[otis_model_storage_key]);
  const object_stores: Record<string, unknown[]> = {};
  for (const [store_name, records] of Object.entries(state.object_stores)) {
    object_stores[store_name] = records.map((record) => backfill_conversation_settings_of_record(store_name, record, model));
  }
  return { local_storage: state.local_storage, object_stores };
}

/**
 * The archived state with the native fetch pairs of its conversations and of its meeting moved and their turns backfilled, by the move and the backfill the upgrade handler of database version 2 runs on the stores (move_native_fetch_pairs_of_record), so a Backup from before that version lands in the shape of version 2, and the user message of every turn stored without the message timestamp block gains it. A record neither changes, and every record of another store, a copy store among them, stays exactly as the archive holds it.
 * A record the move or the backfill cannot read refuses the archive, as a record its validator cannot read does, with the message of the halt, which describes the record.
 */
function move_native_fetch_pairs_of_archived_state(state: Persisted_state): Persisted_state {
  const object_stores: Record<string, unknown[]> = {};
  for (const [store_name, records] of Object.entries(state.object_stores)) {
    object_stores[store_name] = records.map((record, index) =>
      run_validator(`the archived record ${store_name}[${index}]`, record, (value) =>
        move_native_fetch_pairs_of_record(store_name, value),
      ),
    );
  }
  return { local_storage: state.local_storage, object_stores };
}

function assert_archived_records_valid(object_stores: Record<string, unknown[]>): void {
  for (const [store_name, records] of Object.entries(object_stores)) {
    const validate = object_store_validators.get(store_name);
    if (validate === undefined) {
      // Unreachable through a restore, which matches the store sets first; it is here so a store added to the schema without a validator is refused instead of restored unchecked.
      throw new Archive_validation_error({
        location: `the archived store "${store_name}"`,
        detail: "this build has no validator for that store",
      });
    }
    records.forEach((record, index) => {
      run_validator(`the archived record ${store_name}[${index}]`, record, validate);
    });
  }
}

function assert_archived_entries_valid(entries: Record<string, string>): void {
  for (const [key, raw_value] of Object.entries(entries)) {
    const validate = JSON_entry_validators.get(key);
    // An entry with no validator is left alone: the string entries fall back on read by design, and the Backup enumerates storage at runtime, so an archive legitimately carries entries this module has never heard of.
    if (validate === undefined) continue;
    const location = `the archived entry "${key}"`;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw_value);
    } catch (caught_error) {
      throw new Archive_validation_error({
        location,
        detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
        cause: caught_error,
      });
    }
    run_validator(location, parsed, validate);
  }
}

function run_validator<Value_type>(location: string, value: unknown, validate: Record_validator<Value_type>): Value_type {
  try {
    return validate(value);
  } catch (caught_error) {
    if (caught_error instanceof Record_validation_error) {
      throw new Archive_validation_error({
        location: `${location}, field "${caught_error.field_path}"`,
        detail: caught_error.message,
        cause: caught_error,
      });
    }
    throw caught_error;
  }
}
