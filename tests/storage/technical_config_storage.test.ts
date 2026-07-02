import { describe, it, expect, beforeEach } from "vitest";

import {
  read_stored_api_key,
  write_stored_api_key,
  clear_stored_api_key,
} from "@src/storage/technical_config_storage";

describe("technical_config_storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns null when no key has been stored", () => {
    expect(read_stored_api_key()).toBeNull();
  });

  it("reads back exactly what was written (round-trip identity)", () => {
    write_stored_api_key("sk-ant-test-key");
    expect(read_stored_api_key()).toBe("sk-ant-test-key");
  });

  it("overwrites a previously stored key", () => {
    write_stored_api_key("first-key");
    write_stored_api_key("second-key");
    expect(read_stored_api_key()).toBe("second-key");
  });

  it("clears a stored key back to null", () => {
    write_stored_api_key("sk-ant-test-key");
    clear_stored_api_key();
    expect(read_stored_api_key()).toBeNull();
  });
});
