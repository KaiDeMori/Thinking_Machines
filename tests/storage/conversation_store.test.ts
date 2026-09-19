import { describe, it, expect } from "vitest";

import { build_pending_turn_record, compare_by_created_at } from "@src/storage/conversation_store";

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
