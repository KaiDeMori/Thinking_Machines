import { register_otis_console } from "./otis_console";

async function tabula_rasa(): Promise<void> {
  if (!confirm('Delete all localStorage and IndexedDBs? This cannot be undone.')) {
    console.log('Cancelled');
    return;
  }

  localStorage.clear();
  console.log('✓ localStorage cleared');

  try {
    const dbs = await indexedDB.databases();
    for (const db of dbs) {
      if (db.name) indexedDB.deleteDatabase(db.name);
    }
    console.log(`✓ ${dbs.length} IndexedDB(s) deleted`);
  } catch (error) {
    console.error('Error deleting IndexedDBs:', error);
  }

  console.log('tabula_rasa complete');
}

export function install_storage_reset_console_helper(): void {
  register_otis_console({ tabula_rasa });
}
