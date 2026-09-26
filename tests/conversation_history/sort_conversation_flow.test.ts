import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const actual = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...actual, create_anthropic_client: vi.fn() };
});

// Wrapped rather than replaced, so a test that leaves it alone still exercises the real dialog and the real proposal call, and only the tests below that override them substitute a mock outcome.
vi.mock("@src/conversation_history/sort_conversation_dialog", async (import_original) => {
  const actual = await import_original<typeof import("@src/conversation_history/sort_conversation_dialog")>();
  return { ...actual, open_sort_conversation_dialog: vi.fn(actual.open_sort_conversation_dialog) };
});

vi.mock("@src/conversation_history/sort_proposal", async (import_original) => {
  const actual = await import_original<typeof import("@src/conversation_history/sort_proposal")>();
  return { ...actual, request_sort_proposal: vi.fn(actual.request_sort_proposal) };
});

import { create_anthropic_client } from "@src/anthropic/anthropic_client_seam";
import { read_all_categories } from "@src/storage/conversation_category_store";
import { open_sort_conversation_dialog } from "@src/conversation_history/sort_conversation_dialog";
import { request_sort_proposal } from "@src/conversation_history/sort_proposal";
import { run_sort_conversation_flow } from "@src/conversation_history/sort_conversation_flow";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { create_conversation, read_conversation_by_id, type Stored_conversation } from "@src/storage/conversation_store";
import { read_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";

const mocked_create_client = vi.mocked(create_anthropic_client);
const open_dialog_mock = vi.mocked(open_sort_conversation_dialog);
const request_sort_proposal_mock = vi.mocked(request_sort_proposal);

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

function api_error(status: number, message = "denied"): APIError {
  return new Anthropic.APIError(status, undefined, message, undefined, null);
}

function client_throwing(error: unknown): Anthropic {
  return {
    beta: {
      messages: {
        create: async () => {
          throw error;
        },
      },
    },
  } as unknown as Anthropic;
}

function open_dialog(): HTMLElement | null {
  return document.body.querySelector("dialog.sort-conversation-dialog");
}

function seed_conversation(conversation_id: string): Promise<Stored_conversation> {
  return create_conversation({
    conversation_id,
    intent_id: "discuss",
    conversation_opening: { role: "user", content: "opening" },
  });
}

describe("run_sort_conversation_flow — a confirmed-invalid API key is removed", () => {
  let alert_spy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    window.localStorage.clear();
    await reset_database();
    mocked_create_client.mockReset();
    open_dialog_mock.mockClear();
    request_sort_proposal_mock.mockClear();
    alert_spy = vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    alert_spy.mockRestore();
  });

  it("resolves to 'cancelled' and leaves no dialog in the document after a proposal request whose call_model request receives HTTP 401 for the stored key", async () => {
    write_stored_api_key("test-key");
    mocked_create_client.mockReturnValue(client_throwing(api_error(401)));
    const conversation = await seed_conversation("c1");

    const result = await run_sort_conversation_flow(conversation.conversation_id);

    expect(result).toBe("cancelled");
    expect(open_dialog()).toBeNull();
    expect(read_stored_api_key()).toBeNull();
  });

  it("leaves the dialog open showing the failure line, and the stored API key unchanged, after a proposal request that fails with HTTP 403", async () => {
    write_stored_api_key("test-key");
    mocked_create_client.mockReturnValue(client_throwing(api_error(403)));
    const conversation = await seed_conversation("c2");

    void run_sort_conversation_flow(conversation.conversation_id);

    await vi.waitFor(() => {
      const state_line = document.body.querySelector(".sort-conversation-dialog__state");
      expect(state_line?.textContent).toBe(UI_strings_english.sort_dialog.failure_line);
    });
    expect(open_dialog()).not.toBeNull();
    expect(read_stored_api_key()).toBe("test-key");
  });
});

describe("run_sort_conversation_flow — the dialog and the proposal call", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await reset_database();
    open_dialog_mock.mockClear();
    request_sort_proposal_mock.mockClear();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("hands the dialog the stored categories, oldest first", async () => {
    await seed_conversation("c1");
    const { put_record } = await import("@src/storage/seam/database_seam");
    const { conversation_categories_store_name } = await import("@src/storage/indexed_db");
    const { validate_stored_conversation_category } = await import("@src/storage/conversation_category_store");
    await put_record({
      store_name: conversation_categories_store_name,
      record: { category_id: "x", name: "X", created_at: "2026-02-01T00:00:00.000Z" },
      validate: validate_stored_conversation_category,
    });
    await put_record({
      store_name: conversation_categories_store_name,
      record: { category_id: "y", name: "Y", created_at: "2026-01-01T00:00:00.000Z" },
      validate: validate_stored_conversation_category,
    });
    open_dialog_mock.mockResolvedValueOnce({ action: "cancel" });

    await run_sort_conversation_flow("c1");

    const options = open_dialog_mock.mock.calls[0]![0];
    expect(options.categories.map((category) => category.category_id)).toEqual(["y", "x"]);
  });

  it("a sort resolves 'sorted', creates the named category, and sorts the conversation into it", async () => {
    await seed_conversation("c1");
    open_dialog_mock.mockResolvedValueOnce({
      action: "sort",
      title: "T",
      summary: "S",
      category: { kind: "new", name: "Physics" },
    });

    const result = await run_sort_conversation_flow("c1");

    expect(result).toBe("sorted");
    const categories = await read_all_categories();
    expect(categories).toHaveLength(1);
    expect(categories[0].name).toBe("Physics");
    const sorted = await read_conversation_by_id("c1");
    expect(sorted?.category_id).toBe(categories[0].category_id);
  });

  it("hands request_sort_proposal the stored conversations and categories", async () => {
    await seed_conversation("c1");
    await seed_conversation("c2");
    const { create_category } = await import("@src/storage/conversation_category_store");
    const category_x = await create_category("X");
    write_stored_api_key("test-key");
    request_sort_proposal_mock.mockResolvedValueOnce({ status: "failed", detail: "mocked" });
    open_dialog_mock.mockImplementationOnce(async (options) => {
      await options.request_proposal();
      return { action: "cancel" };
    });

    await run_sort_conversation_flow("c1");

    expect(request_sort_proposal_mock).toHaveBeenCalledTimes(1);
    const call_args = request_sort_proposal_mock.mock.calls[0]!;
    const conversations_arg = call_args[2];
    const categories_arg = call_args[3];
    expect(conversations_arg.map((conversation) => conversation.conversation_id).sort()).toEqual(["c1", "c2"]);
    expect(categories_arg).toEqual([category_x]);
  });
});
