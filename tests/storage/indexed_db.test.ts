import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import {
  conversation_categories_store_name,
  conversations_by_category_index_name,
  conversations_store_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  open_personal_data_database,
  person_information_store_name,
  tool_results_by_turn_index_name,
  tool_results_store_name,
} from "@src/storage/indexed_db";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("indexed_db — create_object_stores", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("creates exactly the seven stores", async () => {
    const database = await open_personal_data_database();
    try {
      expect(Array.from(database.objectStoreNames).sort()).toEqual(
        [
          conversations_store_name,
          conversation_categories_store_name,
          notebooks_store_name,
          person_information_store_name,
          meetings_store_name,
          custom_styles_store_name,
          tool_results_store_name,
        ].sort(),
      );
    } finally {
      database.close();
    }
  });

  it("opens at version 1", async () => {
    const database = await open_personal_data_database();
    try {
      expect(database.version).toBe(1);
    } finally {
      database.close();
    }
  });

  it("opens named otis_dio_personal_data", async () => {
    const database = await open_personal_data_database();
    try {
      expect(database.name).toBe("otis_dio_personal_data");
    } finally {
      database.close();
    }
  });

  it("keys conversations by conversation_id, with exactly the by_category index on category_id", async () => {
    const database = await open_personal_data_database();
    try {
      const transaction = database.transaction(conversations_store_name, "readonly");
      const store = transaction.objectStore(conversations_store_name);
      expect(store.keyPath).toBe("conversation_id");
      expect(Array.from(store.indexNames)).toEqual([conversations_by_category_index_name]);
      expect(store.index(conversations_by_category_index_name).keyPath).toBe("category_id");
    } finally {
      database.close();
    }
  });

  it("keys conversation_categories by category_id, with no index", async () => {
    const database = await open_personal_data_database();
    try {
      const store = database.transaction(conversation_categories_store_name, "readonly").objectStore(conversation_categories_store_name);
      expect(store.keyPath).toBe("category_id");
      expect(Array.from(store.indexNames)).toEqual([]);
    } finally {
      database.close();
    }
  });

  it("keys notebooks by notebook_id, with no index", async () => {
    const database = await open_personal_data_database();
    try {
      const store = database.transaction(notebooks_store_name, "readonly").objectStore(notebooks_store_name);
      expect(store.keyPath).toBe("notebook_id");
      expect(Array.from(store.indexNames)).toEqual([]);
    } finally {
      database.close();
    }
  });

  it("keys person_information by person_information_id, with no index", async () => {
    const database = await open_personal_data_database();
    try {
      const store = database
        .transaction(person_information_store_name, "readonly")
        .objectStore(person_information_store_name);
      expect(store.keyPath).toBe("person_information_id");
      expect(Array.from(store.indexNames)).toEqual([]);
    } finally {
      database.close();
    }
  });

  it("keys meetings by meeting_kind, with no index", async () => {
    const database = await open_personal_data_database();
    try {
      const store = database.transaction(meetings_store_name, "readonly").objectStore(meetings_store_name);
      expect(store.keyPath).toBe("meeting_kind");
      expect(Array.from(store.indexNames)).toEqual([]);
    } finally {
      database.close();
    }
  });

  it("keys custom_styles by style_id, with no index", async () => {
    const database = await open_personal_data_database();
    try {
      const store = database.transaction(custom_styles_store_name, "readonly").objectStore(custom_styles_store_name);
      expect(store.keyPath).toBe("style_id");
      expect(Array.from(store.indexNames)).toEqual([]);
    } finally {
      database.close();
    }
  });

  it("keys tool_results by [turn_id, tool_use_id], with exactly the by_turn_id index", async () => {
    const database = await open_personal_data_database();
    try {
      const store = database.transaction(tool_results_store_name, "readonly").objectStore(tool_results_store_name);
      expect(store.keyPath).toEqual(["turn_id", "tool_use_id"]);
      expect(Array.from(store.indexNames)).toEqual([tool_results_by_turn_index_name]);
    } finally {
      database.close();
    }
  });
});
