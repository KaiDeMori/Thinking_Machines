import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { render_home_page } from "@src/pages/home_page";
import { create_conversation } from "@src/storage/conversation_store";
import { create_user } from "@src/storage/user_store";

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

  it("while a current user exists, with two conversations stored, renders two shelf rows", async () => {
    create_user("Ada");
    await create_conversation({ conversation_id: "c1", intent_id: "discuss", conversation_opening: { role: "user", content: "opening" } });
    await create_conversation({ conversation_id: "c2", intent_id: "discuss", conversation_opening: { role: "user", content: "opening" } });

    const mount_point = document.createElement("main");
    document.body.append(mount_point);
    render_home_page(mount_point, vi.fn());

    await vi.waitFor(() => expect(mount_point.querySelectorAll(".home-shelf__row")).toHaveLength(2));
  });
});
