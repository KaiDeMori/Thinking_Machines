import { describe, it, expect } from "vitest";

import {
  create_fractal_clouds_WebGL,
  default_fractal_clouds_WebGL_settings,
} from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";

describe("fractal_clouds_WebGL — create_fractal_clouds_WebGL", () => {
  it("constructs, starts, and disposes without a WebGL context, never throwing", () => {
    const visual = create_fractal_clouds_WebGL();
    expect(visual.element).toBeInstanceOf(HTMLElement);
    expect(() => visual.start()).not.toThrow();
    expect(() => visual.finish()).not.toThrow();
    expect(() => visual.dispose()).not.toThrow();
  });

  it("round-trips settings through set_settings/read_settings", () => {
    const visual = create_fractal_clouds_WebGL();
    const next = { ...default_fractal_clouds_WebGL_settings(), target_cloud_count: 7 };
    visual.set_settings(next);
    expect(visual.read_settings().target_cloud_count).toBe(7);
    visual.dispose();
  });

  it("reset_scene and respawn_clouds run without throwing", () => {
    const visual = create_fractal_clouds_WebGL();
    visual.start();
    expect(() => visual.reset_scene()).not.toThrow();
    expect(() => visual.respawn_clouds()).not.toThrow();
    visual.dispose();
  });
});
