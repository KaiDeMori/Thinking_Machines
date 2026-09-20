import { describe, it, expect, beforeEach } from "vitest";

import {
  clear_active_conversation_pointer,
  clear_turn_draft,
  delete_session_state,
  read_active_conversation_pointer,
  read_folded_category_ids,
  read_turn_draft,
  save_turn_draft,
  set_active_conversation_pointer,
  set_category_folded,
} from "@src/storage/session_state_store";
import { create_user, set_current_user } from "@src/storage/user_store";

describe("session_state_store — per-user pointer and draft", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads null for both when no user is chosen", () => {
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
  });

  it("ignores writes when no user is chosen", () => {
    set_active_conversation_pointer("conversation-123");
    save_turn_draft("half a thought");
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
  });

  it("sets, reads back, and clears the pointer for the current user", () => {
    create_user("Robin");
    expect(read_active_conversation_pointer()).toBeNull();
    set_active_conversation_pointer("conversation-123");
    expect(read_active_conversation_pointer()).toBe("conversation-123");
    clear_active_conversation_pointer();
    expect(read_active_conversation_pointer()).toBeNull();
  });

  it("round-trips and clears the draft for the current user", () => {
    create_user("Robin");
    expect(read_turn_draft()).toBeNull();
    save_turn_draft("half a thought");
    expect(read_turn_draft()).toBe("half a thought");
    clear_turn_draft();
    expect(read_turn_draft()).toBeNull();
  });

  it("keeps each user's pointer and draft separate, preserved across a switch", () => {
    const alice = create_user("Alice");
    set_active_conversation_pointer("alice-conversation");
    save_turn_draft("alice's half-written thought");

    const bob = create_user("Bob");
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();

    set_current_user(alice.user_id);
    expect(read_active_conversation_pointer()).toBe("alice-conversation");
    expect(read_turn_draft()).toBe("alice's half-written thought");

    set_current_user(bob.user_id);
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
  });
});

describe("session_state_store — delete_session_state", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("removes that user's key and leaves another user's key", () => {
    const alice = create_user("Alice");
    set_active_conversation_pointer("alice-conversation");
    const bob = create_user("Bob");
    set_active_conversation_pointer("bob-conversation");

    delete_session_state(alice.user_id);

    expect(window.localStorage.getItem("thinking_machines.session_state." + alice.user_id)).toBeNull();
    set_current_user(bob.user_id);
    expect(read_active_conversation_pointer()).toBe("bob-conversation");
  });
});

describe("session_state_store — folded categories", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads an empty list when no user is chosen and ignores writes", () => {
    set_category_folded("c1", true);
    expect(read_folded_category_ids()).toEqual([]);
  });

  it("stores only the folded categories, in the order they were folded", () => {
    create_user("Robin");
    expect(read_folded_category_ids()).toEqual([]);
    set_category_folded("c2", true);
    set_category_folded("c1", true);
    expect(read_folded_category_ids()).toEqual(["c2", "c1"]);
  });

  it("folding an already folded category keeps it once", () => {
    create_user("Robin");
    set_category_folded("c1", true);
    set_category_folded("c1", true);
    expect(read_folded_category_ids()).toEqual(["c1"]);
  });

  it("unfolding removes the category and the last unfold clears the field", () => {
    const robin = create_user("Robin");
    set_category_folded("c1", true);
    set_category_folded("c2", true);
    set_category_folded("c1", false);
    expect(read_folded_category_ids()).toEqual(["c2"]);
    set_category_folded("c2", false);
    expect(read_folded_category_ids()).toEqual([]);
    expect(window.localStorage.getItem("thinking_machines.session_state." + robin.user_id)).toBeNull();
  });

  it("unfolding a category that was never folded changes nothing", () => {
    create_user("Robin");
    set_category_folded("c1", false);
    expect(read_folded_category_ids()).toEqual([]);
  });

  it("keeps each user's folded categories separate", () => {
    const alice = create_user("Alice");
    set_category_folded("c1", true);
    create_user("Bob");
    expect(read_folded_category_ids()).toEqual([]);
    set_current_user(alice.user_id);
    expect(read_folded_category_ids()).toEqual(["c1"]);
  });
});
