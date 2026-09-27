import { describe, it, expect } from "vitest";

import { gallery_settings_storage_prefix } from "@src/dev/gallery_settings_storage_prefix";

describe("gallery_settings_storage_prefix", () => {
  it("is otis_dio_thinking_visuals_gallery/settings/", () => {
    expect(gallery_settings_storage_prefix).toBe("otis_dio_thinking_visuals_gallery/settings/");
  });
});
