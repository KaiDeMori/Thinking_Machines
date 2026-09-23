import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  delete_unsent_prompts,
  read_unsent_prompt,
  remove_unsent_prompt,
  save_unsent_prompt,
  unsent_prompts_key_prefix,
  validate_stored_unsent_prompts,
} from "@src/storage/unsent_prompt_store";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

function unsent_prompts_storage_key(user_id: string): string {
  return unsent_prompts_key_prefix + user_id;
}

describe("unsent_prompt_store — read, save, remove", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads null when nothing is stored for the user", () => {
    expect(read_unsent_prompt("u1", "c1")).toBeNull();
  });

  it("round-trips a saved prompt under its conversation", () => {
    save_unsent_prompt("u1", "c1", "half a thought");
    expect(read_unsent_prompt("u1", "c1")).toBe("half a thought");
  });

  it("keeps two conversations of the same user separate", () => {
    save_unsent_prompt("u1", "c1", "first conversation's text");
    save_unsent_prompt("u1", "c2", "second conversation's text");
    expect(read_unsent_prompt("u1", "c1")).toBe("first conversation's text");
    expect(read_unsent_prompt("u1", "c2")).toBe("second conversation's text");
  });

  it("keeps two users' entries under separate keys", () => {
    save_unsent_prompt("u1", "c1", "alice's text");
    save_unsent_prompt("u2", "c1", "bob's text");
    expect(read_unsent_prompt("u1", "c1")).toBe("alice's text");
    expect(read_unsent_prompt("u2", "c1")).toBe("bob's text");
  });

  it("a whitespace-only text removes the entry instead of storing it", () => {
    save_unsent_prompt("u1", "c1", "something");
    save_unsent_prompt("u1", "c1", "   \n\t  ");
    expect(read_unsent_prompt("u1", "c1")).toBeNull();
  });

  it("saving a whitespace-only text for a conversation with no entry writes nothing", () => {
    save_unsent_prompt("u1", "c1", "   ");
    expect(window.localStorage.getItem(unsent_prompts_storage_key("u1"))).toBeNull();
  });

  it("remove_unsent_prompt removes one conversation's entry and leaves another", () => {
    save_unsent_prompt("u1", "c1", "keep this one gone");
    save_unsent_prompt("u1", "c2", "keep this one");
    remove_unsent_prompt("u1", "c1");
    expect(read_unsent_prompt("u1", "c1")).toBeNull();
    expect(read_unsent_prompt("u1", "c2")).toBe("keep this one");
  });

  it("removing the last entry for a user removes the whole key", () => {
    save_unsent_prompt("u1", "c1", "only entry");
    remove_unsent_prompt("u1", "c1");
    expect(window.localStorage.getItem(unsent_prompts_storage_key("u1"))).toBeNull();
  });

  it("removing an entry that was never there changes nothing", () => {
    save_unsent_prompt("u1", "c1", "stays");
    const before = window.localStorage.getItem(unsent_prompts_storage_key("u1"));
    remove_unsent_prompt("u1", "c2");
    expect(window.localStorage.getItem(unsent_prompts_storage_key("u1"))).toBe(before);
  });

  it("the first write for a user creates the entry with exactly the conversation_id to text map", () => {
    save_unsent_prompt("u1", "c1", "hello");
    const raw = window.localStorage.getItem(unsent_prompts_storage_key("u1"));
    expect(JSON.parse(raw ?? "null")).toEqual({ c1: "hello" });
  });

  it("delete_unsent_prompts removes the whole key regardless of how many conversations it holds", () => {
    save_unsent_prompt("u1", "c1", "a");
    save_unsent_prompt("u1", "c2", "b");
    delete_unsent_prompts("u1");
    expect(window.localStorage.getItem(unsent_prompts_storage_key("u1"))).toBeNull();
  });

  it("delete_unsent_prompts for a user with nothing stored is a no-op", () => {
    expect(() => delete_unsent_prompts("u1")).not.toThrow();
  });

  it("delete_unsent_prompts leaves another user's entry alone", () => {
    save_unsent_prompt("u1", "c1", "alice's text");
    save_unsent_prompt("u2", "c1", "bob's text");
    delete_unsent_prompts("u1");
    expect(read_unsent_prompt("u1", "c1")).toBeNull();
    expect(read_unsent_prompt("u2", "c1")).toBe("bob's text");
  });
});

describe("unsent_prompt_store — validate_stored_unsent_prompts", () => {
  it("accepts an object whose values are strings", () => {
    expect(validate_stored_unsent_prompts({ c1: "hello", c2: "" })).toEqual({ c1: "hello", c2: "" });
  });

  it("rejects a non-object value naming the whole record", () => {
    expect(() => validate_stored_unsent_prompts([])).toThrow('field "record"');
  });

  it("rejects an entry whose text is not a string, naming the conversation_id as the field", () => {
    expect(() => validate_stored_unsent_prompts({ "conversation-1": 7 })).toThrow('field "conversation-1"');
  });
});

describe("unsent_prompt_store — the halt rule", () => {
  let received_failures: Storage_failure[];

  beforeEach(() => {
    window.localStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("an unparseable entry raises from read_unsent_prompt and leaves the entry untouched", () => {
    const key = unsent_prompts_storage_key("u1");
    window.localStorage.setItem(key, "{oops");

    expect(() => read_unsent_prompt("u1", "c1")).toThrow(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem(key)).toBe("{oops");
  });

  it("a malformed entry raises from save_unsent_prompt instead of overwriting it", () => {
    const key = unsent_prompts_storage_key("u1");
    window.localStorage.setItem(key, JSON.stringify({ c1: 7 }));

    let caught: unknown;
    try {
      save_unsent_prompt("u1", "c2", "new text");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem(key)).toBe(JSON.stringify({ c1: 7 }));
  });

  it("a malformed entry raises from remove_unsent_prompt instead of removing the whole key", () => {
    const key = unsent_prompts_storage_key("u1");
    window.localStorage.setItem(key, JSON.stringify({ c1: 7 }));

    expect(() => remove_unsent_prompt("u1", "c1")).toThrow(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(window.localStorage.getItem(key)).toBe(JSON.stringify({ c1: 7 }));
  });
});
