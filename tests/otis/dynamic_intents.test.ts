import { describe, it, expect, beforeEach } from "vitest";

import {
  dynamic_intents,
  earned_intents_to_show,
  has_any_conversation,
  type Dynamic_intent,
} from "@src/otis/dynamic_intents";
import { clouds_in_the_sky_intent, talked_about_intent } from "@src/otis/otis_prose_layers";
import { add_watch_time, create_user } from "@src/storage/user_store";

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
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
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

  it("counts the current user's conversations and appears from the first one", async () => {
    const robin = create_user("Robin");
    let counted_for: string | null = null;
    const count_for = (count: number) => async (user_id: string) => {
      counted_for = user_id;
      return count;
    };
    expect(await has_any_conversation(count_for(0))).toBe(false);
    expect(await has_any_conversation(count_for(1))).toBe(true);
    expect(counted_for).toBe(robin.user_id);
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
