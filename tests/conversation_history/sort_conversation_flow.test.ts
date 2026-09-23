import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const actual = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...actual, create_anthropic_client: vi.fn() };
});

import { create_anthropic_client } from "@src/anthropic/anthropic_client_seam";
import { run_sort_conversation_flow } from "@src/conversation_history/sort_conversation_flow";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { create_conversation, type Stored_conversation } from "@src/storage/conversation_store";
import { read_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";

const mocked_create_client = vi.mocked(create_anthropic_client);

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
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
    user_id: "u1",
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
