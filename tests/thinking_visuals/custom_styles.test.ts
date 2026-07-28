import { describe, it, expect } from "vitest";

import { select_world_styles, type Custom_style_entry } from "@src/thinking_visuals/custom_styles";

function entry(overrides: Partial<Custom_style_entry>): Custom_style_entry {
  return {
    style_id: "s",
    world_id: "clouds_in_the_sky",
    display_name: "n",
    created_at: "2026-01-01T00:00:00.000Z",
    origin: "user",
    image_url: "",
    settings: {},
    ...overrides,
  };
}

describe("custom_styles — select_world_styles", () => {
  it("keeps only the given world's styles", () => {
    const all = [
      entry({ style_id: "a", world_id: "clouds_in_the_sky" }),
      entry({ style_id: "b", world_id: "fractal_clouds" }),
    ];
    expect(select_world_styles(all, "clouds_in_the_sky").map((selected) => selected.style_id)).toEqual([
      "a",
    ]);
  });

  it("orders by creation time ascending", () => {
    const all = [
      entry({ style_id: "late", created_at: "2026-02-01T00:00:00.000Z" }),
      entry({ style_id: "early", created_at: "2026-01-01T00:00:00.000Z" }),
    ];
    expect(select_world_styles(all, "clouds_in_the_sky").map((selected) => selected.style_id)).toEqual([
      "early",
      "late",
    ]);
  });
});
