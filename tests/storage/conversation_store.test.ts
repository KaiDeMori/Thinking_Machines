import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  append_turn_step,
  compare_by_created_at,
  count_conversations,
  create_conversation,
  Conversation_absent_error,
  delete_conversation,
  mark_turn_revealed,
  move_conversations,
  read_active_conversation,
  read_conversation_by_id,
  read_all_conversations,
  remove_awaiting_reply_turns,
  sort_conversation,
  sort_conversation_step,
  Turn_absent_error,
  update_conversation_intent,
  validate_stored_conversation,
  type Stored_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import {
  conversation_categories_store_name,
  conversations_store_name,
  open_personal_data_database,
  tool_results_store_name,
} from "@src/storage/indexed_db";
import { run_storage_transaction_steps } from "@src/storage/seam/database_seam";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import type { Message_param } from "@src/anthropic/anthropic_types";

describe("conversation_store — compare_by_created_at", () => {
  it("orders records oldest first by their ISO creation time", () => {
    const records = [
      { created_at: "2026-03-12T21:14:00.000Z" },
      { created_at: "2025-11-02T08:00:00.000Z" },
      { created_at: "2026-01-01T00:00:00.000Z" },
    ];
    expect(records.sort(compare_by_created_at).map((record) => record.created_at)).toEqual([
      "2025-11-02T08:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
      "2026-03-12T21:14:00.000Z",
    ]);
  });

  it("treats equal creation times as equal", () => {
    expect(
      compare_by_created_at({ created_at: "2026-01-01T00:00:00.000Z" }, { created_at: "2026-01-01T00:00:00.000Z" }),
    ).toBe(0);
  });
});

describe("conversation_store — validate_stored_conversation", () => {
  function record_of(conversation_id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      conversation_id,
      intent_id: "learn_about",
      created_at: "2026-01-01T00:00:00.000Z",
      conversation_opening: { role: "user", content: "opening" },
      turns: [],
      ...extra,
    };
  }

  it("answers a record deep-equal to its input", () => {
    const input = record_of("c1");
    expect(validate_stored_conversation(input)).toEqual(input);
  });

  it("drops a field the validator does not know", () => {
    const validated = validate_stored_conversation(record_of("c1", { unknown_field: "x" }));
    expect(Object.hasOwn(validated, "unknown_field")).toBe(false);
  });
});

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

async function put_raw_record(store_name: string, record: unknown): Promise<void> {
  const database = await open_personal_data_database();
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

async function get_raw_record(store_name: string, key: IDBValidKey): Promise<unknown> {
  const database = await open_personal_data_database();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readonly");
      const request = transaction.objectStore(store_name).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

async function get_all_raw_records(store_name: string): Promise<unknown[]> {
  const database = await open_personal_data_database();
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

function raw_conversation(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    conversation_id: "conversation-1",
    intent_id: "discuss",
    created_at: "2026-01-01T00:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns: [],
    ...overrides,
  };
}

function raw_turn(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    turn_id: "turn-1",
    intent_id: "discuss",
    user_prompt: "hello",
    turn_status: "awaiting_reply",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function raw_category(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    category_id: "category-1",
    name: "Category",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function raw_tool_result(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    turn_id: "turn-1",
    tool_use_id: "tool-1",
    tool_name: "tool",
    result: { outcome: "ok", record: {} },
    ...overrides,
  };
}

async function expect_storage_failure_naming_field(promise: Promise<unknown>, field_path: string): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Storage_failure);
  expect((caught as Storage_failure).message).toContain(`field "${field_path}"`);
}

async function expect_conversation_absent_error(promise: Promise<unknown>, conversation_id: string): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Conversation_absent_error);
  expect(caught).not.toBeInstanceOf(Storage_failure);
  expect((caught as Conversation_absent_error).message).toContain(`"${conversation_id}"`);
}

async function expect_turn_absent_error(
  promise: Promise<unknown>,
  conversation_id: string,
  turn_id: string,
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Turn_absent_error);
  expect(caught).not.toBeInstanceOf(Storage_failure);
  expect((caught as Turn_absent_error).message).toContain(`"${conversation_id}"`);
  expect((caught as Turn_absent_error).message).toContain(`"${turn_id}"`);
}

describe("conversation_store — database", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    window.localStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  describe("reads", () => {
    it("read_conversation_by_id returns null for an id with no record, and the halt handler is not called", async () => {
      expect(await read_conversation_by_id("conversation-missing")).toBeNull();
      expect(received_failures).toHaveLength(0);
    });

    it("read_all_conversations and count_conversations answer empty and 0 with nothing stored", async () => {
      expect(await read_all_conversations()).toEqual([]);
      expect(await count_conversations()).toBe(0);
    });

    it("create_conversation stores the record, returns it, and read_conversation_by_id reads it back", async () => {
      const conversation = await create_conversation({
        conversation_id: "conversation-created",
        intent_id: "discuss",
        conversation_opening: { role: "user", content: "opening" } as Message_param,
      });
      expect(conversation.turns).toEqual([]);

      const read_back = await read_conversation_by_id("conversation-created");
      expect(read_back?.conversation_id).toBe("conversation-created");
      expect(read_back?.intent_id).toBe("discuss");
      expect(read_back?.conversation_opening).toEqual({ role: "user", content: "opening" });
      expect(read_back?.turns).toEqual([]);
    });

    it("the raw record create_conversation writes has exactly the keys conversation_id, intent_id, created_at, conversation_opening, and turns", async () => {
      await create_conversation({
        conversation_id: "c1",
        intent_id: "learn_about",
        conversation_opening: { role: "user", content: "opening" } as Message_param,
      });

      const raw = (await get_raw_record(conversations_store_name, "c1")) as Record<string, unknown>;
      expect(Object.keys(raw).sort()).toEqual(
        ["conversation_id", "intent_id", "created_at", "conversation_opening", "turns"].sort(),
      );
    });

    it("read_all_conversations answers every stored conversation, oldest created_at first", async () => {
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: "a", created_at: "2026-03-01T00:00:00.000Z" }));
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: "b", created_at: "2026-01-01T00:00:00.000Z" }));
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: "c", created_at: "2026-02-01T00:00:00.000Z" }));

      const conversations = await read_all_conversations();
      expect(conversations.map((conversation) => conversation.conversation_id)).toEqual(["b", "c", "a"]);
    });

    it("count_conversations answers the whole store's count", async () => {
      expect(await count_conversations()).toBe(0);
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: "a" }));
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: "b" }));
      expect(await count_conversations()).toBe(2);
    });
  });

  describe("validation", () => {
    it("a stored conversation whose first turn has no turn_id raises a Storage_failure naming turns[0].turn_id, and the halt handler is called exactly once", async () => {
      await put_raw_record(conversations_store_name, {
        conversation_id: "conversation-bad-turn-id",
        intent_id: "discuss",
        created_at: "2026-01-01T00:00:00.000Z",
        conversation_opening: { role: "user", content: "opening" },
        turns: [{ intent_id: "discuss", user_prompt: "hi", turn_status: "awaiting_reply", created_at: "2026-01-01T00:00:00.000Z" }],
      });

      await expect_storage_failure_naming_field(read_conversation_by_id("conversation-bad-turn-id"), "turns[0].turn_id");
      expect(received_failures).toHaveLength(1);
    });

    it("a stored conversation whose conversation_opening is a string raises a Storage_failure naming conversation_opening", async () => {
      await put_raw_record(conversations_store_name, {
        conversation_id: "conversation-bad-opening",
        intent_id: "discuss",
        created_at: "2026-01-01T00:00:00.000Z",
        conversation_opening: "not an object",
        turns: [],
      });

      await expect_storage_failure_naming_field(read_conversation_by_id("conversation-bad-opening"), "conversation_opening");
    });

    it("a stored turn whose messages is an object rather than an array raises a Storage_failure naming turns[0].messages", async () => {
      await put_raw_record(conversations_store_name, {
        conversation_id: "conversation-bad-messages",
        intent_id: "discuss",
        created_at: "2026-01-01T00:00:00.000Z",
        conversation_opening: { role: "user", content: "opening" },
        turns: [
          {
            turn_id: "turn-1",
            intent_id: "discuss",
            user_prompt: "hi",
            turn_status: "awaiting_reply",
            created_at: "2026-01-01T00:00:00.000Z",
            messages: {},
          },
        ],
      });

      await expect_storage_failure_naming_field(read_conversation_by_id("conversation-bad-messages"), "turns[0].messages");
    });

    it("a conversation_opening that is an object of any inner shape reads back without complaint, because SDK types are validated by container only", async () => {
      const conversation_opening = { anything: "goes", nested: { value: 1 } };
      await put_raw_record(
        conversations_store_name,
        raw_conversation({ conversation_id: "conversation-loose-opening", conversation_opening }),
      );

      const read_back = await read_conversation_by_id("conversation-loose-opening");
      expect(read_back?.conversation_opening).toEqual(conversation_opening);
    });

    it("a stored turn whose turn_status is outside the three literals raises a Storage_failure naming turns[0].turn_status", async () => {
      await put_raw_record(
        conversations_store_name,
        raw_conversation({
          conversation_id: "conversation-bad-status",
          turns: [raw_turn({ turn_status: "not_a_real_status" })],
        }),
      );

      await expect_storage_failure_naming_field(read_conversation_by_id("conversation-bad-status"), "turns[0].turn_status");
    });

    it("a stored turn whose resolved_status.status is unknown raises a Storage_failure naming turns[0].resolved_status.status", async () => {
      await put_raw_record(
        conversations_store_name,
        raw_conversation({
          conversation_id: "conversation-bad-resolved-status",
          turns: [raw_turn({ turn_status: "complete", resolved_status: { status: "not_a_real_kind" } })],
        }),
      );

      await expect_storage_failure_naming_field(
        read_conversation_by_id("conversation-bad-resolved-status"),
        "turns[0].resolved_status.status",
      );
    });

    it("a resolved_status of tool_rounds_exhausted with a non-number round_limit raises a Storage_failure naming turns[0].resolved_status.round_limit", async () => {
      await put_raw_record(
        conversations_store_name,
        raw_conversation({
          conversation_id: "conversation-bad-round-limit",
          turns: [
            raw_turn({ turn_status: "complete", resolved_status: { status: "tool_rounds_exhausted", round_limit: "ten" } }),
          ],
        }),
      );

      await expect_storage_failure_naming_field(
        read_conversation_by_id("conversation-bad-round-limit"),
        "turns[0].resolved_status.round_limit",
      );
    });

    it("a well-formed refused resolved_status reads back with the same keys and no others", async () => {
      await put_raw_record(
        conversations_store_name,
        raw_conversation({
          conversation_id: "conversation-refused",
          turns: [raw_turn({ turn_status: "complete", resolved_status: { status: "refused", explanation: "because" } })],
        }),
      );

      const read_back = await read_conversation_by_id("conversation-refused");
      expect(read_back?.turns[0].resolved_status).toEqual({ status: "refused", explanation: "because" });
      expect(Object.keys(read_back!.turns[0].resolved_status!)).toEqual(["status", "explanation"]);
    });
  });

  describe("mutations on an absent conversation or turn", () => {
    it("each raise-on-absent mutation rejects with a Conversation_absent_error naming the conversation, not a Storage_failure, and the halt handler is not called", async () => {
      const missing_id = "conversation-missing";
      const operations: Array<() => Promise<unknown>> = [
        () => update_conversation_intent(missing_id, "discuss"),
        () => mark_turn_revealed(missing_id, "turn-x"),
        () => sort_conversation(missing_id, { title: "t", summary: "s", category_id: "c" }),
        () => move_conversations([missing_id], "c"),
        () =>
          run_storage_transaction_steps({
            store_names: [conversations_store_name],
            steps: [append_turn_step(missing_id, raw_turn() as unknown as Stored_turn)],
          }),
      ];

      for (const operation of operations) {
        await expect_conversation_absent_error(operation(), missing_id);
      }
      expect(received_failures).toHaveLength(0);
    });

    it("mark_turn_revealed rejects with a Turn_absent_error when the turn is not in the conversation, not a Storage_failure, and leaves the conversation unchanged", async () => {
      const conversation_id = "conversation-with-turn";
      const seeded = raw_conversation({ conversation_id, turns: [raw_turn({ turn_id: "turn-real" })] });
      await put_raw_record(conversations_store_name, seeded);

      await expect_turn_absent_error(mark_turn_revealed(conversation_id, "turn-missing"), conversation_id, "turn-missing");
      expect(received_failures).toHaveLength(0);
      expect(await get_raw_record(conversations_store_name, conversation_id)).toEqual(seeded);
    });
  });

  describe("append_turn_step", () => {
    it("appends a turn, a read gives it back, and a second append leaves two turns in order", async () => {
      const conversation_id = "conversation-append";
      await create_conversation({
        conversation_id,
        intent_id: "discuss",
        conversation_opening: { role: "user", content: "opening" } as Message_param,
      });

      const first_turn = raw_turn({ turn_id: "turn-1" }) as unknown as Stored_turn;
      await run_storage_transaction_steps({
        store_names: [conversations_store_name],
        steps: [append_turn_step(conversation_id, first_turn)],
      });
      expect((await read_conversation_by_id(conversation_id))?.turns).toEqual([first_turn]);

      const second_turn = raw_turn({ turn_id: "turn-2" }) as unknown as Stored_turn;
      await run_storage_transaction_steps({
        store_names: [conversations_store_name],
        steps: [append_turn_step(conversation_id, second_turn)],
      });
      expect((await read_conversation_by_id(conversation_id))?.turns).toEqual([first_turn, second_turn]);
    });

    it("throws Conversation_absent_error for a missing conversation, and a step staged after it never lands", async () => {
      await expect_conversation_absent_error(
        run_storage_transaction_steps({
          store_names: [conversations_store_name],
          steps: [
            append_turn_step("conversation-missing", raw_turn() as unknown as Stored_turn),
            () => {
              throw new Error("unreachable: append_turn_step must abort before this step runs");
            },
          ],
        }),
        "conversation-missing",
      );
    });
  });

  describe("turn mutations", () => {
    it("mark_turn_revealed on a turn in ready_to_reveal sets it to complete", async () => {
      const conversation_id = "conversation-mark";
      await put_raw_record(
        conversations_store_name,
        raw_conversation({ conversation_id, turns: [raw_turn({ turn_id: "turn-mark", turn_status: "ready_to_reveal" })] }),
      );

      await mark_turn_revealed(conversation_id, "turn-mark");

      expect((await read_conversation_by_id(conversation_id))?.turns[0].turn_status).toBe("complete");
    });

    it("mark_turn_revealed on a turn already complete resolves without error, the halt handler is not called, and the record is unchanged", async () => {
      const conversation_id = "conversation-mark-noop";
      const seeded = raw_conversation({
        conversation_id,
        turns: [raw_turn({ turn_id: "turn-mark-noop", turn_status: "complete" })],
      });
      await put_raw_record(conversations_store_name, seeded);

      await mark_turn_revealed(conversation_id, "turn-mark-noop");

      expect(received_failures).toHaveLength(0);
      expect(await get_raw_record(conversations_store_name, conversation_id)).toEqual(seeded);
    });

    it("a mutation over a conversation whose optional fields are absent leaves no own undefined property behind", async () => {
      const conversation_id = "conversation-no-optional-fields";
      await put_raw_record(
        conversations_store_name,
        raw_conversation({
          conversation_id,
          turns: [raw_turn({ turn_id: "turn-no-optional-fields" })],
        }),
      );

      await run_storage_transaction_steps({
        store_names: [conversations_store_name],
        steps: [append_turn_step(conversation_id, raw_turn({ turn_id: "turn-second" }) as unknown as Stored_turn)],
      });

      const raw = (await get_raw_record(conversations_store_name, conversation_id)) as Record<string, unknown>;
      for (const field of ["title", "summary", "category_id", "sorted_at"]) {
        expect(Object.keys(raw)).not.toContain(field);
      }
      const first_turn = (raw.turns as Record<string, unknown>[])[0];
      for (const field of ["send_attempt_count", "resolved_status", "messages", "message_id"]) {
        expect(Object.keys(first_turn)).not.toContain(field);
      }
    });
  });

  describe("remove_awaiting_reply_turns", () => {
    it("removes every awaiting_reply turn and its tool_results rows, keeping the other turns and their rows", async () => {
      const conversation_id = "conversation-awaiting";
      await put_raw_record(
        conversations_store_name,
        raw_conversation({
          conversation_id,
          turns: [
            raw_turn({ turn_id: "turn-awaiting", turn_status: "awaiting_reply" }),
            raw_turn({ turn_id: "turn-complete", turn_status: "complete" }),
          ],
        }),
      );
      await put_raw_record(tool_results_store_name, raw_tool_result({ turn_id: "turn-awaiting", tool_use_id: "t1" }));
      const surviving = raw_tool_result({ turn_id: "turn-complete", tool_use_id: "t2" });
      await put_raw_record(tool_results_store_name, surviving);

      await remove_awaiting_reply_turns(conversation_id);

      const raw = (await get_raw_record(conversations_store_name, conversation_id)) as Stored_conversation;
      expect(raw.turns.map((turn) => turn.turn_id)).toEqual(["turn-complete"]);
      expect(await get_all_raw_records(tool_results_store_name)).toEqual([surviving]);
    });

    it("resolves without error, and unchanged, when there is no awaiting_reply turn", async () => {
      const conversation_id = "conversation-nothing-awaiting";
      const seeded = raw_conversation({
        conversation_id,
        turns: [raw_turn({ turn_id: "turn-complete", turn_status: "complete" })],
      });
      await put_raw_record(conversations_store_name, seeded);

      await remove_awaiting_reply_turns(conversation_id);

      expect(received_failures).toHaveLength(0);
      expect(await get_raw_record(conversations_store_name, conversation_id)).toEqual(seeded);
    });

    it("resolves without error for a conversation with no record", async () => {
      await expect(remove_awaiting_reply_turns("conversation-missing")).resolves.toBeUndefined();
      expect(received_failures).toHaveLength(0);
    });
  });

  describe("sort_conversation", () => {
    it("writes title, summary, category_id, and sorted_at, and deletes the category left empty while keeping the destination category", async () => {
      const conversation_id = "conversation-sort";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id, category_id: "cat-source" }));
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-source" }));
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-dest" }));

      await sort_conversation(conversation_id, { title: "Title", summary: "Summary", category_id: "cat-dest" });

      const raw = (await get_raw_record(conversations_store_name, conversation_id)) as Stored_conversation;
      expect(raw.title).toBe("Title");
      expect(raw.summary).toBe("Summary");
      expect(raw.category_id).toBe("cat-dest");
      expect(typeof raw.sorted_at).toBe("string");

      expect(await get_raw_record(conversation_categories_store_name, "cat-source")).toBeUndefined();
      expect(await get_raw_record(conversation_categories_store_name, "cat-dest")).not.toBeUndefined();
    });

    it("keeps the source category when another conversation is still in it", async () => {
      const conversation_id = "conversation-sort-shared";
      const other_conversation_id = "conversation-sort-other";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id, category_id: "cat-shared" }));
      await put_raw_record(
        conversations_store_name,
        raw_conversation({ conversation_id: other_conversation_id, category_id: "cat-shared" }),
      );
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-shared" }));

      await sort_conversation(conversation_id, { title: "Title", summary: "Summary", category_id: "cat-dest" });

      expect(await get_raw_record(conversation_categories_store_name, "cat-shared")).not.toBeUndefined();
    });

    it("resolves rather than stalling when re-sorted into the category it is already in, delete_categories_left_empty having nothing left to check", async () => {
      const conversation_id = "conversation-resort-same-category";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id, category_id: "cat-only" }));
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-only" }));

      await expect(
        sort_conversation(conversation_id, { title: "Revised", summary: "Revised", category_id: "cat-only" }),
      ).resolves.toBeUndefined();

      expect(await get_raw_record(conversation_categories_store_name, "cat-only")).not.toBeUndefined();
    });
  });

  describe("sort_conversation_step", () => {
    it("stores exactly the sorted_at it is given, not a freshly generated one", async () => {
      const conversation_id = "conversation-fixed-sorted-at";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id }));

      await run_storage_transaction_steps({
        store_names: [conversations_store_name, conversation_categories_store_name],
        steps: [
          sort_conversation_step(
            conversation_id,
            { title: "Title", summary: "Summary", category_id: "cat-dest" },
            "2020-01-01T00:00:00.000Z",
          ),
        ],
      });

      const raw = (await get_raw_record(conversations_store_name, conversation_id)) as Stored_conversation;
      expect(raw.sorted_at).toBe("2020-01-01T00:00:00.000Z");
    });
  });

  describe("move_conversations", () => {
    it("moves both conversations to the destination category, deletes the emptied source category, and keeps the destination category", async () => {
      const first_id = "conversation-move-1";
      const second_id = "conversation-move-2";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: first_id, category_id: "cat-source" }));
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: second_id, category_id: "cat-source" }));
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-source" }));
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-dest" }));

      await move_conversations([first_id, second_id], "cat-dest");

      expect(((await get_raw_record(conversations_store_name, first_id)) as Stored_conversation).category_id).toBe("cat-dest");
      expect(((await get_raw_record(conversations_store_name, second_id)) as Stored_conversation).category_id).toBe("cat-dest");
      expect(await get_raw_record(conversation_categories_store_name, "cat-source")).toBeUndefined();
      expect(await get_raw_record(conversation_categories_store_name, "cat-dest")).not.toBeUndefined();
    });

    it("resolves rather than stalling when moved into the category it is already in", async () => {
      const conversation_id = "conversation-move-same-category";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id, category_id: "cat-only" }));
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-only" }));

      await expect(move_conversations([conversation_id], "cat-only")).resolves.toBeUndefined();

      expect(await get_raw_record(conversation_categories_store_name, "cat-only")).not.toBeUndefined();
    });

    it("throws Conversation_absent_error for a conversation missing at move time, without moving the others in the same call", async () => {
      const present_id = "conversation-move-present";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: present_id }));
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-dest" }));

      await expect_conversation_absent_error(
        move_conversations([present_id, "conversation-move-missing"], "cat-dest"),
        "conversation-move-missing",
      );

      expect(((await get_raw_record(conversations_store_name, present_id)) as Stored_conversation).category_id).toBeUndefined();
    });
  });

  describe("delete_conversation", () => {
    it("removes the conversation record, its tool_results rows, and the category it leaves empty, leaving another conversation's tool_results row alone", async () => {
      const conversation_id = "conversation-delete";
      await put_raw_record(
        conversations_store_name,
        raw_conversation({
          conversation_id,
          category_id: "cat-delete",
          turns: [raw_turn({ turn_id: "turn-a" }), raw_turn({ turn_id: "turn-b" })],
        }),
      );
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-delete" }));

      await put_raw_record(tool_results_store_name, raw_tool_result({ turn_id: "turn-a", tool_use_id: "tool-a1" }));
      await put_raw_record(tool_results_store_name, raw_tool_result({ turn_id: "turn-a", tool_use_id: "tool-a2" }));
      await put_raw_record(tool_results_store_name, raw_tool_result({ turn_id: "turn-b", tool_use_id: "tool-b1" }));
      await put_raw_record(tool_results_store_name, raw_tool_result({ turn_id: "turn-b", tool_use_id: "tool-b2" }));

      const surviving_tool_result = raw_tool_result({ turn_id: "turn-of-another-conversation", tool_use_id: "tool-other" });
      await put_raw_record(tool_results_store_name, surviving_tool_result);

      await delete_conversation(conversation_id);

      expect(await get_raw_record(conversations_store_name, conversation_id)).toBeUndefined();
      expect(await get_raw_record(conversation_categories_store_name, "cat-delete")).toBeUndefined();
      expect(await get_all_raw_records(tool_results_store_name)).toEqual([surviving_tool_result]);
    });

    it("resolves without error on an id with no record, the halt handler is not called, and conversations, categories, and tool_results are unchanged", async () => {
      await put_raw_record(
        conversations_store_name,
        raw_conversation({ conversation_id: "conversation-untouched", category_id: "cat-untouched" }),
      );
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-untouched" }));
      await put_raw_record(tool_results_store_name, raw_tool_result({ turn_id: "turn-untouched" }));

      const conversations_before = await get_all_raw_records(conversations_store_name);
      const categories_before = await get_all_raw_records(conversation_categories_store_name);
      const tool_results_before = await get_all_raw_records(tool_results_store_name);

      await delete_conversation("conversation-missing");

      expect(received_failures).toHaveLength(0);
      expect(await get_all_raw_records(conversations_store_name)).toEqual(conversations_before);
      expect(await get_all_raw_records(conversation_categories_store_name)).toEqual(categories_before);
      expect(await get_all_raw_records(tool_results_store_name)).toEqual(tool_results_before);
    });

    it("removes the deleted conversation's unsent prompt", async () => {
      const conversation_id = "conversation-with-unsent-prompt";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id }));
      save_unsent_prompt(conversation_id, "half a thought");

      await delete_conversation(conversation_id);

      expect(read_unsent_prompt(conversation_id)).toBeNull();
    });

    it("leaves another conversation's unsent prompt alone", async () => {
      const conversation_id = "conversation-deleted";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id }));
      save_unsent_prompt(conversation_id, "gone");
      save_unsent_prompt("conversation-kept", "kept");

      await delete_conversation(conversation_id);

      expect(read_unsent_prompt("conversation-kept")).toBe("kept");
    });

    it("touches no unsent prompt when the conversation had no record", async () => {
      save_unsent_prompt("conversation-elsewhere", "kept");

      await delete_conversation("conversation-missing");

      expect(read_unsent_prompt("conversation-elsewhere")).toBe("kept");
    });
  });

  describe("read_active_conversation", () => {
    it("returns null when no active conversation id is stored", async () => {
      expect(await read_active_conversation()).toBeNull();
    });

    it("with otis_dio_active_conversation_id holding a stored conversation's id, answers that conversation", async () => {
      const conversation_id = "conversation-active";
      await put_raw_record(conversations_store_name, raw_conversation({ conversation_id }));
      window.localStorage.setItem("otis_dio_active_conversation_id", conversation_id);

      const active = await read_active_conversation();

      expect(active?.conversation_id).toBe(conversation_id);
    });
  });
});
