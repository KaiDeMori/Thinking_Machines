import { await_request, run_write_transaction } from "../storage/indexed_db";
import type { Prefixed_storage_identifier } from "../storage/storage_prefix";

// A database of its own, apart from the personal data database: the log is diagnostics, never backed up or restored.
const log_database_name: Prefixed_storage_identifier = "otis_dio_log";
const log_database_version = 1;
const log_entries_store_name = "log_entries";
const max_stored_log_entries = 500;

export interface Stored_log_entry {
  key: string;
  text: string;
}

let database_promise: Promise<IDBDatabase> | null = null;

// Writes queue behind one another so entries land in call order although each write is asynchronous. A failed write is dropped and never breaks the chain.
let write_chain: Promise<void> = Promise.resolve();

export function append_log_entry_to_browser_store(key: string, text: string): void {
  write_chain = write_chain.then(() => write_entry({ key, text })).catch(() => {});
}

export async function read_browser_log_as_markdown(): Promise<string> {
  return render_log_entries_as_markdown(await read_all_entries());
}

// Entries stay verbatim; a heading marks every change of log key, so a run of one conversation's entries reads like that conversation's own log file.
export function render_log_entries_as_markdown(entries: readonly Stored_log_entry[]): string {
  const parts: string[] = [];
  let current_key: string | null = null;
  for (const entry of entries) {
    if (entry.key !== current_key) {
      parts.push(`# ${entry.key}\n\n`);
      current_key = entry.key;
    }
    parts.push(entry.text);
  }
  return parts.join("");
}

async function write_entry(entry: Stored_log_entry): Promise<void> {
  const database = await open_log_database();
  await run_write_transaction(database, log_entries_store_name, (store) => {
    store.add(entry);
    const count_request = store.count();
    count_request.onsuccess = () =>
      delete_oldest_entries(store, count_request.result - max_stored_log_entries);
  });
}

function delete_oldest_entries(store: IDBObjectStore, excess: number): void {
  if (excess <= 0) return;
  let remaining = excess;
  const cursor_request = store.openCursor();
  cursor_request.onsuccess = () => {
    const cursor = cursor_request.result;
    if (!cursor || remaining <= 0) return;
    cursor.delete();
    remaining -= 1;
    cursor.continue();
  };
}

async function read_all_entries(): Promise<Stored_log_entry[]> {
  try {
    const database = await open_log_database();
    const transaction = database.transaction(log_entries_store_name, "readonly");
    return await await_request(transaction.objectStore(log_entries_store_name).getAll());
  } catch {
    return [];
  }
}

function open_log_database(): Promise<IDBDatabase> {
  if (!database_promise) {
    database_promise = new Promise((resolve, reject) => {
      const open_request = indexedDB.open(log_database_name, log_database_version);
      open_request.onupgradeneeded = () => {
        open_request.result.createObjectStore(log_entries_store_name, { autoIncrement: true });
      };
      open_request.onsuccess = () => {
        const database = open_request.result;
        // Releases the connection when the database is deleted underneath it (the storage reset), so the deletion is never blocked by this open handle.
        database.onversionchange = () => {
          database.close();
          database_promise = null;
        };
        resolve(database);
      };
      open_request.onerror = () => reject(open_request.error);
    });
    database_promise.catch(() => {
      database_promise = null;
    });
  }
  return database_promise;
}
