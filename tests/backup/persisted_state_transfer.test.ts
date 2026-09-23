import { describe, it, expect, beforeEach } from "vitest";

import {
  assert_store_sets_match,
  Persistence_schema_error,
  read_backed_up_local_storage,
  replace_backed_up_local_storage,
} from "@src/backup/persisted_state_transfer";
import {
  anthropic_api_key_storage_key,
  API_key_removal_flag_storage_key,
  read_API_key_removal_flag,
  read_stored_api_key,
  set_API_key_removal_flag,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";

const users_key = "thinking_machines.users";
const current_user_key = "thinking_machines.current_user_id";
const session_state_key = "thinking_machines.session_state.u1";
const console_logging_key = "otis_logging_enabled";
const gallery_key = "thinking_visuals_gallery/settings/clouds_in_the_sky/default";

describe("persisted_state_transfer — read_backed_up_local_storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("is empty on a fresh install", () => {
    expect(read_backed_up_local_storage()).toEqual({});
  });

  it("takes every entry with the app prefix, as its raw string, and nothing else", () => {
    window.localStorage.setItem(users_key, '[{"user_id":"u1"}]');
    window.localStorage.setItem(current_user_key, "u1");
    window.localStorage.setItem(session_state_key, '{"active_conversation_id":"t1"}');
    window.localStorage.setItem(console_logging_key, "false");
    window.localStorage.setItem(gallery_key, "{}");
    window.localStorage.setItem("unrelated", "x");
    expect(read_backed_up_local_storage()).toEqual({
      [users_key]: '[{"user_id":"u1"}]',
      [current_user_key]: "u1",
      [session_state_key]: '{"active_conversation_id":"t1"}',
    });
  });

  it("leaves the API key out although it carries the prefix", () => {
    write_stored_api_key("sk-ant-test");
    window.localStorage.setItem(current_user_key, "u1");
    expect(read_backed_up_local_storage()).toEqual({ [current_user_key]: "u1" });
  });

  it("leaves the API key removal flag out although it carries the prefix", () => {
    set_API_key_removal_flag();
    window.localStorage.setItem(current_user_key, "u1");
    expect(read_backed_up_local_storage()).toEqual({ [current_user_key]: "u1" });
  });
});

describe("persisted_state_transfer — replace_backed_up_local_storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("removes every existing app entry before writing the archive's entries", () => {
    window.localStorage.setItem("thinking_machines.session_state.u_old", "{}");
    window.localStorage.setItem(users_key, "old");
    replace_backed_up_local_storage({ [users_key]: "new", [current_user_key]: "u1" });
    expect(window.localStorage.getItem("thinking_machines.session_state.u_old")).toBeNull();
    expect(window.localStorage.getItem(users_key)).toBe("new");
    expect(window.localStorage.getItem(current_user_key)).toBe("u1");
  });

  it("keeps the stored API key as it is, even when the archive carries one", () => {
    write_stored_api_key("sk-ant-installed");
    replace_backed_up_local_storage({ [anthropic_api_key_storage_key]: "sk-ant-from-archive", [users_key]: "[]" });
    expect(read_stored_api_key()).toBe("sk-ant-installed");
  });

  it("keeps a set API key removal flag set when the archive lacks its entry", () => {
    set_API_key_removal_flag();
    replace_backed_up_local_storage({ [users_key]: "[]" });
    expect(read_API_key_removal_flag()).toBe(true);
  });

  it("ignores an API key removal flag entry the archive carries", () => {
    replace_backed_up_local_storage({ [API_key_removal_flag_storage_key]: "true", [users_key]: "[]" });
    expect(read_API_key_removal_flag()).toBe(false);
  });

  it("never plants an entry outside the app prefix and leaves existing ones alone", () => {
    window.localStorage.setItem(console_logging_key, "true");
    replace_backed_up_local_storage({ [console_logging_key]: "false", unrelated: "x", [users_key]: "[]" });
    expect(window.localStorage.getItem(console_logging_key)).toBe("true");
    expect(window.localStorage.getItem("unrelated")).toBeNull();
    expect(window.localStorage.getItem(users_key)).toBe("[]");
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
