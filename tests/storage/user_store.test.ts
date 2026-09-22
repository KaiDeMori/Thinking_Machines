import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  accumulate_watch_time,
  add_watch_time,
  assert_user_records_readable,
  begin_or_resume_onboarding_user,
  clear_current_user_id,
  create_user,
  delete_unnamed_user_records,
  delete_user_record,
  promote_onboarding_user_to_current,
  read_all_users,
  read_current_user,
  read_current_user_id,
  read_effective_current_user,
  read_expert_world_ids,
  read_named_users,
  read_onboarding_user,
  read_onboarding_user_id,
  read_watch_time_by_world,
  set_current_user,
  update_current_user,
  update_onboarding_user,
} from "@src/storage/user_store";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

const stored_user_field_names = [
  "user_id",
  "username",
  "language",
  "theme",
  "visual_representation",
  "reading_font",
  "code_font",
  "font_size",
  "expert_world_ids",
  "watch_time_by_world",
  "blank_screen_color",
  "wide_column",
  "prompt_box_maximized",
].sort();

function complete_user_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user_id: "user-1",
    username: "Seed",
    language: null,
    theme: null,
    visual_representation: null,
    reading_font: null,
    code_font: null,
    font_size: null,
    expert_world_ids: [],
    watch_time_by_world: {},
    blank_screen_color: null,
    wide_column: false,
    prompt_box_maximized: false,
    ...overrides,
  };
}

describe("user_store", () => {
  let received_failures: Storage_failure[];

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("starts with no users and no current user", () => {
    expect(read_all_users()).toEqual([]);
    expect(read_current_user()).toBeNull();
    expect(received_failures).toHaveLength(0);
  });

  it("creates a complete user, adds it to the list, and makes it current", () => {
    const created = create_user("Robin");
    expect(read_all_users()).toHaveLength(1);
    expect(Object.keys(read_all_users()[0]).sort()).toEqual(stored_user_field_names);
    expect(read_current_user_id()).toBe(created.user_id);
    expect(read_current_user()).toEqual(created);
  });

  it("creates a user with the reading column and the normal prompt box", () => {
    const created = create_user("Robin");
    expect(created.wide_column).toBe(false);
    expect(created.prompt_box_maximized).toBe(false);
    expect(read_current_user()?.wide_column).toBe(false);
    expect(read_current_user()?.prompt_box_maximized).toBe(false);
  });

  it("reads the current user's id alone, without loading the record", () => {
    expect(read_current_user_id()).toBeNull();
    const created = create_user("Robin");
    expect(read_current_user_id()).toBe(created.user_id);
  });

  it("keeps separate users and switches the current one", () => {
    const first = create_user("Robin");
    const second = create_user("Sam");
    expect(read_all_users()).toHaveLength(2);
    expect(read_current_user()?.user_id).toBe(second.user_id);

    set_current_user(first.user_id);
    expect(read_current_user()?.user_id).toBe(first.user_id);
  });

  it("merges config changes into the current user only", () => {
    const first = create_user("Robin");
    create_user("Sam");
    set_current_user(first.user_id);

    update_current_user({ language: "english", theme: "dark (positive-bias)" });

    const robin = read_all_users().find((user) => user.user_id === first.user_id);
    const sam = read_all_users().find((user) => user.user_id !== first.user_id);
    expect(robin?.language).toBe("english");
    expect(robin?.theme).toBe("dark (positive-bias)");
    expect(sam?.language).toBeNull();
  });

  it("parks an in-progress onboarding user without making it current or listing it", () => {
    const onboarding_user = begin_or_resume_onboarding_user();

    expect(onboarding_user.username).toBe("");
    expect(read_onboarding_user_id()).toBe(onboarding_user.user_id);
    expect(read_onboarding_user()?.user_id).toBe(onboarding_user.user_id);
    expect(read_current_user()).toBeNull();
    expect(read_effective_current_user()?.user_id).toBe(onboarding_user.user_id);
    expect(read_named_users()).toEqual([]);
  });

  it("begin_or_resume_onboarding_user leaves an existing current user's id unchanged", () => {
    const ada = create_user("Ada");
    const onboarding_user = begin_or_resume_onboarding_user();
    expect(read_onboarding_user_id()).toBe(onboarding_user.user_id);
    expect(read_current_user_id()).toBe(ada.user_id);
  });

  it("reuses this tab's in-progress user instead of starting another", () => {
    const first = begin_or_resume_onboarding_user();
    const resumed = begin_or_resume_onboarding_user();
    expect(resumed.user_id).toBe(first.user_id);
    expect(read_all_users()).toHaveLength(1);
  });

  it("writes onboarding choices to the parked record, leaving the current user untouched", () => {
    const ada = create_user("Ada");
    const onboarding_user = begin_or_resume_onboarding_user();

    update_onboarding_user({ language: "de", theme: "dark" });

    expect(read_onboarding_user()?.language).toBe("de");
    expect(read_effective_current_user()?.user_id).toBe(onboarding_user.user_id);
    expect(read_all_users().find((user) => user.user_id === ada.user_id)?.language).toBeNull();
  });

  it("promotes the named onboarding user to current and ends the in-progress flow", () => {
    const onboarding_user = begin_or_resume_onboarding_user();
    update_onboarding_user({ username: "Robin", language: "en" });

    promote_onboarding_user_to_current();

    expect(read_current_user_id()).toBe(onboarding_user.user_id);
    expect(read_onboarding_user_id()).toBeNull();
    expect(read_onboarding_user()).toBeNull();
    expect(read_current_user()?.username).toBe("Robin");
    expect(read_effective_current_user()?.username).toBe("Robin");
    expect(read_named_users().map((user) => user.username)).toContain("Robin");
  });

  it("update_current_user changes only the current user's record and keeps its shape", () => {
    const robin = create_user("Robin");
    const before_robin = read_all_users().find((user) => user.user_id === robin.user_id);
    const sam = create_user("Sam");

    update_current_user({ username: "Grace" });

    expect(read_all_users().find((user) => user.user_id === robin.user_id)).toEqual(before_robin);
    const updated_sam = read_all_users().find((user) => user.user_id === sam.user_id);
    expect(updated_sam?.username).toBe("Grace");
    expect(Object.keys(updated_sam as object).sort()).toEqual(stored_user_field_names);
  });

  it("update_current_user with no current user writes nothing", () => {
    const before = window.localStorage.getItem("thinking_machines.users");
    update_current_user({ wide_column: true });
    expect(window.localStorage.getItem("thinking_machines.users")).toBe(before);
  });

  it("read_expert_world_ids and read_watch_time_by_world read the current user's fields, and the empty container means only that there is no current user", () => {
    expect(read_expert_world_ids()).toEqual([]);
    expect(read_watch_time_by_world()).toEqual({});

    create_user("Robin");
    update_current_user({
      expert_world_ids: ["clouds_in_the_sky", "away"],
      watch_time_by_world: { clouds_in_the_sky: 4_000 },
    });

    expect(read_expert_world_ids()).toEqual(["clouds_in_the_sky", "away"]);
    expect(read_watch_time_by_world()).toEqual({ clouds_in_the_sky: 4_000 });
  });
});

describe("user_store — deletion", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("delete_user_record removes that record only", () => {
    const robin = create_user("Robin");
    const sam = create_user("Sam");
    delete_user_record(robin.user_id);
    expect(read_all_users().map((user) => user.user_id)).toEqual([sam.user_id]);
  });

  it("delete_user_record on an unknown id leaves the stored string byte-for-byte as it was", () => {
    create_user("Robin");
    const before = window.localStorage.getItem("thinking_machines.users");
    delete_user_record("does-not-exist");
    expect(window.localStorage.getItem("thinking_machines.users")).toBe(before);
  });

  it("delete_unnamed_user_records on a fresh store leaves the roster key absent", () => {
    delete_unnamed_user_records();
    expect(window.localStorage.getItem("thinking_machines.users")).toBeNull();
  });

  it("delete_unnamed_user_records with no unnamed record leaves the stored string byte-for-byte as it was", () => {
    create_user("Robin");
    create_user("Sam");
    const before = window.localStorage.getItem("thinking_machines.users");
    delete_unnamed_user_records();
    expect(window.localStorage.getItem("thinking_machines.users")).toBe(before);
  });

  it("delete_unnamed_user_records removes every unnamed record and keeps every named one, in order", () => {
    const robin = create_user("Robin");
    begin_or_resume_onboarding_user();
    const sam = create_user("Sam");
    delete_unnamed_user_records();
    expect(read_all_users().map((user) => user.user_id)).toEqual([robin.user_id, sam.user_id]);
  });

  it("set_current_user writes the raw pointer and clear_current_user_id removes it", () => {
    set_current_user("abc");
    expect(read_current_user_id()).toBe("abc");
    expect(window.localStorage.getItem("thinking_machines.current_user_id")).toBe("abc");

    clear_current_user_id();
    expect(read_current_user_id()).toBeNull();
    expect(window.localStorage.getItem("thinking_machines.current_user_id")).toBeNull();
  });
});

describe("user_store — accumulate_watch_time", () => {
  it("adds a new world's duration to empty totals", () => {
    expect(accumulate_watch_time({}, "clouds_in_the_sky", 5_000)).toEqual({
      clouds_in_the_sky: 5_000,
    });
  });

  it("adds onto an existing world's total, leaving other worlds untouched", () => {
    const totals = { clouds_in_the_sky: 10_000, away: 2_000 };
    expect(accumulate_watch_time(totals, "clouds_in_the_sky", 3_000)).toEqual({
      clouds_in_the_sky: 13_000,
      away: 2_000,
    });
  });

  it("discards a non-positive duration, returning the same reference", () => {
    const totals = { clouds_in_the_sky: 10_000 };
    expect(accumulate_watch_time(totals, "clouds_in_the_sky", 0)).toBe(totals);
    expect(accumulate_watch_time(totals, "clouds_in_the_sky", -500)).toBe(totals);
  });
});

describe("user_store — add_watch_time", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("accumulates onto the current user's totals", () => {
    create_user("Robin");
    add_watch_time("clouds_in_the_sky", 5_000);
    add_watch_time("clouds_in_the_sky", 2_000);
    add_watch_time("away", 1_000);

    expect(read_watch_time_by_world()).toEqual({ clouds_in_the_sky: 7_000, away: 1_000 });
  });

  it("keeps a non-positive duration a no-op", () => {
    create_user("Robin");
    add_watch_time("clouds_in_the_sky", 0);
    expect(read_watch_time_by_world()).toEqual({});
  });

  it("writes to the in-progress onboarding user, not the current one", () => {
    create_user("Robin");
    begin_or_resume_onboarding_user();

    add_watch_time("clouds_in_the_sky", 5_000);

    expect(read_effective_current_user()?.watch_time_by_world).toEqual({ clouds_in_the_sky: 5_000 });
    expect(read_current_user()?.watch_time_by_world).toEqual({});
  });

  it("accumulates across calls and persists the total on the stored record", () => {
    const robin = create_user("Robin");
    add_watch_time("clouds_in_the_sky", 1_000);
    add_watch_time("clouds_in_the_sky", 1_000);

    expect(read_watch_time_by_world()).toEqual({ clouds_in_the_sky: 2_000 });
    const stored = read_all_users().find((user) => user.user_id === robin.user_id);
    expect(stored?.watch_time_by_world).toEqual({ clouds_in_the_sky: 2_000 });
  });
});

describe("user_store — the halt rule", () => {
  let received_failures: Storage_failure[];

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("an unparseable roster raises from the read and leaves the entry untouched", () => {
    window.localStorage.setItem("thinking_machines.users", "not json");

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('the storage entry "thinking_machines.users"');
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem("thinking_machines.users")).toBe("not json");
  });

  it("an empty-string roster raises the same way", () => {
    window.localStorage.setItem("thinking_machines.users", "");

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect(window.localStorage.getItem("thinking_machines.users")).toBe("");
  });

  it("a roster that is not an array names the whole value", () => {
    window.localStorage.setItem("thinking_machines.users", "{}");

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "record"');
  });

  it("a roster element missing a field raises and names its position", () => {
    const first = complete_user_record({ user_id: "user-1" });
    const second = complete_user_record({ user_id: "user-2" });
    delete second.username;
    const raw = JSON.stringify([first, second]);
    window.localStorage.setItem("thinking_machines.users", raw);

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[1].username"');
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem("thinking_machines.users")).toBe(raw);
  });

  it("a user_id that is the empty string names its position", () => {
    const record = complete_user_record({ user_id: "" });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].user_id"');
  });

  it("a language that is a number names its position", () => {
    const record = complete_user_record({ language: 5 });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].language"');
  });

  it("a wide_column that is the string \"false\" names its position", () => {
    const record = complete_user_record({ wide_column: "false" });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].wide_column"');
  });

  it("an expert_world_ids that is an object names its position", () => {
    const record = complete_user_record({ expert_world_ids: {} });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].expert_world_ids"');
  });

  it("an expert_world_ids element that is a number names its position", () => {
    const record = complete_user_record({ expert_world_ids: ["clouds_in_the_sky", 7] });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].expert_world_ids[1]"');
  });

  it("a watch_time_by_world that is an array names its position", () => {
    const record = complete_user_record({ watch_time_by_world: [] });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].watch_time_by_world"');
  });

  it("a watch_time_by_world value that is a string names its position", () => {
    const record = complete_user_record({ watch_time_by_world: { clouds_in_the_sky: "60000" } });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    let caught: unknown;
    try {
      read_all_users();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].watch_time_by_world.clouds_in_the_sky"');
  });

  it("a record with the empty username, null nullable fields, and empty containers reads back as one legitimate record", () => {
    const record = complete_user_record({ username: "" });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([record]));

    const users = read_all_users();
    expect(users).toEqual([record]);
    expect(received_failures).toHaveLength(0);
    expect(read_named_users()).toEqual([]);
  });

  it("assert_user_records_readable mirrors read_all_users: it throws on an unparseable roster and returns quietly otherwise", () => {
    expect(() => assert_user_records_readable()).not.toThrow();

    window.localStorage.setItem("thinking_machines.users", "not json");
    let caught: unknown;
    try {
      assert_user_records_readable();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);

    const first = complete_user_record({ user_id: "user-1" });
    const second = complete_user_record({ user_id: "user-2" });
    window.localStorage.setItem("thinking_machines.users", JSON.stringify([first, second]));
    expect(() => assert_user_records_readable()).not.toThrow();
  });

  it("the roster writers refuse on a damaged roster and leave it untouched", () => {
    window.localStorage.setItem("thinking_machines.users", "not json");
    set_current_user("any-id");

    expect(() => create_user("Ada")).toThrow(Storage_failure);
    expect(() => delete_user_record("any-id")).toThrow(Storage_failure);
    expect(() => delete_unnamed_user_records()).toThrow(Storage_failure);
    expect(() => update_current_user({ wide_column: true })).toThrow(Storage_failure);

    expect(window.localStorage.getItem("thinking_machines.users")).toBe("not json");
  });
});
