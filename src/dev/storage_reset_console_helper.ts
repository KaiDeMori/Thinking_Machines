import { register_otis_console } from "./otis_console";
import { storage_prefix } from "../storage/storage_prefix";
import { anthropic_api_key_storage_key } from "../storage/technical_config_storage";

function delete_indexed_database(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      console.warn(`Deletion of ${name} is blocked by an open connection; it completes once that connection closes.`);
    };
  });
}

async function tabula_rasa(): Promise<void> {
  if (!confirm('Delete every localStorage entry and every IndexedDB database whose name starts with otis_dio_? This cannot be undone.')) {
    console.log('Cancelled');
    return;
  }
  await delete_prefixed_storage([]);
  console.log('tabula_rasa complete');
}

/** Keeps the API key, so a tester starts over without entering it again. Resolves to whether the deletion ran. */
export async function tabula_not_quite_rasa(): Promise<boolean> {
  if (!confirm('Delete all data Otis has stored in this browser, except the API key? This cannot be undone.')) {
    console.log('Cancelled');
    return false;
  }
  await delete_prefixed_storage([anthropic_api_key_storage_key]);
  console.log('tabula_not_quite_rasa complete');
  return true;
}

async function delete_prefixed_storage(kept_keys: readonly string[]): Promise<void> {
  // Collected before removal, because removing an entry shifts the indices of the entries after it.
  const keys_to_remove: string[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key !== null && key.startsWith(storage_prefix) && !kept_keys.includes(key)) keys_to_remove.push(key);
  }
  for (const key of keys_to_remove) localStorage.removeItem(key);
  console.log(`✓ ${keys_to_remove.length} localStorage entries removed`);

  let deleted_database_count = 0;
  try {
    const databases = await indexedDB.databases();
    for (const database of databases) {
      if (database.name !== undefined && database.name.startsWith(storage_prefix)) {
        try {
          await delete_indexed_database(database.name);
          deleted_database_count++;
        } catch (error) {
          console.error(`Error deleting IndexedDB database ${database.name}:`, error);
        }
      }
    }
    console.log(`✓ ${deleted_database_count} IndexedDB databases deleted`);
  } catch (error) {
    console.error('Error listing IndexedDB databases:', error);
  }
}

export function install_storage_reset_console_helper(): void {
  register_otis_console({ tabula_rasa, tabula_not_quite_rasa });
}
