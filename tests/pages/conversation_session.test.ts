import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import { begin_new_conversation_session } from "@src/pages/conversation_session";
import { available_intents } from "@src/otis/otis_prose_layers";
import { conversations_store_name, open_personal_data_database } from "@src/storage/indexed_db";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

async function get_raw_record(key: IDBValidKey): Promise<unknown> {
  const database = await open_personal_data_database();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(conversations_store_name, "readonly");
      const request = transaction.objectStore(conversations_store_name).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

describe("conversation_session — begin_new_conversation_session", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await reset_database();
  });

  it("persist_if_needed stores a conversation whose raw record has exactly the keys conversation_id, intent_id, created_at, conversation_opening, and turns", async () => {
    const session = begin_new_conversation_session(available_intents[0]);

    await session.persist_if_needed();

    const raw = (await get_raw_record(session.get_conversation_id())) as Record<string, unknown>;
    expect(raw).not.toBeUndefined();
    expect(Object.keys(raw).sort()).toEqual(
      ["conversation_id", "intent_id", "created_at", "conversation_opening", "turns"].sort(),
    );
  });
});
