import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@src/diagnostics/file_log", () => ({ log_unrecognised_preference: vi.fn() }));

import { otis_model, otis_reasoning_effort, selectable_otis_model_ids, selectable_reasoning_efforts } from "@src/anthropic/anthropic_models";
import { log_unrecognised_preference } from "@src/diagnostics/file_log";
import {
  API_key_removal_flag_storage_key,
  anthropic_api_key_storage_key,
  clear_stored_api_key,
  read_API_key_removal_flag,
  read_cache_enabled,
  read_cache_TTL,
  read_model_selection_revealed,
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
  set_API_key_removal_flag,
  technical_config_storage_keys,
  write_cache_enabled,
  write_cache_TTL,
  write_model_selection_revealed,
  write_selected_otis_model,
  write_selected_reasoning_effort,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";

const log_mock = vi.mocked(log_unrecognised_preference);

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

  it("names its storage keys with the storage prefix", () => {
    expect(anthropic_api_key_storage_key).toBe("otis_dio_anthropic_api_key");
    expect(API_key_removal_flag_storage_key).toBe("otis_dio_API_key_removal_flag");
  });

  it("technical_config_storage_keys holds exactly the seven keys the module owns", () => {
    expect(technical_config_storage_keys).toEqual([
      "otis_dio_anthropic_api_key",
      "otis_dio_API_key_removal_flag",
      "otis_dio_cache_enabled",
      "otis_dio_cache_TTL",
      "otis_dio_otis_model",
      "otis_dio_otis_reasoning_effort",
      "otis_dio_model_selection_revealed",
    ]);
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

  it("write_cache_enabled writes the storage entry directly", () => {
    write_cache_enabled(false);
    expect(window.localStorage.getItem("otis_dio_cache_enabled")).toBe("false");
  });

  it("write_cache_TTL writes the storage entry directly", () => {
    write_cache_TTL("5m");
    expect(window.localStorage.getItem("otis_dio_cache_TTL")).toBe("5m");
  });

  it("falls back to enabled for an unrecognised stored value, leaving it in place", () => {
    window.localStorage.setItem("otis_dio_cache_enabled", "no");
    expect(read_cache_enabled()).toBe(true);
    expect(window.localStorage.getItem("otis_dio_cache_enabled")).toBe("no");
  });

  it("falls back to 1h for an unrecognised stored value, leaving it in place", () => {
    window.localStorage.setItem("otis_dio_cache_TTL", "10m");
    expect(read_cache_TTL()).toBe("1h");
    expect(window.localStorage.getItem("otis_dio_cache_TTL")).toBe("10m");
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

  it("write_selected_otis_model writes the storage entry directly, for every selectable model", () => {
    for (const model of selectable_otis_model_ids) {
      write_selected_otis_model(model);
      expect(window.localStorage.getItem("otis_dio_otis_model")).toBe(model);
    }
  });

  it("write_selected_reasoning_effort writes the storage entry directly, for every selectable effort", () => {
    for (const effort of selectable_reasoning_efforts) {
      write_selected_reasoning_effort(effort);
      expect(window.localStorage.getItem("otis_dio_otis_reasoning_effort")).toBe(effort);
    }
  });

  it("falls back to the default when the stored model is outside the selectable range", () => {
    window.localStorage.setItem("otis_dio_otis_model", "claude-nonexistent");
    expect(read_selected_otis_model()).toBe(otis_model);
    expect(window.localStorage.getItem("otis_dio_otis_model")).toBe("claude-nonexistent");
  });

  it("falls back to the default when the stored reasoning effort is outside the selectable range", () => {
    window.localStorage.setItem("otis_dio_otis_reasoning_effort", "extreme");
    expect(read_selected_reasoning_effort()).toBe(otis_reasoning_effort);
    expect(window.localStorage.getItem("otis_dio_otis_reasoning_effort")).toBe("extreme");
  });

  it("reads the reveal flag as false when absent, and round-trips both states", () => {
    expect(read_model_selection_revealed()).toBe(false);
    write_model_selection_revealed(true);
    expect(read_model_selection_revealed()).toBe(true);
    write_model_selection_revealed(false);
    expect(read_model_selection_revealed()).toBe(false);
  });

  it("write_model_selection_revealed writes the storage entry directly", () => {
    write_model_selection_revealed(true);
    expect(window.localStorage.getItem("otis_dio_model_selection_revealed")).toBe("true");
  });

  it("reads an unrecognised reveal value as false", () => {
    window.localStorage.setItem("otis_dio_model_selection_revealed", "yes");
    expect(read_model_selection_revealed()).toBe(false);
  });
});

describe("technical_config_storage — reads never log", () => {
  beforeEach(() => {
    window.localStorage.clear();
    log_mock.mockClear();
  });

  it("one call of each of the five reads with every stored value outside its range makes nothing log", () => {
    window.localStorage.setItem("otis_dio_cache_enabled", "no");
    window.localStorage.setItem("otis_dio_cache_TTL", "10m");
    window.localStorage.setItem("otis_dio_otis_model", "x");
    window.localStorage.setItem("otis_dio_otis_reasoning_effort", "x");
    window.localStorage.setItem("otis_dio_model_selection_revealed", "yes");

    read_cache_enabled();
    read_cache_TTL();
    read_selected_otis_model();
    read_selected_reasoning_effort();
    read_model_selection_revealed();

    expect(log_mock).not.toHaveBeenCalled();
  });
});
