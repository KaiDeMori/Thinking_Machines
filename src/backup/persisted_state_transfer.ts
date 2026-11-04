import {
  await_request,
  copy_store_names,
  open_personal_data_database,
  open_personal_data_database_at_stored_version,
  pagemarks_store_name,
  usage_records_store_name,
} from "../storage/indexed_db";
import {
  anthropic_api_key_storage_key,
  API_key_removal_flag_storage_key,
  first_startup_language_storage_key,
  OpenAI_API_key_storage_key,
} from "../storage/technical_config_storage";
import { logging_enabled_storage_key } from "../diagnostics/otis_log";
import { gallery_settings_storage_prefix } from "../dev/gallery_settings_storage_prefix";
import { storage_prefix } from "../storage/storage_prefix";
import { log_uncaught_error } from "../diagnostics/file_log";
import { describe_thrown_value } from "../diagnostics/uncaught_error_logging";
import { Database_upgrade_refused, report_database_upgrade_refusal } from "../storage/database_upgrade_refusal";

/**
 * Moves the whole of the persisted state in one direction or the other: out of the browser to build an archive, or back in to replace everything the browser holds.
 * Both directions enumerate storage at runtime rather than naming each entry — every localStorage key the app owns carries one prefix, and every object store of the database is taken whole — so a store or key added later is carried without this module knowing about it.
 * The copy stores (`copy_store_names`) are one of the two sets of stores it names: they are taken whole like every store, and they exist only in a database the upgrade handler of database version 2 ran in, so an archive may carry them or lack them.
 * The other is `store_names_an_archive_may_lack`: stores added after databases without them already existed, so an archive taken from such a database before the upgrade handler of database version 2 created them lacks them.
 */

// Per install, never part of an archive, and untouched by a restore.
const local_storage_keys_left_alone: readonly string[] = [
  anthropic_api_key_storage_key,
  OpenAI_API_key_storage_key,
  API_key_removal_flag_storage_key,
  first_startup_language_storage_key,
  logging_enabled_storage_key,
];

// Per install as well; the dev gallery writes one key per world and style, so its keys are matched by their prefix.
const local_storage_key_prefixes_left_alone: readonly string[] = [gallery_settings_storage_prefix];

/** The archive does not fit the live schema: it names a set of object stores the live database does not have, lacks one it has, or holds records of a database version this build cannot move up from. */
export class Persistence_schema_error extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "Persistence_schema_error";
  }
}

export function read_backed_up_local_storage(): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const key of backed_up_local_storage_keys()) {
    const value = window.localStorage.getItem(key);
    if (value !== null) entries[key] = value;
  }
  return entries;
}

// Entries outside the backed-up set are skipped, so an archive can never plant a value that a backup would not have taken.
export function replace_backed_up_local_storage(entries: Record<string, string>): void {
  for (const key of backed_up_local_storage_keys()) window.localStorage.removeItem(key);
  for (const [key, value] of Object.entries(entries)) {
    if (is_backed_up_local_storage_key(key)) window.localStorage.setItem(key, value);
  }
}

/**
 * The version a read of the whole database opens it at: `database_version`, the version of this build, as the Backup page reads it; or the version the browser holds, as the update reads it for its Backup before the first open at a raised version, so that no upgrade handler runs before the Backup is made.
 */
export type Version_read_at = "database_version" | "stored_version";

export async function read_all_object_stores(
  read_at: Version_read_at = "database_version",
): Promise<Record<string, unknown[]>> {
  return (await read_all_object_stores_with_database_version(read_at)).object_stores;
}

/** Every record of every object store, with the version of the database they were read at, which gives their shapes: what a Backup names in its manifest. */
export async function read_all_object_stores_with_database_version(
  read_at: Version_read_at = "database_version",
): Promise<{ object_stores: Record<string, unknown[]>; database_version: number }> {
  try {
    const database = await (read_at === "stored_version"
      ? open_personal_data_database_at_stored_version()
      : open_personal_data_database());
    try {
      const store_names = Array.from(database.objectStoreNames);
      const transaction = database.transaction(store_names, "readonly");
      // Every request is issued before the first await, so the transaction never goes idle mid-read.
      const requests = store_names.map((store_name) => ({
        store_name,
        request: transaction.objectStore(store_name).getAll() as IDBRequest<unknown[]>,
      }));
      const object_stores: Record<string, unknown[]> = {};
      for (const { store_name, request } of requests) object_stores[store_name] = await await_request(request);
      return { object_stores, database_version: database.version };
    } finally {
      database.close();
    }
  } catch (error) {
    // The page that calls this catches the failure to show it, so it never reaches the global unhandled-rejection logging and would otherwise leave no trace at all.
    log_uncaught_error({ source: "read_all_object_stores", detail: describe_thrown_value(error) });
    halt_on_database_upgrade_refusal(error);
    throw error;
  }
}

export async function read_live_object_store_names(): Promise<string[]> {
  try {
    const database = await open_personal_data_database();
    try {
      return Array.from(database.objectStoreNames);
    } finally {
      database.close();
    }
  } catch (error) {
    // The page that calls this catches the failure to show it, so it never reaches the global unhandled-rejection logging and would otherwise leave no trace at all.
    log_uncaught_error({ source: "read_live_object_store_names", detail: describe_thrown_value(error) });
    halt_on_database_upgrade_refusal(error);
    throw error;
  }
}

/**
 * Stops the application on a database whose schema version this build does not open, rather than letting the page report it as an ordinary backup failure.
 * No path reaches this while the application opens the database through the storage seam at boot, which refuses such a version before any page can be shown. It stands so that the safety of this module rests on its own behaviour instead of on that ordering, which nothing enforces.
 */
function halt_on_database_upgrade_refusal(error: unknown): void {
  if (error instanceof Database_upgrade_refused) report_database_upgrade_refusal(error);
}

const store_names_an_archive_may_lack: readonly string[] = [usage_records_store_name, pagemarks_store_name];

// A copy store counts on neither side: a Backup from before database version 2, or from a database created at version 2, lacks it, and a Backup from a database the upgrade handler ran in carries it. A store an archive may lack counts only where the archive holds it, and the restore leaves it empty where the archive lacks it.
export function assert_store_sets_match(live_store_names: readonly string[], archived_store_names: readonly string[]): void {
  const live = new Set(live_store_names);
  const archived = new Set(archived_store_names);
  const missing = live_store_names.filter(
    (name) => !archived.has(name) && !copy_store_names.includes(name) && !store_names_an_archive_may_lack.includes(name),
  );
  const unknown = archived_store_names.filter((name) => !live.has(name) && !copy_store_names.includes(name));
  if (missing.length === 0 && unknown.length === 0) return;
  throw new Persistence_schema_error(
    `Object stores missing from the archive: [${missing.join(", ")}]; unknown to this app: [${unknown.join(", ")}].`,
  );
}

// One transaction across every store: each is cleared and refilled, and the whole replacement lands or none of it does. A copy store or a store of `store_names_an_archive_may_lack` the archive lacks is left empty; an archived copy store the database lacks is not written, and its records stay in the archive file.
export async function replace_all_object_stores(object_stores: Record<string, unknown[]>): Promise<void> {
  const database = await open_personal_data_database();
  try {
    const store_names = Array.from(database.objectStoreNames);
    assert_store_sets_match(store_names, Object.keys(object_stores));
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(store_names, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
      try {
        for (const store_name of store_names) {
          const store = transaction.objectStore(store_name);
          store.clear();
          for (const record of object_stores[store_name] ?? []) store.put(record);
        }
      } catch (error) {
        // A record the store cannot key throws synchronously; without the abort the clears issued so far would commit on their own.
        transaction.abort();
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

export function backed_up_local_storage_keys(): string[] {
  const keys: string[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (key !== null && is_backed_up_local_storage_key(key)) keys.push(key);
  }
  return keys;
}

function is_backed_up_local_storage_key(key: string): boolean {
  return (
    key.startsWith(storage_prefix) &&
    !local_storage_keys_left_alone.includes(key) &&
    !local_storage_key_prefixes_left_alone.some((prefix) => key.startsWith(prefix))
  );
}
