import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  clear_active_conversation_pointer,
  clear_onboarding_resume_step,
  clear_turn_draft,
  delete_session_state,
  read_active_conversation_pointer,
  read_folded_category_ids,
  read_onboarding_resume_step,
  read_turn_draft,
  save_onboarding_resume_step,
  save_turn_draft,
  set_active_conversation_pointer,
  set_category_folded,
} from "@src/storage/session_state_store";
import { create_user, set_current_user } from "@src/storage/user_store";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

function session_state_storage_key(user_id: string): string {
  return "thinking_machines.session_state." + user_id;
}

describe("session_state_store — per-user pointer, draft, and onboarding step", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads null and empty for every field when no user is chosen, and every write is a no-op", () => {
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
    expect(read_onboarding_resume_step()).toBeNull();
    expect(read_folded_category_ids()).toEqual([]);

    set_active_conversation_pointer("c1");
    save_turn_draft("x");
    set_category_folded("cat", true);

    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
    expect(read_onboarding_resume_step()).toBeNull();
    expect(read_folded_category_ids()).toEqual([]);
    expect(window.localStorage.length).toBe(0);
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

  it("sets, reads back, and clears the onboarding resume step for the current user", () => {
    create_user("Robin");
    expect(read_onboarding_resume_step()).toBeNull();
    save_onboarding_resume_step("language");
    expect(read_onboarding_resume_step()).toBe("language");
    clear_onboarding_resume_step();
    expect(read_onboarding_resume_step()).toBeNull();
  });

  it("the pointer, the draft, and the folded categories round-trip per user and survive a switch", () => {
    const alice = create_user("Alice");
    set_active_conversation_pointer("alice-conversation");
    save_turn_draft("alice's half-written thought");
    set_category_folded("alice-category", true);

    const bob = create_user("Bob");
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
    expect(read_folded_category_ids()).toEqual([]);

    set_current_user(alice.user_id);
    expect(read_active_conversation_pointer()).toBe("alice-conversation");
    expect(read_turn_draft()).toBe("alice's half-written thought");
    expect(read_folded_category_ids()).toEqual(["alice-category"]);

    set_current_user(bob.user_id);
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
    expect(read_folded_category_ids()).toEqual([]);
  });
});

describe("session_state_store — delete_session_state", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("removes one user's entry only, even when it is damaged", () => {
    const alice = create_user("Alice");
    set_active_conversation_pointer("alice-conversation");
    const bob = create_user("Bob");
    set_active_conversation_pointer("bob-conversation");

    // The removal reads nothing, so seeding a damaged value under the removed key must not block it.
    window.localStorage.setItem(session_state_storage_key(alice.user_id), "{oops");

    delete_session_state(alice.user_id);

    expect(window.localStorage.getItem(session_state_storage_key(alice.user_id))).toBeNull();
    set_current_user(bob.user_id);
    expect(read_active_conversation_pointer()).toBe("bob-conversation");
  });
});

describe("session_state_store — folded categories", () => {
  beforeEach(() => {
    window.localStorage.clear();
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
    expect(window.localStorage.getItem(session_state_storage_key(robin.user_id))).toBeNull();
  });

  it("unfolding a category that was never folded changes nothing", () => {
    create_user("Robin");
    set_category_folded("c1", false);
    expect(read_folded_category_ids()).toEqual([]);
  });
});

describe("session_state_store — the halt rule", () => {
  let received_failures: Storage_failure[];

  beforeEach(() => {
    window.localStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("an unparseable entry raises from every read and leaves the entry untouched", () => {
    const user = create_user("Robin");
    const key = session_state_storage_key(user.user_id);
    window.localStorage.setItem(key, "{oops");

    let caught: unknown;
    try {
      read_active_conversation_pointer();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain(`the storage entry "${key}"`);
    expect(received_failures).toHaveLength(1);

    expect(() => read_turn_draft()).toThrow(Storage_failure);
    expect(() => read_onboarding_resume_step()).toThrow(Storage_failure);
    expect(() => read_folded_category_ids()).toThrow(Storage_failure);

    expect(window.localStorage.getItem(key)).toBe("{oops");
  });

  it("an unparseable entry raises from set_active_conversation_pointer and leaves the entry untouched", () => {
    const user = create_user("Robin");
    const key = session_state_storage_key(user.user_id);
    window.localStorage.setItem(key, "{oops");

    let caught: unknown;
    try {
      set_active_conversation_pointer("c1");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem(key)).toBe("{oops");
  });

  it("an unparseable entry raises from clear_turn_draft instead of removing the whole key", () => {
    const user = create_user("Robin");
    const key = session_state_storage_key(user.user_id);
    window.localStorage.setItem(key, "{oops");

    let caught: unknown;
    try {
      clear_turn_draft();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem(key)).toBe("{oops");
  });

  it("an unparseable entry raises from set_category_folded and leaves the entry untouched", () => {
    const user = create_user("Robin");
    const key = session_state_storage_key(user.user_id);
    window.localStorage.setItem(key, "{oops");

    let caught: unknown;
    try {
      set_category_folded("cat", true);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem(key)).toBe("{oops");
  });

  it("an empty-string entry raises instead of reading as absence", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(session_state_storage_key(user.user_id), "");
    expect(() => read_turn_draft()).toThrow(Storage_failure);
  });

  it("an entry that is not an object names the whole value", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(session_state_storage_key(user.user_id), "[]");

    let caught: unknown;
    try {
      read_turn_draft();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "record"');
  });

  it("a turn_draft that is a number names the field", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(session_state_storage_key(user.user_id), JSON.stringify({ turn_draft: 7 }));

    let caught: unknown;
    try {
      read_turn_draft();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "turn_draft"');
  });

  it("an active_conversation_id that is the empty string names the field", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(
      session_state_storage_key(user.user_id),
      JSON.stringify({ active_conversation_id: "" }),
    );

    let caught: unknown;
    try {
      read_active_conversation_pointer();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "active_conversation_id"');
  });

  it("an onboarding_resume_step that is the empty string names the field", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(
      session_state_storage_key(user.user_id),
      JSON.stringify({ onboarding_resume_step: "" }),
    );

    let caught: unknown;
    try {
      read_onboarding_resume_step();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "onboarding_resume_step"');
  });

  it("a folded_category_ids that is not an array names the field", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(
      session_state_storage_key(user.user_id),
      JSON.stringify({ folded_category_ids: "cat" }),
    );

    let caught: unknown;
    try {
      read_folded_category_ids();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "folded_category_ids"');
  });

  it("a folded_category_ids element that is not a string names its position", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(
      session_state_storage_key(user.user_id),
      JSON.stringify({ folded_category_ids: ["cat", 3] }),
    );

    let caught: unknown;
    try {
      read_folded_category_ids();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "folded_category_ids[1]"');
  });

  it("an empty turn_draft string is a legitimate value", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(session_state_storage_key(user.user_id), JSON.stringify({ turn_draft: "" }));
    expect(read_turn_draft()).toBe("");
    expect(received_failures).toHaveLength(0);
  });

  it("an empty folded_category_ids array is a legitimate value", () => {
    const user = create_user("Robin");
    window.localStorage.setItem(session_state_storage_key(user.user_id), JSON.stringify({ folded_category_ids: [] }));
    expect(read_folded_category_ids()).toEqual([]);
  });
});

describe("session_state_store — absence, creation, and the persisted shape", () => {
  let received_failures: Storage_failure[];

  beforeEach(() => {
    window.localStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("absence stays a value: every read returns null or empty with no entry, and the handler is not called", () => {
    create_user("Robin");
    expect(read_active_conversation_pointer()).toBeNull();
    expect(read_turn_draft()).toBeNull();
    expect(read_onboarding_resume_step()).toBeNull();
    expect(read_folded_category_ids()).toEqual([]);
    expect(received_failures).toHaveLength(0);
  });

  it("the first write for a user creates the entry with exactly one field", () => {
    const user = create_user("Robin");
    set_active_conversation_pointer("c1");
    const raw = window.localStorage.getItem(session_state_storage_key(user.user_id));
    expect(JSON.parse(raw ?? "null")).toEqual({ active_conversation_id: "c1" });
  });

  it("a clearing call on an absent entry writes nothing", () => {
    const user = create_user("Robin");
    const key = session_state_storage_key(user.user_id);

    clear_turn_draft();
    expect(window.localStorage.getItem(key)).toBeNull();

    clear_active_conversation_pointer();
    expect(window.localStorage.getItem(key)).toBeNull();

    set_category_folded("cat", false);
    expect(window.localStorage.getItem(key)).toBeNull();
  });

  it("a no-op call on an existing entry leaves the raw string identical", () => {
    const user = create_user("Robin");
    set_active_conversation_pointer("c1");
    const key = session_state_storage_key(user.user_id);
    const before = window.localStorage.getItem(key);
    set_category_folded("cat", false);
    expect(window.localStorage.getItem(key)).toBe(before);
  });

  it("a write adds only its own field, leaving the other optional fields absent", () => {
    const user = create_user("Robin");
    set_active_conversation_pointer("c1");
    save_turn_draft("hello");
    const raw = window.localStorage.getItem(session_state_storage_key(user.user_id));
    const parsed = JSON.parse(raw ?? "{}");
    expect(Object.keys(parsed).sort()).toEqual(["active_conversation_id", "turn_draft"]);
  });

  it("the last field removed leaves the entry absent, and a remaining field keeps it", () => {
    const user = create_user("Robin");
    const key = session_state_storage_key(user.user_id);

    set_category_folded("cat", true);
    set_category_folded("cat", false);
    expect(window.localStorage.getItem(key)).toBeNull();

    set_active_conversation_pointer("c1");
    set_category_folded("cat", true);
    set_category_folded("cat", false);
    expect(JSON.parse(window.localStorage.getItem(key) ?? "null")).toEqual({ active_conversation_id: "c1" });
  });
});
