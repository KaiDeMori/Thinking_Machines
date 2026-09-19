import { describe, it, expect } from "vitest";

import {
  build_pending_turn_record,
  derive_topic_title,
} from "@src/storage/topic_store";

describe("topic_store — derive_topic_title", () => {
  it("uses the opening words as written when they are short", () => {
    expect(derive_topic_title("Why is the sky blue?")).toBe("Why is the sky blue?");
  });

  it("takes the first non-empty line and collapses inner whitespace", () => {
    expect(derive_topic_title("\n  How   do tides\twork?  \nand the moon")).toBe(
      "How do tides work?",
    );
  });

  it("keeps a long opening whole up to the ceiling", () => {
    const long_prompt = "a".repeat(200);
    expect(derive_topic_title(long_prompt)).toBe(long_prompt);
  });

  it("truncates an opening beyond the ceiling with an ellipsis", () => {
    const long_prompt = "a".repeat(400);
    const title = derive_topic_title(long_prompt);
    expect(title.endsWith("…")).toBe(true);
    expect(title.length).toBeLessThanOrEqual(301);
  });

  it("returns an empty string for whitespace-only input", () => {
    expect(derive_topic_title("   \n  ")).toBe("");
  });
});

describe("topic_store — build_pending_turn_record", () => {
  it("starts a turn awaiting a reply with no transcript yet", () => {
    const turn = build_pending_turn_record({ intent_id: "discussion", user_prompt: "Hello" });
    expect(turn.turn_status).toBe("awaiting_reply");
    expect(turn.messages).toBeUndefined();
    expect(turn.intent_id).toBe("discussion");
    expect(turn.user_prompt).toBe("Hello");
  });
});
