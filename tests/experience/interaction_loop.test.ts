import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { create_navigate } from "@src/app_router";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_conversation } from "@src/storage/conversation_store";

// Generous on purpose: several test files may run on the same machine at once.
const wait_milliseconds = 10_000;
vi.setConfig({ testTimeout: 30_000 });

const mounted_pages: HTMLElement[] = [];

beforeEach(() => {
  localStorage.clear();
  // A fresh factory is the cleared store: the code opens and closes its database per operation, so no open connection can block the replacement.
  globalThis.indexedDB = new IDBFactory();
  // A request fails at once instead of leaving the machine.
  vi.stubGlobal("fetch", () => Promise.reject(new Error("The test tried to reach the network.")));
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const mount_point of mounted_pages.splice(0)) mount_point.remove();
});

function open_conversation_page(): HTMLElement {
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  mounted_pages.push(mount_point);
  create_navigate(mount_point)({ name: "conversation" });
  return mount_point;
}

describe("The intent buttons", () => {
  // The ids are spelled out here, not read from the source: a stored conversation keeps the id it was written with, so renaming an id in the source has to fail this test.
  test.each([
    "learn_about",
    "interests",
    "on_your_mind",
    "discuss",
    "soundscape",
    "help_with_this_place",
    "talked_about",
  ])(
    "A conversation stored with one of the intent ids opens on the Conversation page, not as an intent that is not recognised.",
    async (intent_id) => {
      const conversation_id = crypto.randomUUID();
      await create_conversation({
        conversation_id,
        intent_id,
        conversation_opening: render_conversation_opening(),
        settings: { model: "claude-opus-5" },
      });
      set_active_conversation_id(conversation_id);

      const mount_point = open_conversation_page();
      await vi.waitFor(
        () => {
          if (mount_point.childElementCount === 0) throw new Error("The page has rendered nothing yet.");
        },
        { timeout: wait_milliseconds },
      );

      // The id is part of the compared value, so that a failure names the id that broke.
      expect({
        intent_id,
        conversation_view_is_shown: mount_point.querySelector(".conversation-view") !== null,
        intent_not_recognised_line_is_shown: (mount_point.textContent ?? "").includes(
          current_UI_strings().conversation.intent_not_recognised,
        ),
      }).toEqual({ intent_id, conversation_view_is_shown: true, intent_not_recognised_line_is_shown: false });
    },
  );
});
