import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import { install_conversation_history_console_helper } from "@src/dev/conversation_history_console_helper";
import { install_otis_console } from "@src/dev/otis_console";
import { validate_stored_conversation_category } from "@src/storage/conversation_category_store";
import { validate_stored_conversation } from "@src/storage/conversation_store";
import { put_record } from "@src/storage/seam/database_seam";
import { conversation_categories_store_name, conversations_store_name } from "@src/storage/indexed_db";

function otis_console(): { list_conversations: () => Promise<void> } {
  return (window as unknown as { otis: { list_conversations: () => Promise<void> } }).otis;
}

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("conversation_history_console_helper — otis.list_conversations", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await reset_database();
    install_conversation_history_console_helper();
    install_otis_console();
  });

  it("with a category and a titled, sorted conversation stored, logs exactly one formatted line", async () => {
    await put_record({
      store_name: conversation_categories_store_name,
      record: { category_id: "x", name: "Physics", created_at: "2026-01-01T00:00:00.000Z" },
      validate: validate_stored_conversation_category,
    });
    await put_record({
      store_name: conversations_store_name,
      record: {
        conversation_id: "c1",
        intent_id: "learn_about",
        created_at: "2026-01-01T00:00:00.000Z",
        conversation_opening: { role: "user", content: "opening" } as Message_param,
        turns: [],
        title: "Sea",
        category_id: "x",
      },
      validate: validate_stored_conversation,
    });
    const log_spy = vi.spyOn(console, "log").mockImplementation(() => {});

    await otis_console().list_conversations();

    expect(log_spy).toHaveBeenCalledWith("c1  2026-01-01T00:00:00.000Z  [Physics]  Sea");
    log_spy.mockRestore();
  });

  it("with an empty localStorage and a fresh database, logs 'No conversations stored yet.' and never logs 'No current user.'", async () => {
    const log_spy = vi.spyOn(console, "log").mockImplementation(() => {});

    await otis_console().list_conversations();

    expect(log_spy).toHaveBeenCalledWith("No conversations stored yet.");
    expect(log_spy).not.toHaveBeenCalledWith("No current user.");
    log_spy.mockRestore();
  });
});
