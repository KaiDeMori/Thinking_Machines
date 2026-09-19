import { describe, it, expect } from "vitest";

import {
  build_pending_turn_record,
  compare_by_created_at,
  derive_first_prompt_line,
} from "@src/storage/conversation_store";

describe("conversation_store — derive_first_prompt_line", () => {
  it("uses the opening words as written when they are short", () => {
    expect(derive_first_prompt_line("Why is the sky blue?")).toBe("Why is the sky blue?");
  });

  it("takes the first non-empty line and collapses inner whitespace", () => {
    expect(derive_first_prompt_line("\n  How   do tides\twork?  \nand the moon")).toBe(
      "How do tides work?",
    );
  });

  it("keeps a long opening whole up to the ceiling", () => {
    const long_prompt = "a".repeat(200);
    expect(derive_first_prompt_line(long_prompt)).toBe(long_prompt);
  });

  it("truncates an opening beyond the ceiling with an ellipsis", () => {
    const long_prompt = "a".repeat(400);
    const first_prompt_line = derive_first_prompt_line(long_prompt);
    expect(first_prompt_line.endsWith("…")).toBe(true);
    expect(first_prompt_line.length).toBeLessThanOrEqual(301);
  });

  it("returns an empty string for whitespace-only input", () => {
    expect(derive_first_prompt_line("   \n  ")).toBe("");
  });
});

describe("conversation_store — compare_by_created_at", () => {
  it("orders records oldest first by their ISO creation time", () => {
    const records = [
      { created_at: "2026-03-12T21:14:00.000Z" },
      { created_at: "2025-11-02T08:00:00.000Z" },
      { created_at: "2026-01-01T00:00:00.000Z" },
    ];
    expect(records.sort(compare_by_created_at).map((record) => record.created_at)).toEqual([
      "2025-11-02T08:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
      "2026-03-12T21:14:00.000Z",
    ]);
  });

  it("treats equal creation times as equal", () => {
    expect(
      compare_by_created_at({ created_at: "2026-01-01T00:00:00.000Z" }, { created_at: "2026-01-01T00:00:00.000Z" }),
    ).toBe(0);
  });
});

describe("conversation_store — build_pending_turn_record", () => {
  it("starts a turn awaiting a reply with no transcript yet", () => {
    const turn = build_pending_turn_record({ intent_id: "discussion", user_prompt: "Hello" });
    expect(turn.turn_status).toBe("awaiting_reply");
    expect(turn.messages).toBeUndefined();
    expect(turn.intent_id).toBe("discussion");
    expect(turn.user_prompt).toBe("Hello");
  });
});
