import { describe, it, expect, beforeEach } from "vitest";

import {
  create_user,
  read_all_users,
  read_current_user,
  set_current_user,
  update_current_user,
} from "@src/storage/user_store";

// Users are small per-user config in localStorage, which jsdom provides.
describe("user_store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts with no users and no current user", () => {
    expect(read_all_users()).toEqual([]);
    expect(read_current_user()).toBeNull();
  });

  it("creates a user, adds it to the list, and makes it current", () => {
    const created = create_user("Robin");
    expect(read_all_users()).toHaveLength(1);
    expect(read_current_user()?.user_id).toBe(created.user_id);
    expect(read_current_user()?.username).toBe("Robin");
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
});
