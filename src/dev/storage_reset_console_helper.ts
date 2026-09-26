import { register_otis_console } from "./otis_console";
import { storage_prefix } from "../storage/storage_prefix";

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

  // Collected before removal, because removing an entry shifts the indices of the entries after it.
  const keys_to_remove: string[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key !== null && key.startsWith(storage_prefix)) keys_to_remove.push(key);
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

  console.log('tabula_rasa complete');
}

export function install_storage_reset_console_helper(): void {
  register_otis_console({ tabula_rasa });
}
