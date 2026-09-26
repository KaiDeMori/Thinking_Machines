import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { render_home_page } from "@src/pages/home_page";
import { create_conversation } from "@src/storage/conversation_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("home_page — render_home_page", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("with two conversations stored, renders two shelf rows", async () => {
    await create_conversation({ conversation_id: "c1", intent_id: "discuss", conversation_opening: { role: "user", content: "opening" } });
    await create_conversation({ conversation_id: "c2", intent_id: "discuss", conversation_opening: { role: "user", content: "opening" } });

    const mount_point = document.createElement("main");
    document.body.append(mount_point);
    render_home_page(mount_point, vi.fn());

    await vi.waitFor(() => expect(mount_point.querySelectorAll(".home-shelf__row")).toHaveLength(2));
  });

  it("with an empty localStorage apart from the API key, never calls navigate, and once its reads have answered holds the h1 'Otis'", async () => {
    write_stored_api_key("sk-ant-test");
    const mount_point = document.createElement("main");
    document.body.append(mount_point);
    const navigate = vi.fn();

    render_home_page(mount_point, navigate);

    await vi.waitFor(() => expect(mount_point.querySelector("h1")).not.toBeNull());
    expect(navigate).not.toHaveBeenCalled();
    expect(mount_point.querySelector("h1")?.textContent).toBe("Otis");
  });
});
