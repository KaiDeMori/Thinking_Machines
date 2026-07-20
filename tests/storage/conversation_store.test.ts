import { describe, it, expect } from "vitest";

import {
  build_conversation_turn_record,
  conversation_turns_to_messages,
  type Stored_conversation_turn,
} from "@src/storage/conversation_store";

function completed_turn(user_message: string, otis_reply: string): Stored_conversation_turn {
  return { ...build_conversation_turn_record(user_message, false), otis_reply };
}

describe("conversation_store — build_conversation_turn_record", () => {
  it("persists the user's words immediately, with the reply still open", () => {
    const turn = build_conversation_turn_record("(I sit down on the rock beside you.)", false);
    expect(turn.user_message).toBe("(I sit down on the rock beside you.)");
    expect(turn.otis_reply).toBeNull();
    expect(turn.wraps).toBe(false);
    expect(turn.turn_id).not.toBe("");
    expect(turn.created_at).not.toBe("");
  });

  it("carries the closing-message marker, so an interrupted close resumes as a pending wrap", () => {
    expect(build_conversation_turn_record("I'm ready to begin.", true).wraps).toBe(true);
  });
});

describe("conversation_store — conversation_turns_to_messages", () => {
  it("maps completed turns to alternating user and assistant messages", () => {
    const turns = [completed_turn("Hello", "Well met."), completed_turn("I like rivers", "Tell me more.")];
    expect(conversation_turns_to_messages(turns)).toEqual([
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Well met." },
      { role: "user", content: "I like rivers" },
      { role: "assistant", content: "Tell me more." },
    ]);
  });

  it("includes a pending turn's user side only, so the request can be built from the persisted record", () => {
    const turns = [completed_turn("Hello", "Well met."), build_conversation_turn_record("I'm ready to begin.", true)];
    expect(conversation_turns_to_messages(turns)).toEqual([
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Well met." },
      { role: "user", content: "I'm ready to begin." },
    ]);
  });

  it("maps no turns to no messages", () => {
    expect(conversation_turns_to_messages([])).toEqual([]);
  });

  it("applies an injected text transform to the user and reply text", () => {
    const shout = (text: string) => text.toUpperCase();
    const turns = [completed_turn("hi", "hello")];
    expect(conversation_turns_to_messages(turns, shout)).toEqual([
      { role: "user", content: "HI" },
      { role: "assistant", content: "HELLO" },
    ]);
  });
});
