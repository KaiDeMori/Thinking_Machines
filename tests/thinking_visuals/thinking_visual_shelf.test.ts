import { describe, it, expect } from "vitest";

import { shipped_clusters } from "@src/thinking_visuals/thinking_visual_shelf";
import type { Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";

const empty_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

describe("thinking_visual_shelf — shipped_clusters", () => {
  it("keeps one cluster per world in catalog order", () => {
    const world_ids = shipped_clusters().map((cluster) => cluster.world_id);
    expect(world_ids).toEqual([
      "clouds_in_the_sky",
      "fractal_clouds",
      "fractal_clouds_WebGL",
      "animated_typography",
      "away",
      "soundscape",
    ]);
  });

  it("ships the styles of the cloud worlds in their fixed order", () => {
    const clusters = shipped_clusters();
    const clouds = clusters.find((cluster) => cluster.world_id === "clouds_in_the_sky");
    expect(clouds?.buttons.map((button) => button.caption)).toEqual([
      "Cartoon",
      "Fluffy",
      "Turbulent",
      "Gooey",
    ]);
    const fractal = clusters.find((cluster) => cluster.world_id === "fractal_clouds");
    expect(fractal?.buttons.map((button) => button.caption)).toEqual(["Natural"]);
  });

  it("gives a world without styles a single button named after the world", () => {
    const away = shipped_clusters().find((cluster) => cluster.world_id === "away");
    expect(away?.buttons).toHaveLength(1);
    expect(away?.buttons[0]?.caption).toBe("Away");
    expect(away?.buttons[0]?.button_id).toBe("away");
  });

  it("every button carries an image and creates a working visual", () => {
    for (const cluster of shipped_clusters()) {
      for (const definition of cluster.buttons) {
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
