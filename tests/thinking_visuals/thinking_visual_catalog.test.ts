import { describe, it, expect } from "vitest";

import { parked_thinking_visuals, thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import type { Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";

const empty_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

describe("thinking_visual_catalog — thinking_visuals", () => {
  it("offers the blank screen first, then the cloud worlds, and nothing parked", () => {
    expect(thinking_visuals.map((visual) => visual.world_id)).toEqual([
      "blank_screen",
      "clouds_in_the_sky",
      "fractal_clouds",
      "fractal_clouds_WebGL",
    ]);
  });

  it("parks animated typography, away, and soundscape out of the shelf", () => {
    expect(parked_thinking_visuals.map((visual) => visual.world_id)).toEqual([
      "animated_typography",
      "away",
      "soundscape",
    ]);
  });

  it("every entry carries a button face and an accessible name", () => {
    for (const visual of [...thinking_visuals, ...parked_thinking_visuals]) {
      expect(visual.hint_icon).toBeTruthy();
      expect(visual.display_name).toBeTruthy();
    }
  });

  it("every visual creates an instance with an element and the trigger functions", () => {
    for (const visual of [...thinking_visuals, ...parked_thinking_visuals]) {
      const instance = visual.create(empty_visual_context);
      expect(instance.element).toBeInstanceOf(HTMLElement);
      expect(typeof instance.start).toBe("function");
      expect(typeof instance.finish).toBe("function");
      expect(typeof instance.dispose).toBe("function");
    }
  });
});
