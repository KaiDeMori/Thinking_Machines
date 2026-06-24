import { describe, it, expect, beforeEach } from "vitest";

import {
  clear_active_topic_pointer,
  clear_turn_draft,
  read_active_topic_pointer,
  read_turn_draft,
  save_turn_draft,
  set_active_topic_pointer,
} from "@src/storage/topic_store";

// The active-Topic pointer and the prompt draft are the localStorage half of the topic store
// (Topics themselves live in IndexedDB, exercised by the manual end-to-end check). jsdom
// provides a real localStorage, so these are genuine round-trips.
describe("topic_store — active-Topic pointer", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads null when no Topic is active", () => {
    expect(read_active_topic_pointer()).toBeNull();
  });

  it("sets, reads back, and clears the pointer", () => {
    set_active_topic_pointer("topic-123");
    expect(read_active_topic_pointer()).toBe("topic-123");
    clear_active_topic_pointer();
    expect(read_active_topic_pointer()).toBeNull();
  });
});

describe("topic_store — prompt draft", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("round-trips and clears the draft", () => {
    expect(read_turn_draft()).toBeNull();
    save_turn_draft("half a thought");
    expect(read_turn_draft()).toBe("half a thought");
    clear_turn_draft();
    expect(read_turn_draft()).toBeNull();
  });
});
