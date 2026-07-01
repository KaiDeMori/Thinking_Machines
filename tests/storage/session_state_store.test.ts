import { describe, it, expect, beforeEach } from "vitest";

import {
  clear_active_topic_pointer,
  clear_turn_draft,
  read_active_topic_pointer,
  read_turn_draft,
  save_turn_draft,
  set_active_topic_pointer,
} from "@src/storage/session_state_store";
import { create_user, set_current_user } from "@src/storage/user_store";

// The active-Topic pointer and the prompt draft are per-user session state — a session_state blob
// keyed by user_id in localStorage. jsdom provides a real localStorage, so these are genuine
// round-trips, and the whole point of the store is that they never bleed across users.
describe("session_state_store — per-user pointer and draft", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads null for both when no user is chosen", () => {
    expect(read_active_topic_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
  });

  it("ignores writes when no user is chosen", () => {
    set_active_topic_pointer("topic-123");
    save_turn_draft("half a thought");
    expect(read_active_topic_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
  });

  it("sets, reads back, and clears the pointer for the current user", () => {
    create_user("Robin");
    expect(read_active_topic_pointer()).toBeNull();
    set_active_topic_pointer("topic-123");
    expect(read_active_topic_pointer()).toBe("topic-123");
    clear_active_topic_pointer();
    expect(read_active_topic_pointer()).toBeNull();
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
    set_active_topic_pointer("alice-topic");
    save_turn_draft("alice's half-written thought");

    // create_user makes the new user current: Bob starts with an empty namespace, no bleed.
    const bob = create_user("Bob");
    expect(read_active_topic_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();

    // Switching back restores Alice's own resume-point and draft — loss-free.
    set_current_user(alice.user_id);
    expect(read_active_topic_pointer()).toBe("alice-topic");
    expect(read_turn_draft()).toBe("alice's half-written thought");

    set_current_user(bob.user_id);
    expect(read_active_topic_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
  });
});
