import "fake-indexeddb/auto";
import { IDBFactory as Fake_indexed_DB_factory } from "fake-indexeddb";
import Anthropic from "@anthropic-ai/sdk";

import { create_navigate, type Route } from "@src/app_router";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { create_conversation } from "@src/storage/conversation_store";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { available_intents } from "@src/otis/otis_prose_layers";

describe("probe", () => {
  test("pages", async () => {
    globalThis.indexedDB = new Fake_indexed_DB_factory() as unknown as typeof globalThis.indexedDB;
    const report: Record<string, unknown> = {};
    const mount_point = document.createElement("div");
    mount_point.id = "app";
    document.body.append(mount_point);
    const navigate = create_navigate(mount_point);
    const text = current_UI_strings();

    const conversation_id = crypto.randomUUID();
    await create_conversation({
      conversation_id,
      intent_id: available_intents[0].intent_id,
      conversation_opening: render_conversation_opening(),
    });
    set_active_conversation_id(conversation_id);

    const routes: Route[] = [
      { name: "technical_config" },
      { name: "preload" },
      { name: "onboarding", step: "language" },
      { name: "onboarding", step: "appearance" },
      { name: "onboarding", step: "visual_representation" },
      { name: "onboarding", step: "welcome" },
      { name: "onboarding", step: "meet_otis" },
      { name: "home" },
      { name: "config_hub" },
      { name: "appearance" },
      { name: "reread_intro" },
      { name: "backup_restore" },
      { name: "conversation_start" },
      { name: "conversation" },
    ];
    const headings: string[] = [];
    for (const route of routes) {
      navigate(route);
      for (let attempt = 0; attempt < 200; attempt += 1) {
        await new Promise<void>((resolve) => setTimeout(resolve, 5));
        if (mount_point.children.length > 0 && mount_point.querySelector("h1, .preload-screen, button")) break;
      }
      headings.push(
        `${route.name}${"step" in route ? "/" + route.step : ""}: ${mount_point.querySelector("h1")?.textContent ?? "(no h1)"} | children=${mount_point.children.length}`,
      );
    }
    report.headings = headings;
    report.text_home = text.home.page_heading;

    let api_error_status: unknown = "n/a";
    try {
      const error = Anthropic.APIError.generate(
        401,
        { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } },
        "invalid x-api-key",
        new Headers(),
      );
      api_error_status = `${error.constructor.name} ${error.status} ${error instanceof Anthropic.APIError}`;
    } catch (caught_error) {
      api_error_status = `threw ${String(caught_error)}`;
    }
    report.api_error = api_error_status;

    console.log("PROBE " + JSON.stringify(report, null, 2));
    expect(true).toBe(true);
  });
});
