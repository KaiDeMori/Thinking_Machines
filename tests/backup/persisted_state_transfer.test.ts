import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import {
  assert_store_sets_match,
  Persistence_schema_error,
  read_all_object_stores,
  read_backed_up_local_storage,
  replace_backed_up_local_storage,
} from "@src/backup/persisted_state_transfer";
import { logging_enabled_storage_key } from "@src/diagnostics/otis_log";
import { validate_stored_conversation, type Stored_conversation } from "@src/storage/conversation_store";
import { conversations_store_name } from "@src/storage/indexed_db";
import { put_record } from "@src/storage/seam/database_seam";
import {
  anthropic_api_key_storage_key,
  API_key_removal_flag_storage_key,
  read_API_key_removal_flag,
  read_stored_api_key,
  set_API_key_removal_flag,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import { usage_records_storage_key } from "@src/storage/usage_records_store";

const first_backed_up_key = "otis_dio_first_entry";
const second_backed_up_key = "otis_dio_second_entry";
const third_backed_up_key = "otis_dio_third_entry";
const console_logging_key = "otis_dio_logging_enabled";
const gallery_key = "otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/default";

const cache_TTL_key = "otis_dio_cache_TTL";
const gallery_style_key = "otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a";

// The seven keys "The Backup" describes as the live localStorage ahead of its three items: two are taken by a backup, and five are left alone or lack the app prefix.
function seed_live_local_storage(): void {
  window.localStorage.setItem(usage_records_storage_key, "[]");
  window.localStorage.setItem(cache_TTL_key, "1h");
  window.localStorage.setItem(anthropic_api_key_storage_key, "sk-ant-live");
  window.localStorage.setItem(API_key_removal_flag_storage_key, "true");
  window.localStorage.setItem(logging_enabled_storage_key, "false");
  window.localStorage.setItem(gallery_style_key, "{}");
  window.localStorage.setItem("unrelated_key", "x");
}

describe("persisted_state_transfer — read_backed_up_local_storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("is empty on a fresh install", () => {
    expect(read_backed_up_local_storage()).toEqual({});
  });

  it("takes every entry with the app prefix, as its raw string, and nothing else", () => {
    window.localStorage.setItem(first_backed_up_key, "value_1");
    window.localStorage.setItem(second_backed_up_key, "value_2");
    window.localStorage.setItem(third_backed_up_key, "value_3");
    window.localStorage.setItem(console_logging_key, "false");
    window.localStorage.setItem(gallery_key, "{}");
    window.localStorage.setItem("unrelated", "x");
    expect(read_backed_up_local_storage()).toEqual({
      [first_backed_up_key]: "value_1",
      [second_backed_up_key]: "value_2",
      [third_backed_up_key]: "value_3",
    });
  });

  it("leaves the API key out although it carries the prefix", () => {
    write_stored_api_key("sk-ant-test");
    window.localStorage.setItem(second_backed_up_key, "value_2");
    expect(read_backed_up_local_storage()).toEqual({ [second_backed_up_key]: "value_2" });
  });

  it("leaves the API key removal flag out although it carries the prefix", () => {
    set_API_key_removal_flag();
    window.localStorage.setItem(second_backed_up_key, "value_2");
    expect(read_backed_up_local_storage()).toEqual({ [second_backed_up_key]: "value_2" });
  });

  it("takes only the usage records and the cache TTL out of the technical-config-like keys", () => {
    seed_live_local_storage();
    expect(read_backed_up_local_storage()).toEqual({
      [usage_records_storage_key]: "[]",
      [cache_TTL_key]: "1h",
    });
  });
});

describe("persisted_state_transfer — replace_backed_up_local_storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("removes every existing app entry before writing the archive's entries", () => {
    window.localStorage.setItem("otis_dio_stale_entry", "{}");
    window.localStorage.setItem(first_backed_up_key, "old");
    replace_backed_up_local_storage({ [first_backed_up_key]: "new", [second_backed_up_key]: "value_2" });
    expect(window.localStorage.getItem("otis_dio_stale_entry")).toBeNull();
    expect(window.localStorage.getItem(first_backed_up_key)).toBe("new");
    expect(window.localStorage.getItem(second_backed_up_key)).toBe("value_2");
  });

  it("keeps the stored API key as it is, even when the archive carries one", () => {
    write_stored_api_key("sk-ant-installed");
    replace_backed_up_local_storage({
      [anthropic_api_key_storage_key]: "sk-ant-from-archive",
      [first_backed_up_key]: "[]",
    });
    expect(read_stored_api_key()).toBe("sk-ant-installed");
  });

  it("keeps a set API key removal flag set when the archive lacks its entry", () => {
    set_API_key_removal_flag();
    replace_backed_up_local_storage({ [first_backed_up_key]: "[]" });
    expect(read_API_key_removal_flag()).toBe(true);
  });

  it("ignores an API key removal flag entry the archive carries", () => {
    replace_backed_up_local_storage({ [API_key_removal_flag_storage_key]: "true", [first_backed_up_key]: "[]" });
    expect(read_API_key_removal_flag()).toBe(false);
  });

  it("never plants an entry outside the app prefix and leaves existing ones alone", () => {
    window.localStorage.setItem(console_logging_key, "true");
    replace_backed_up_local_storage({ [console_logging_key]: "false", unrelated: "x", [first_backed_up_key]: "[]" });
    expect(window.localStorage.getItem(console_logging_key)).toBe("true");
    expect(window.localStorage.getItem("unrelated")).toBeNull();
    expect(window.localStorage.getItem(first_backed_up_key)).toBe("[]");
  });

  it("replaces the cache TTL, drops the usage records the archive lacks, and leaves every other live key as it is", () => {
    seed_live_local_storage();
    replace_backed_up_local_storage({ [cache_TTL_key]: "5m" });
    expect(window.localStorage.getItem(cache_TTL_key)).toBe("5m");
    expect(window.localStorage.getItem(usage_records_storage_key)).toBeNull();
    expect(window.localStorage.getItem(anthropic_api_key_storage_key)).toBe("sk-ant-live");
    expect(window.localStorage.getItem(API_key_removal_flag_storage_key)).toBe("true");
    expect(window.localStorage.getItem(logging_enabled_storage_key)).toBe("false");
    expect(window.localStorage.getItem(gallery_style_key)).toBe("{}");
    expect(window.localStorage.getItem("unrelated_key")).toBe("x");
  });

  it("ignores an archived API key, removal flag, logging flag, and gallery entry, and an entry lacking the app prefix", () => {
    seed_live_local_storage();
    replace_backed_up_local_storage({
      [anthropic_api_key_storage_key]: "sk-ant-archived",
      [API_key_removal_flag_storage_key]: "false",
      [logging_enabled_storage_key]: "true",
      "otis_dio_thinking_visuals_gallery/settings/fractal_clouds/style_b": "{}",
      cache_TTL: "5m",
    });
    expect(window.localStorage.getItem(anthropic_api_key_storage_key)).toBe("sk-ant-live");
    expect(window.localStorage.getItem(API_key_removal_flag_storage_key)).toBe("true");
    expect(window.localStorage.getItem(logging_enabled_storage_key)).toBe("false");
    expect(window.localStorage.getItem(gallery_style_key)).toBe("{}");
    expect(
      window.localStorage.getItem("otis_dio_thinking_visuals_gallery/settings/fractal_clouds/style_b"),
    ).toBeNull();
    expect(window.localStorage.getItem("cache_TTL")).toBeNull();
  });
});

describe("persisted_state_transfer — read_all_object_stores", () => {
  beforeEach(async () => {
    await reset_database();
  });

  async function reset_database(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("otis_dio_personal_data");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  }

  it("answers, for a store, a record written through it on the storage seam", async () => {
    const conversation: Stored_conversation = {
      conversation_id: "c1",
      intent_id: "learn_about",
      created_at: "2026-01-01T00:00:00.000Z",
      conversation_opening: { role: "user", content: "opening" },
      turns: [],
    };
    await put_record({
      store_name: conversations_store_name,
      record: conversation,
      validate: validate_stored_conversation,
    });

    const object_stores = await read_all_object_stores();

    expect(object_stores[conversations_store_name]).toContainEqual(conversation);
  });
});

describe("persisted_state_transfer — assert_store_sets_match", () => {
  const live = ["conversations", "notebooks", "custom_styles"];

  it("accepts the same set in any order", () => {
    expect(() => assert_store_sets_match(live, ["custom_styles", "conversations", "notebooks"])).not.toThrow();
  });

  it("refuses an archive missing a store the app has, naming it", () => {
    expect(() => assert_store_sets_match(live, ["conversations", "notebooks"])).toThrow(Persistence_schema_error);
    expect(() => assert_store_sets_match(live, ["conversations", "notebooks"])).toThrow("custom_styles");
  });

  it("refuses an archive carrying a store the app does not have, naming it", () => {
    expect(() => assert_store_sets_match(live, [...live, "soundscapes"])).toThrow(Persistence_schema_error);
    expect(() => assert_store_sets_match(live, [...live, "soundscapes"])).toThrow("soundscapes");
  });

  it("names both sides when both differ", () => {
    expect(() => assert_store_sets_match(live, ["conversations", "notebooks", "soundscapes"])).toThrow(
      /custom_styles[\s\S]*soundscapes/,
    );
  });
});
