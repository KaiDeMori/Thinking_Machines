import { describe, it, expect, beforeEach } from "vitest";

import { otis_model, otis_reasoning_effort } from "@src/anthropic/anthropic_models";
import {
  read_stored_api_key,
  write_stored_api_key,
  clear_stored_api_key,
  read_cache_enabled,
  write_cache_enabled,
  read_cache_TTL,
  write_cache_TTL,
  read_model_selection_revealed,
  write_model_selection_revealed,
  read_selected_otis_model,
  write_selected_otis_model,
  read_selected_reasoning_effort,
  write_selected_reasoning_effort,
  read_API_key_removal_flag,
  set_API_key_removal_flag,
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

describe("API key removal flag", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("is not set when no entry exists", () => {
    expect(read_API_key_removal_flag()).toBe(false);
  });

  it("is set after set_API_key_removal_flag", () => {
    set_API_key_removal_flag();
    expect(read_API_key_removal_flag()).toBe(true);
  });

  it("is removed when an API key is stored", () => {
    set_API_key_removal_flag();
    write_stored_api_key("K");
    expect(read_API_key_removal_flag()).toBe(false);
  });

  it("stays set when the stored API key is cleared", () => {
    set_API_key_removal_flag();
    clear_stored_api_key();
    expect(read_API_key_removal_flag()).toBe(true);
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

describe("model selection", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to the otis_model / otis_reasoning_effort constants on an empty store", () => {
    expect(read_selected_otis_model()).toBe(otis_model);
    expect(read_selected_reasoning_effort()).toBe(otis_reasoning_effort);
  });

  it("round-trips a written model", () => {
    write_selected_otis_model("claude-opus-5");
    expect(read_selected_otis_model()).toBe("claude-opus-5");
    write_selected_otis_model("claude-fable-5-1");
    expect(read_selected_otis_model()).toBe("claude-fable-5-1");
  });

  it("round-trips a written reasoning effort", () => {
    write_selected_reasoning_effort("xhigh");
    expect(read_selected_reasoning_effort()).toBe("xhigh");
  });

  it("falls back to the default when the stored model is outside the selectable range", () => {
    window.localStorage.setItem("thinking_machines.otis_model", "claude-nonexistent");
    expect(read_selected_otis_model()).toBe(otis_model);
  });

  it("falls back to the default when the stored reasoning effort is outside the selectable range", () => {
    window.localStorage.setItem("thinking_machines.otis_reasoning_effort", "extreme");
    expect(read_selected_reasoning_effort()).toBe(otis_reasoning_effort);
  });

  it("reads the reveal flag as false when absent, and round-trips both states", () => {
    expect(read_model_selection_revealed()).toBe(false);
    write_model_selection_revealed(true);
    expect(read_model_selection_revealed()).toBe(true);
    write_model_selection_revealed(false);
    expect(read_model_selection_revealed()).toBe(false);
  });
});
