import {
  await_request,
  open_thinking_machines_database,
  run_write_transaction,
  user_profiles_store_name,
} from "./indexed_db";

// The per-user "model of the user": the character sheet (seeded at onboarding, grows across
// sessions) and the active user_situation. Both are thin seams now — onboarding writes
// placeholders and the prompt assembler reads them; richer seeding and multiple situation
// presets arrive in later milestones (see planning/data_and_storage.md and
// planning/new_user_onboarding.md).

export interface User_situation {
  location: string;
  description: string;
}

export interface Stored_user_profile {
  user_id: string;
  character_sheet: string | null;
  user_situation: User_situation | null;
}

export async function read_user_profile(user_id: string): Promise<Stored_user_profile | null> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(user_profiles_store_name, "readonly");
    const store = transaction.objectStore(user_profiles_store_name);
    const profile = await await_request(store.get(user_id) as IDBRequest<Stored_user_profile | undefined>);
    return profile ?? null;
  } finally {
    database.close();
  }
}

export async function write_character_sheet(user_id: string, character_sheet: string): Promise<void> {
  await update_profile(user_id, (profile) => ({ ...profile, character_sheet }));
}

export async function write_user_situation(user_id: string, user_situation: User_situation): Promise<void> {
  await update_profile(user_id, (profile) => ({ ...profile, user_situation }));
}

async function update_profile(
  user_id: string,
  change: (profile: Stored_user_profile) => Stored_user_profile,
): Promise<void> {
  const existing = await read_user_profile(user_id);
  const next = change(existing ?? { user_id, character_sheet: null, user_situation: null });
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, user_profiles_store_name, (store) => store.put(next));
  } finally {
    database.close();
  }
}
