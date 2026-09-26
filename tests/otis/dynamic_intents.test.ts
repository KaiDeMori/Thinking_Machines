import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import {
  dynamic_intents,
  earned_intents_to_show,
  has_any_conversation,
  type Dynamic_intent,
} from "@src/otis/dynamic_intents";
import { clouds_in_the_sky_intent, talked_about_intent } from "@src/otis/otis_prose_layers";
import { create_conversation } from "@src/storage/conversation_store";
import { create_user } from "@src/storage/user_store";
import { add_watch_time } from "@src/storage/watch_time_by_world_store";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

function earned_intent(intent_id: string): Dynamic_intent {
  const intent = dynamic_intents.find((candidate) => candidate.intent.intent_id === intent_id);
  if (!intent) throw new Error(`${intent_id} earned intent missing`);
  return intent;
}

describe("dynamic_intents — the clouds-in-the-sky intent's should_appear", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("stays hidden below the threshold", async () => {
    create_user("Robin");
    add_watch_time("clouds_in_the_sky", 30_000);
    expect(await earned_intent("clouds_in_the_sky").should_appear()).toBe(false);
  });

  it("appears once the cloud worlds' combined watch time reaches the threshold", async () => {
    create_user("Robin");
    add_watch_time("clouds_in_the_sky", 30_000);
    add_watch_time("fractal_clouds", 20_000);
    add_watch_time("fractal_clouds_WebGL", 10_000);
    expect(await earned_intent("clouds_in_the_sky").should_appear()).toBe(true);
  });

  it("ignores watch time on worlds outside the cloud group", async () => {
    create_user("Robin");
    add_watch_time("away", 120_000);
    expect(await earned_intent("clouds_in_the_sky").should_appear()).toBe(false);
  });

  it("stays hidden with no current user", async () => {
    expect(await earned_intent("clouds_in_the_sky").should_appear()).toBe(false);
  });
});

describe("dynamic_intents — the history intent's has_any_conversation", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
  });

  it("is listed as an earned intent", () => {
    expect(earned_intent("talked_about").intent).toBe(talked_about_intent);
  });

  it("stays hidden with no current user, without counting", async () => {
    let counted = false;
    expect(
      await has_any_conversation(async () => {
        counted = true;
        return 5;
      }),
    ).toBe(false);
    expect(counted).toBe(false);
  });

  it("while a current user exists, answers true for a given count function that answers 2", async () => {
    create_user("Robin");
    expect(await has_any_conversation(async () => 2)).toBe(true);
  });

  it("while a current user exists, answers false for a given count function that answers 0", async () => {
    create_user("Robin");
    expect(await has_any_conversation(async () => 0)).toBe(false);
  });

  it("while a current user exists, with a conversation stored, answers true using the default count function", async () => {
    create_user("Robin");
    await create_conversation({
      conversation_id: "c1",
      intent_id: "discuss",
      conversation_opening: { role: "user", content: "opening" },
    });

    expect(await has_any_conversation()).toBe(true);
  });

  it("while a current user exists, with no conversation stored, answers false using the default count function", async () => {
    create_user("Robin");

    expect(await has_any_conversation()).toBe(false);
  });
});

describe("dynamic_intents — earned_intents_to_show", () => {
  it("keeps the intents whose check passes, in listing order", async () => {
    const shown = await earned_intents_to_show([
      { intent: clouds_in_the_sky_intent, should_appear: async () => false },
      { intent: talked_about_intent, should_appear: async () => true },
    ]);
    expect(shown).toEqual([talked_about_intent]);
  });
});
