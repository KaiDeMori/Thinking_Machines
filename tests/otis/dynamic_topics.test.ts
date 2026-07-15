import { describe, it, expect, beforeEach } from "vitest";

import { dynamic_topics, type Dynamic_topic } from "@src/otis/dynamic_topics";
import { add_watch_time, create_user } from "@src/storage/user_store";

function world_realm_topic(): Dynamic_topic {
  const topic = dynamic_topics.find((candidate) => candidate.intent.intent_id === "world_realm");
  if (!topic) throw new Error("world_realm dynamic topic missing");
  return topic;
}

describe("dynamic_topics — the world-realm topic's should_appear", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("stays hidden below the threshold", () => {
    create_user("Robin");
    add_watch_time("clouds_in_the_sky", 30_000);
    expect(world_realm_topic().should_appear()).toBe(false);
  });

  it("appears once the cloud worlds' combined watch time reaches the threshold", () => {
    create_user("Robin");
    add_watch_time("clouds_in_the_sky", 30_000);
    add_watch_time("fractal_clouds", 20_000);
    add_watch_time("fractal_clouds_WebGL", 10_000);
    expect(world_realm_topic().should_appear()).toBe(true);
  });

  it("ignores watch time on worlds outside the cloud group", () => {
    create_user("Robin");
    add_watch_time("away", 120_000);
    expect(world_realm_topic().should_appear()).toBe(false);
  });

  it("stays hidden with no current user", () => {
    expect(world_realm_topic().should_appear()).toBe(false);
  });
});
