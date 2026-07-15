import { describe, it, expect } from "vitest";

import {
  build_gl_cloud,
  create_fractal_cloud_gl_renderer,
  place_gl_cloud,
  type Fractal_gl_renderer_settings,
} from "@src/thinking_visuals/visuals/fractal_cloud_gl_renderer";
import { create_rng } from "@src/thinking_visuals/visuals/seeded_random";
import type { Cloud_core } from "@src/thinking_visuals/visuals/fractal_cloud_population_engine";

function make_core(overrides: Partial<Cloud_core> = {}): Cloud_core {
  return {
    center_x: 100,
    base_center_y: 50,
    half_width: 160,
    half_height: 65,
    speed_factor: 1,
    age_seconds: 0,
    bob_amplitude: 10,
    bob_angular_speed: 0.1,
    bob_phase: 0,
    ...overrides,
  };
}

function make_renderer_settings(overrides: Partial<Fractal_gl_renderer_settings> = {}): Fractal_gl_renderer_settings {
  return {
    base_frequency_x: 0.01,
    base_frequency_y: 0.014,
    noise_seed: 7,
    noise_octaves: 6,
    displacement_scale: 200,
    blur_std_deviation: 6,
    churn_pixels: 0,
    ...overrides,
  };
}

describe("fractal_cloud_gl_renderer — build_gl_cloud / place_gl_cloud", () => {
  it("builds a cloud whose circles are centred on the cloud box", () => {
    const cloud = build_gl_cloud(make_core(), create_rng(1));
    expect(cloud.circles.length).toBeGreaterThan(0);
    for (const circle of cloud.circles) {
      expect(Math.abs(circle.local_x)).toBeLessThanOrEqual(cloud.half_width);
      expect(circle.radius).toBeGreaterThan(0);
    }
    expect(cloud.screen_y).toBe(cloud.base_center_y);
  });

  it("place_gl_cloud offsets screen_y from base_center_y by the bob term", () => {
    const cloud = build_gl_cloud(make_core({ age_seconds: 3 }), create_rng(2));
    place_gl_cloud(cloud);
    const expected_bob = cloud.bob_amplitude * Math.sin(cloud.age_seconds * cloud.bob_angular_speed + cloud.bob_phase);
    expect(cloud.screen_y).toBeCloseTo(cloud.base_center_y + expected_bob, 10);
  });
});

describe("fractal_cloud_gl_renderer — no WebGL context (jsdom)", () => {
  it("constructs, resizes, draws, and disposes without throwing when getContext returns null", () => {
    const canvas = document.createElement("canvas");
    expect(canvas.getContext("webgl")).toBeNull();

    const renderer = create_fractal_cloud_gl_renderer(canvas);
    const cloud = build_gl_cloud(make_core(), create_rng(3));

    expect(() => renderer.resize(400, 300, 2)).not.toThrow();
    expect(() => renderer.draw([cloud], 0, make_renderer_settings())).not.toThrow();
    expect(() => renderer.dispose()).not.toThrow();
  });
});
