import { describe, it, expect, beforeEach } from "vitest";

import {
  accumulate_watch_time,
  add_watch_time,
  begin_or_resume_onboarding_user,
  create_user,
  promote_onboarding_user_to_current,
  read_all_users,
  read_current_user,
  read_current_user_id,
  read_effective_current_user,
  read_named_users,
  read_onboarding_user,
  read_onboarding_user_id,
  read_watch_time_by_world,
  set_current_user,
  sum_watch_time,
  update_current_user,
  update_onboarding_user,
} from "@src/storage/user_store";

describe("user_store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("starts with no users and no current user", () => {
    expect(read_all_users()).toEqual([]);
    expect(read_current_user()).toBeNull();
  });

  it("creates a complete user, adds it to the list, and makes it current", () => {
    const created = create_user("Robin");
    expect(read_all_users()).toHaveLength(1);
    expect(read_current_user()?.user_id).toBe(created.user_id);
    expect(read_current_user()?.username).toBe("Robin");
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
    begin_or_resume_onboarding_user();
    update_onboarding_user({ username: "Robin", language: "en" });

    promote_onboarding_user_to_current();

    expect(read_onboarding_user_id()).toBeNull();
    expect(read_onboarding_user()).toBeNull();
    expect(read_current_user()?.username).toBe("Robin");
    expect(read_effective_current_user()?.username).toBe("Robin");
    expect(read_named_users().map((user) => user.username)).toContain("Robin");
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

describe("user_store — sum_watch_time", () => {
  it("sums the given worlds' totals, ignoring worlds outside the group", () => {
    const totals = { clouds_in_the_sky: 10_000, fractal_clouds: 4_000, away: 1_000 };
    expect(sum_watch_time(totals, ["clouds_in_the_sky", "fractal_clouds", "fractal_clouds_WebGL"])).toBe(
      14_000,
    );
  });

  it("returns zero for an empty group or empty totals", () => {
    expect(sum_watch_time({}, ["clouds_in_the_sky"])).toBe(0);
    expect(sum_watch_time({ clouds_in_the_sky: 10_000 }, [])).toBe(0);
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
});
