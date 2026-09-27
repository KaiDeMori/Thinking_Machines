import { describe, it, expect, beforeEach } from "vitest";

import { logging_enabled_storage_key, set_logging_enabled } from "@src/diagnostics/otis_log";

describe("otis_log — storage names", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("names its storage key with the storage prefix", () => {
    expect(logging_enabled_storage_key).toBe("otis_dio_logging_enabled");
  });

  it("set_logging_enabled writes the storage entry directly", () => {
    set_logging_enabled(false);
    expect(window.localStorage.getItem("otis_dio_logging_enabled")).toBe("false");
  });
});
