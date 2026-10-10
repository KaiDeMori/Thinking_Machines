import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { render_conversation_page } from "@src/pages/conversation_page";
import { create_conversation } from "@src/storage/conversation_store";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { render_conversation_opening } from "@src/otis/conversation_opening";

test("environment probe", async () => {
  const facts: Record<string, unknown> = {};
  facts.factory = typeof IDBFactory;
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: "discuss",
    conversation_opening: render_conversation_opening(),
  });
  set_active_conversation_id(conversation_id);
  const mount_point = document.createElement("main");
  document.body.append(mount_point);
  render_conversation_page(mount_point, () => {});
  await vi.waitFor(() => expect(mount_point.querySelector(".waiting-area")).not.toBeNull());
  facts.html = mount_point.innerHTML.slice(0, 600);
  facts.body_children = Array.from(document.body.children).map((child) => child.className);
  expect(JSON.stringify(facts)).toBe("print");
});
