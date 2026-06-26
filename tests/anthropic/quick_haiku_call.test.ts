import { describe, it, expect, beforeEach } from "vitest";

import { request_quick_haiku_text } from "@src/anthropic/quick_haiku_call";

// The quick Haiku call is auxiliary and must never block a thinking visual: with no API key it
// returns null without touching the network, so the caller simply does without.
describe("quick_haiku_call — graceful degradation", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns null when no API key is stored", async () => {
    expect(await request_quick_haiku_text("Pick one important word.")).toBeNull();
  });
});
