import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@src/storage/user_database_deletion", () => ({
  delete_user_database_records: vi.fn().mockResolvedValue(undefined),
}));

import { set_active_conversation_pointer } from "@src/storage/session_state_store";
import { read_unsent_prompt, save_unsent_prompt, unsent_prompts_key_prefix } from "@src/storage/unsent_prompt_store";
import { delete_user_database_records } from "@src/storage/user_database_deletion";
import { delete_user } from "@src/storage/user_deletion";
import {
  create_user,
  read_current_user,
  read_current_user_id,
  read_named_users,
  set_current_user,
} from "@src/storage/user_store";

const database_deletion_mock = vi.mocked(delete_user_database_records);

describe("user_deletion — delete_user", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    database_deletion_mock.mockClear();
    database_deletion_mock.mockResolvedValue(undefined);
  });

  it("calls the database step with the id before the record goes", async () => {
    const robin = create_user("Robin");
    let record_present_during_call = false;
    database_deletion_mock.mockImplementationOnce(async (user_id: string) => {
      record_present_during_call = read_named_users().some((user) => user.user_id === user_id);
    });

    await delete_user(robin.user_id);

    expect(database_deletion_mock).toHaveBeenCalledWith(robin.user_id);
    expect(record_present_during_call).toBe(true);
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

  it("removes the session-state key of the deleted user", async () => {
    const robin = create_user("Robin");
    set_current_user(robin.user_id);
    set_active_conversation_pointer("robin-conversation");

    await delete_user(robin.user_id);

    expect(window.localStorage.getItem("thinking_machines.session_state." + robin.user_id)).toBeNull();
  });

  it("removes the unsent_prompts key of the deleted user, leaving another user's entry", async () => {
    const robin = create_user("Robin");
    const sam = create_user("Sam");
    save_unsent_prompt(robin.user_id, "robin-conversation", "half a thought");
    save_unsent_prompt(sam.user_id, "sam-conversation", "sam's text");
    set_current_user(robin.user_id);

    await delete_user(robin.user_id);

    expect(window.localStorage.getItem(unsent_prompts_key_prefix + robin.user_id)).toBeNull();
    expect(read_unsent_prompt(sam.user_id, "sam-conversation")).toBe("sam's text");
  });
});
