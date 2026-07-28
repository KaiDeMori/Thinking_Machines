import { describe, it, expect } from "vitest";

import { thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import type { Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";

const empty_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

describe("thinking_visual_catalog — thinking_visuals", () => {
  it("includes clouds in the sky, animated typography, and away", () => {
    const world_ids = thinking_visuals.map((visual) => visual.world_id);
    expect(world_ids).toContain("clouds_in_the_sky");
    expect(world_ids).toContain("animated_typography");
    expect(world_ids).toContain("away");
  });

  it("every entry carries a button face and an accessible name", () => {
    for (const visual of thinking_visuals) {
      expect(visual.hint_icon).toBeTruthy();
      expect(visual.display_name).toBeTruthy();
    }
  });

  it("every visual creates an instance with an element and the trigger functions", () => {
    for (const visual of thinking_visuals) {
      const instance = visual.create(empty_visual_context);
      expect(instance.element).toBeInstanceOf(HTMLElement);
      expect(typeof instance.start).toBe("function");
      expect(typeof instance.finish).toBe("function");
      expect(typeof instance.dispose).toBe("function");
    }
  });
});
