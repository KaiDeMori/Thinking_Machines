import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@src/otis/run_otis_turn", () => ({
  run_otis_turn: vi.fn(async () => ({
    status: "reply_ready",
    reply_text: "r",
    entries: [],
    messages: [{ role: "assistant", content: [{ type: "text", text: "r" }] }],
    message_id: "m1",
  })),
}));

import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { write_stored_api_key } from "@src/storage/technical_config_storage";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("conversation_start_page — render_conversation_start_page", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
    write_stored_api_key("sk-ant-test");
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("never calls navigate, and once earned_intents_to_show has answered holds the h1 'Start a new conversation'", async () => {
    const mount_point = document.createElement("main");
    const navigate = vi.fn();

    render_conversation_start_page(mount_point, navigate);

    await vi.waitFor(() => expect(mount_point.querySelectorAll("button").length).toBeGreaterThan(0));
    expect(navigate).not.toHaveBeenCalled();
    expect(mount_point.querySelector("h1")?.textContent).toBe("Start a new conversation");
  });

  it("a click on an intent button, the text 'hi' in the prompt box, and a click on Send call navigate once, with the conversation route", async () => {
    const mount_point = document.createElement("main");
    document.body.append(mount_point);
    const navigate = vi.fn();

    render_conversation_start_page(mount_point, navigate);
    await vi.waitFor(() => expect(mount_point.querySelectorAll("button").length).toBeGreaterThan(0));

    mount_point.querySelectorAll("button")[0]!.click();
    const textarea = mount_point.querySelector("textarea")!;
    textarea.value = "hi";
    textarea.dispatchEvent(new Event("input"));
    const send_button = Array.from(mount_point.querySelectorAll("button")).find(
      (button) => button.textContent === "Send",
    )!;
    send_button.click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
    expect(navigate).toHaveBeenCalledWith({ name: "conversation" });
  });
});
