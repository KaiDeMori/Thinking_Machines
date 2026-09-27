import { describe, it, expect, beforeEach } from "vitest";

import { build_visual_representation_scene_image } from "@src/visual_representation/visual_representation_scene_image";

describe("visual_representation_scene_image — build_visual_representation_scene_image", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('with the visual representation entry holding "none", answers null', () => {
    window.localStorage.setItem("otis_dio_visual_representation", "none");
    expect(build_visual_representation_scene_image("sit_with_me", "")).toBeNull();
  });
});
