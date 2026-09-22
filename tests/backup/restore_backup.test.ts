import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";

import { Archive_validation_error } from "@src/backup/archive_validation";
import { Backup_archive_error, build_backup_archive, type Persisted_state } from "@src/backup/backup_archive";
import { Persistence_schema_error } from "@src/backup/persisted_state_transfer";
import { restore_from_backup_file } from "@src/backup/restore_backup";
import {
  conversation_categories_store_name,
  conversations_store_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  open_thinking_machines_database,
  person_information_store_name,
  tool_results_store_name,
} from "@src/storage/indexed_db";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";
import { read_usage_records, usage_records_storage_key } from "@src/storage/usage_records_store";
import { users_storage_key } from "@src/storage/user_store";

const created_at = new Date("2026-01-01T00:00:00.000Z");

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

async function put_raw_record(store_name: string, record: unknown): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(store_name).put(record);
    });
  } finally {
    database.close();
  }
}

async function get_all_raw_records(store_name: string): Promise<unknown[]> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<unknown[]>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readonly");
      const request = transaction.objectStore(store_name).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

async function backup_file(state: Persisted_state, name = "OTIS_backup.zip"): Promise<File> {
  const archive = await build_backup_archive(state, created_at);
  return new File([archive.slice()], name);
}

function conversation_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    conversation_id: "conversation-1",
    user_id: "u1",
    intent_id: "discuss",
    created_at: "2026-01-01T00:00:00.000Z",
    conversation_opening: {},
    turns: [
      {
        turn_id: "turn-1",
        intent_id: "discuss",
        user_prompt: "hi",
        turn_status: "complete",
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ],
    ...overrides,
  };
}

function category_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    category_id: "category-1",
    user_id: "u1",
    name: "Category",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function notebook_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { user_id: "u1", pages: { "The sea": "text" }, ...overrides };
}

function person_information_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { user_id: "u1", content: "notes", ...overrides };
}

function meeting_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user_id: "u1",
    meeting_kind: "meet_otis",
    wrapped: false,
    created_at: "2026-01-01T00:00:00.000Z",
    turns: [],
    ...overrides,
  };
}

function custom_style_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    style_id: "style-1",
    user_id: "u1",
    world_id: "world-1",
    display_name: "Style",
    created_at: "2026-01-01T00:00:00.000Z",
    image_blob: new Blob(["x"], { type: "image/avif" }),
    settings: {},
    ...overrides,
  };
}

function tool_result_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    turn_id: "turn-1",
    tool_use_id: "tool-1",
    tool_name: "tool",
    result: { outcome: "ok", record: {} },
    ...overrides,
  };
}

function user_roster_entry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user_id: "u1",
    username: "Robin",
    language: null,
    theme: null,
    visual_representation: null,
    reading_font: null,
    code_font: null,
    font_size: null,
    expert_world_ids: [],
    watch_time_by_world: {},
    blank_screen_color: null,
    wide_column: false,
    prompt_box_maximized: false,
    ...overrides,
  };
}

function usage_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "call_model",
    round: 0,
    model: "claude-sonnet-5",
    message_id: "msg_1",
    usage: { input_tokens: 1, output_tokens: 2 },
    ...overrides,
  };
}

function valid_state(): Persisted_state {
  return {
    object_stores: {
      [conversations_store_name]: [conversation_record()],
      [conversation_categories_store_name]: [category_record()],
      [notebooks_store_name]: [notebook_record()],
      [person_information_store_name]: [person_information_record()],
      [meetings_store_name]: [meeting_record()],
      [custom_styles_store_name]: [custom_style_record()],
      [tool_results_store_name]: [tool_result_record()],
    },
    local_storage: {
      [users_storage_key]: JSON.stringify([user_roster_entry()]),
      [usage_records_storage_key]: JSON.stringify([usage_record()]),
    },
  };
}

const seven_store_names = [
  conversations_store_name,
  conversation_categories_store_name,
  notebooks_store_name,
  person_information_store_name,
  meetings_store_name,
  custom_styles_store_name,
  tool_results_store_name,
];

describe("restore_backup — restore_from_backup_file", () => {
  let received_failures: Storage_failure[];
  let confirm_overwrite: Mock<(created_at: Date) => boolean>;

  beforeEach(async () => {
    await reset_database();
    window.localStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
    confirm_overwrite = vi.fn<(created_at: Date) => boolean>().mockReturnValue(true);
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("a valid archive restores, replacing the seeded state", async () => {
    await put_raw_record(conversations_store_name, conversation_record({ conversation_id: "seeded", user_id: "u9" }));
    window.localStorage.setItem(users_storage_key, "seeded-users");

    const outcome = await restore_from_backup_file(await backup_file(valid_state()), confirm_overwrite);

    expect(outcome).toBe("restored");
    expect(confirm_overwrite).toHaveBeenCalledTimes(1);
    expect(confirm_overwrite).toHaveBeenCalledWith(created_at);
    expect(await get_all_raw_records(conversations_store_name)).toEqual([conversation_record()]);
    expect(window.localStorage.getItem(users_storage_key)).toBe(valid_state().local_storage[users_storage_key]);
    expect(received_failures).toHaveLength(0);
  });

  it("a cancelled restore changes nothing", async () => {
    const seeded_conversation = conversation_record({ conversation_id: "seeded", user_id: "u9" });
    await put_raw_record(conversations_store_name, seeded_conversation);

    confirm_overwrite.mockReturnValue(false);
    const outcome = await restore_from_backup_file(await backup_file(valid_state()), confirm_overwrite);

    expect(outcome).toBe("cancelled");
    expect(await get_all_raw_records(conversations_store_name)).toEqual([seeded_conversation]);
    expect(window.localStorage.getItem(users_storage_key)).toBeNull();
    expect(received_failures).toHaveLength(0);
  });

  it("a damaged archived record is refused before the confirmation", async () => {
    const state = valid_state();
    (state.object_stores[conversations_store_name]![0] as Record<string, unknown>).turns = [{}];

    const seeded_conversation = conversation_record({ conversation_id: "seeded", user_id: "u9" });
    await put_raw_record(conversations_store_name, seeded_conversation);
    window.localStorage.setItem(users_storage_key, "seeded-users");

    let caught: unknown;
    try {
      await restore_from_backup_file(await backup_file(state), confirm_overwrite);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect(caught).not.toBeInstanceOf(Storage_failure);
    expect((caught as Archive_validation_error).message).toContain("conversations[0]");
    expect((caught as Archive_validation_error).message).toContain('field "turns[0].turn_id"');
    expect(confirm_overwrite).not.toHaveBeenCalled();
    for (const store_name of seven_store_names) {
      const expected = store_name === conversations_store_name ? [seeded_conversation] : [];
      expect(await get_all_raw_records(store_name)).toEqual(expected);
    }
    expect(window.localStorage.getItem(users_storage_key)).toBe("seeded-users");
    expect(received_failures).toHaveLength(0);
  });

  it("a damaged archived JSON entry is refused the same way", async () => {
    const state = valid_state();
    const damaged_user = user_roster_entry();
    delete damaged_user.username;
    state.local_storage[users_storage_key] = JSON.stringify([damaged_user]);

    let caught: unknown;
    try {
      await restore_from_backup_file(await backup_file(state), confirm_overwrite);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain(users_storage_key);
    expect((caught as Archive_validation_error).message).toContain('field "[0].username"');
    expect(confirm_overwrite).not.toHaveBeenCalled();
    expect(received_failures).toHaveLength(0);
    expect(await get_all_raw_records(conversations_store_name)).toEqual([]);
    expect(window.localStorage.getItem(users_storage_key)).toBeNull();
  });

  it("a JSON.parse failure of an archived entry is refused the same way", async () => {
    const state = valid_state();
    state.local_storage[usage_records_storage_key] = "{";

    let caught: unknown;
    try {
      await restore_from_backup_file(await backup_file(state), confirm_overwrite);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain(usage_records_storage_key);
    expect(confirm_overwrite).not.toHaveBeenCalled();
    expect(await get_all_raw_records(conversations_store_name)).toEqual([]);
    expect(window.localStorage.getItem(usage_records_storage_key)).toBeNull();
  });

  it("the store-set check still runs first", async () => {
    const state = valid_state();
    delete state.object_stores[tool_results_store_name];

    let caught: unknown;
    try {
      await restore_from_backup_file(await backup_file(state), confirm_overwrite);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Persistence_schema_error);
    expect(caught).not.toBeInstanceOf(Archive_validation_error);
    expect(confirm_overwrite).not.toHaveBeenCalled();
  });

  it("an unreadable file is still refused as before", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "not_a_backup.zip");

    let caught: unknown;
    try {
      await restore_from_backup_file(file, confirm_overwrite);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Backup_archive_error);
    expect((caught as Backup_archive_error).failure).toBe("unreadable");
    expect(confirm_overwrite).not.toHaveBeenCalled();
  });

  it("a custom style with its Blob passes the check", async () => {
    const outcome = await restore_from_backup_file(await backup_file(valid_state()), confirm_overwrite);
    expect(outcome).toBe("restored");
    expect(received_failures).toHaveLength(0);
  });

  it("the string entries survive a restore unvalidated", async () => {
    const state = valid_state();
    state.local_storage["thinking_machines.otis_model"] = "nonsense";

    const outcome = await restore_from_backup_file(await backup_file(state), confirm_overwrite);

    expect(outcome).toBe("restored");
    expect(window.localStorage.getItem("thinking_machines.otis_model")).toBe("nonsense");
  });

  it("the restored ledger is the one the store reads", async () => {
    const state = valid_state();
    state.local_storage[usage_records_storage_key] = JSON.stringify([
      usage_record({ message_id: "msg_1" }),
      usage_record({ message_id: "msg_2" }),
    ]);

    const outcome = await restore_from_backup_file(await backup_file(state), confirm_overwrite);

    expect(outcome).toBe("restored");
    expect(read_usage_records()).toEqual([
      usage_record({ message_id: "msg_1" }),
      usage_record({ message_id: "msg_2" }),
    ]);
    expect(received_failures).toHaveLength(0);
  });
});
