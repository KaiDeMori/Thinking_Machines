import { describe, it, expect, beforeEach } from "vitest";

import {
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
  set_current_user,
  update_current_user,
  update_onboarding_user,
} from "@src/storage/user_store";

// Users are small per-user config in localStorage, with the in-progress onboarding pointer in
// sessionStorage; jsdom provides both.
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
