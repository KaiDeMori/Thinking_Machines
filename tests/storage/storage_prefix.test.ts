import { describe, it, expect } from "vitest";

import { storage_prefix } from "@src/storage/storage_prefix";

describe("storage_prefix", () => {
  it("is otis_dio_", () => {
    expect(storage_prefix).toBe("otis_dio_");
  });
});
