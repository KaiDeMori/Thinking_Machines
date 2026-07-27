import { describe, it, expect, beforeEach } from "vitest";

import {
  read_stored_api_key,
  write_stored_api_key,
  clear_stored_api_key,
  read_cache_enabled,
  write_cache_enabled,
  read_cache_TTL,
  write_cache_TTL,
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

describe("cache configuration", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to enabled, 1h, when nothing is stored", () => {
    expect(read_cache_enabled()).toBe(true);
    expect(read_cache_TTL()).toBe("1h");
  });

  it("round-trips cache_enabled", () => {
    write_cache_enabled(false);
    expect(read_cache_enabled()).toBe(false);
    write_cache_enabled(true);
    expect(read_cache_enabled()).toBe(true);
  });

  it("round-trips cache_TTL", () => {
    write_cache_TTL("5m");
    expect(read_cache_TTL()).toBe("5m");
    write_cache_TTL("1h");
    expect(read_cache_TTL()).toBe("1h");
  });

  it("preserves the configured TTL when caching is disabled and re-enabled", () => {
    write_cache_TTL("5m");
    write_cache_enabled(false);
    expect(read_cache_TTL()).toBe("5m");
    write_cache_enabled(true);
    expect(read_cache_TTL()).toBe("5m");
  });
});
