import { describe, it, expect } from "vitest";

import { build_meeting_turn_record } from "@src/storage/meeting_store";

describe("meeting_store — build_meeting_turn_record", () => {
  it("persists the user's words immediately, with the reply still open", () => {
    const turn = build_meeting_turn_record("(I sit down on the rock beside you.)", false);
    expect(turn.user_message).toBe("(I sit down on the rock beside you.)");
    expect(turn.wraps).toBe(false);
    expect(turn.turn_id).not.toBe("");
    expect(turn.created_at).not.toBe("");
    expect(turn.messages).toBeUndefined();
    expect(turn.message_id).toBeUndefined();
  });

  it("carries the closing-message marker, so an interrupted close resumes as a pending wrap", () => {
    expect(build_meeting_turn_record("I'm ready to begin.", true).wraps).toBe(true);
  });
});
