import { describe, it, expect, beforeEach } from "vitest";

import { delete_user } from "@src/storage/user_deletion";
import {
  create_user,
  read_current_user,
  read_current_user_id,
  read_named_users,
  set_current_user,
} from "@src/storage/user_store";

describe("user_deletion — delete_user", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("removes the roster record", async () => {
    const robin = create_user("Robin");

    await delete_user(robin.user_id);

    expect(read_named_users()).toEqual([]);
  });

  it("deleting a non-current user leaves the current one", async () => {
    const robin = create_user("Robin");
    const sam = create_user("Sam");
    set_current_user(robin.user_id);

    await delete_user(sam.user_id);

    expect(read_current_user()?.user_id).toBe(robin.user_id);
    expect(read_named_users().map((user) => user.user_id)).toEqual([robin.user_id]);
  });

  it("deleting the current user makes the first remaining named user current", async () => {
    const robin = create_user("Robin");
    const sam = create_user("Sam");
    set_current_user(sam.user_id);

    await delete_user(sam.user_id);

    expect(read_current_user()?.user_id).toBe(robin.user_id);
  });

  it("deleting the last user clears the pointer", async () => {
    const robin = create_user("Robin");
    set_current_user(robin.user_id);

    await delete_user(robin.user_id);

    expect(read_current_user_id()).toBeNull();
  });
});
