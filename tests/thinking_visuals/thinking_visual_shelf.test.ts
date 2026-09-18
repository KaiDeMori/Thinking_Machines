import { describe, it, expect } from "vitest";

import { shipped_buttons_for_world } from "@src/thinking_visuals/thinking_visual_shelf";
import { thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import type { Thinking_visual, Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";

const empty_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

function world(world_id: string): Thinking_visual {
  const found = thinking_visuals.find((candidate) => candidate.world_id === world_id);
  if (!found) throw new Error(`Missing world: ${world_id}`);
  return found;
}

describe("thinking_visual_shelf — shipped_buttons_for_world", () => {
  it("ships the styles of the cloud worlds in their fixed order", () => {
    expect(shipped_buttons_for_world(world("clouds_in_the_sky")).map((button) => button.caption)).toEqual([
      "Cartoon",
      "Fluffy",
      "Turbulent",
      "Gooey",
    ]);
    expect(shipped_buttons_for_world(world("fractal_clouds")).map((button) => button.caption)).toEqual(["Natural"]);
    expect(shipped_buttons_for_world(world("fractal_clouds_WebGL")).map((button) => button.caption)).toEqual([
      "Natural (WebGL)",
    ]);
  });

  it("carries world_id and a style_id on every styled button", () => {
    for (const button of shipped_buttons_for_world(world("clouds_in_the_sky"))) {
      expect(button.world_id).toBe("clouds_in_the_sky");
      expect(button.style_id).toBeTruthy();
    }
  });

  it("gives the blank screen a single button named after the world, with no style_id and a swatch image", () => {
    const buttons = shipped_buttons_for_world(world("blank_screen"));
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.caption).toBe("Blank screen");
    expect(buttons[0]?.world_id).toBe("blank_screen");
    expect(buttons[0]?.style_id).toBeUndefined();
    expect(buttons[0]?.image_url.startsWith("data:image/svg+xml,")).toBe(true);
  });

  it("every button carries an image and creates a working visual", () => {
    for (const world_entry of thinking_visuals) {
      for (const definition of shipped_buttons_for_world(world_entry)) {
        expect(definition.image_url).toBeTruthy();
        const instance = definition.visual.create(empty_visual_context);
        expect(instance.element).toBeInstanceOf(HTMLElement);
        expect(typeof instance.start).toBe("function");
        expect(typeof instance.finish).toBe("function");
        expect(typeof instance.dispose).toBe("function");
        instance.dispose();
      }
    }
  });
});
