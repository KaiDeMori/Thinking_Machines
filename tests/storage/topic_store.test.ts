import { describe, it, expect, beforeEach } from "vitest";

import {
  build_pending_turn_record,
  clear_active_topic_pointer,
  clear_turn_draft,
  derive_topic_title,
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

describe("topic_store — derive_topic_title", () => {
  it("uses the opening words as written when they are short", () => {
    expect(derive_topic_title("Why is the sky blue?")).toBe("Why is the sky blue?");
  });

  it("takes the first non-empty line and collapses inner whitespace", () => {
    expect(derive_topic_title("\n  How   do tides\twork?  \nand the moon")).toBe(
      "How do tides work?",
    );
  });

  it("truncates an over-long opening with an ellipsis", () => {
    const long_prompt = "a".repeat(80);
    const title = derive_topic_title(long_prompt);
    expect(title.endsWith("…")).toBe(true);
    expect(title.length).toBeLessThanOrEqual(61);
  });

  it("returns an empty string for whitespace-only input", () => {
    expect(derive_topic_title("   \n  ")).toBe("");
  });
});

describe("topic_store — build_pending_turn_record", () => {
  it("starts a turn awaiting a reply with no reply text yet", () => {
    const turn = build_pending_turn_record({ intent_id: "discussion", user_prompt: "Hello" });
    expect(turn.turn_status).toBe("awaiting_reply");
    expect(turn.otis_reply).toBeNull();
    expect(turn.intent_id).toBe("discussion");
    expect(turn.user_prompt).toBe("Hello");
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
