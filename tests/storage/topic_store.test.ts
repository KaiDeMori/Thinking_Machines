import { describe, it, expect } from "vitest";

import {
  build_pending_turn_record,
  derive_topic_title,
} from "@src/storage/topic_store";

// The pure title/turn helpers of the topic store. Topics themselves live in IndexedDB (exercised
// by the manual end-to-end check); the active-Topic pointer and prompt draft moved to
// session_state_store (see its own test).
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
