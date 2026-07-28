import { describe, it, expect } from "vitest";

import { build_custom_style_record, mint_style_id } from "@src/storage/custom_style_store";

describe("custom_style_store — mint_style_id", () => {
  it("returns a non-empty id", () => {
    expect(mint_style_id().length).toBeGreaterThan(0);
  });

  it("mints a distinct id each call", () => {
    expect(mint_style_id()).not.toBe(mint_style_id());
  });
});

describe("custom_style_store — build_custom_style_record", () => {
  it("assembles the record from its parts", () => {
    const image_blob = new Blob(["x"], { type: "image/avif" });
    const settings = { target_cloud_count: 9 };
    const record = build_custom_style_record({
      style_id: "s1",
      user_id: "u1",
      world_id: "clouds_in_the_sky",
      display_name: "Flowery hill",
      created_at: "2026-01-01T00:00:00.000Z",
      image_blob,
      settings,
    });
    expect(record).toEqual({
      style_id: "s1",
      user_id: "u1",
      world_id: "clouds_in_the_sky",
      display_name: "Flowery hill",
      created_at: "2026-01-01T00:00:00.000Z",
      image_blob,
      settings,
    });
  });
});
