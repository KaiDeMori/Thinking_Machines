import type { Message_param, Usage } from "@src/anthropic/anthropic_types";
import { read_all_object_stores } from "@src/backup/persisted_state_transfer";
import type { Stored_meeting_turn } from "@src/storage/meeting_store";
import { clear_storage_failure_handler } from "@src/storage/seam/storage_failure";
import type { Usage_record } from "@src/storage/usage_records_store";

export const sample_timestamp = "2026-02-01T10:00:00.000Z";
export const sample_opening: Message_param = { role: "user", content: "opening" };

export const sample_usage_record: Usage_record = {
  recorded_at: sample_timestamp,
  purpose: "turn",
  round: 1,
  model: "model_one",
  message_id: "message_one",
  usage: { input_tokens: 1, output_tokens: 2 } as unknown as Usage,
};

export const sample_meeting_turn: Stored_meeting_turn = {
  turn_id: "meeting_turn_one",
  user_message: "message",
  wraps: false,
  created_at: sample_timestamp,
  messages: [{ role: "user", content: "message" }],
  message_id: "meeting_message_one",
};

async function delete_all_databases(): Promise<void> {
  for (const database of await indexedDB.databases()) {
    const database_name = database.name;
    if (database_name === undefined) continue;
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(database_name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

export async function clear_all_storage(): Promise<void> {
  window.localStorage.clear();
  await delete_all_databases();
}

// Every test starts on empty storage, with no storage failure handler installed, and leaves no spy behind.
export function reset_storage_around_every_test(): void {
  beforeEach(async () => {
    await clear_all_storage();
    clear_storage_failure_handler();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clear_storage_failure_handler();
  });
}

export function local_storage_entries(): Record<string, string> {
  const entries: Record<string, string> = {};
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (key !== null) entries[key] = window.localStorage.getItem(key) ?? "";
  }
  return entries;
}

interface Storage_snapshot {
  local_storage: Record<string, string>;
  object_stores: Record<string, unknown[]>;
}

export async function snapshot_storage(): Promise<Storage_snapshot> {
  return { local_storage: local_storage_entries(), object_stores: await read_all_object_stores() };
}
