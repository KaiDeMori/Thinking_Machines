import { describe, it, expect } from "vitest";

import { thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import type { Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";

// A context that yields nothing, so a created visual can be exercised without a network or storage.
const empty_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
};

// The catalog is what the conversation page builds its buttons from and where new visuals are
// registered. Each entry must carry a button face and an accessible name, and create an instance
// that honours the start / run / finish / stop contract.
describe("thinking_visual_catalog — thinking_visuals", () => {
  it("includes clouds in the sky, animated typography, and away", () => {
    const ids = thinking_visuals.map((visual) => visual.id);
    expect(ids).toContain("clouds_in_the_sky");
    expect(ids).toContain("animated_typography");
    expect(ids).toContain("away");
  });

  it("every entry carries a button face and an accessible name", () => {
    for (const visual of thinking_visuals) {
      expect(visual.hint_icon).toBeTruthy();
      expect(visual.accessible_name).toBeTruthy();
    }
  });

  it("every visual creates an instance with an element and the three phases", () => {
    for (const visual of thinking_visuals) {
      const instance = visual.create(empty_visual_context);
      expect(instance.element).toBeInstanceOf(HTMLElement);
      expect(typeof instance.start).toBe("function");
      expect(typeof instance.run).toBe("function");
      expect(typeof instance.finish).toBe("function");
      expect(typeof instance.stop).toBe("function");
    }
  });
});
