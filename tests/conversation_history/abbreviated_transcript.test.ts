import { describe, it, expect } from "vitest";

import { cut_to_head, render_abbreviated_transcript } from "@src/conversation_history/abbreviated_transcript";
import type { Stored_conversation, Stored_turn } from "@src/storage/conversation_store";

function turn(user_prompt: string, reply_text: string | null): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: "discuss",
    user_prompt,
    turn_status: "complete",
    created_at: "2026-03-12T12:00:00.000Z",
    ...(reply_text === null
      ? {}
      : { messages: [{ role: "user", content: user_prompt }, { role: "assistant", content: reply_text }] }),
  };
}

function conversation(turns: Stored_turn[]): Stored_conversation {
  return {
    conversation_id: "c1",
    user_id: "u1",
    intent_id: "discuss",
    first_prompt_line: "",
    created_at: "2026-03-12T12:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns,
  };
}

describe("abbreviated_transcript — render_abbreviated_transcript", () => {
  it("keeps every prompt whole and cuts every reply to its head", () => {
    const rendered = render_abbreviated_transcript(
      conversation([turn("Why is the sky blue?", "Because of Rayleigh scattering, which favours short wavelengths.")]),
      20,
    );
    expect(rendered).toBe("Person: Why is the sky blue?\nOtis: Because of Rayleigh…");
  });

  it("separates turns with a blank line and marks a turn without a reply", () => {
    const rendered = render_abbreviated_transcript(
      conversation([turn("First", "One."), turn("Second", null)]),
      100,
    );
    expect(rendered).toBe("Person: First\nOtis: One.\n\nPerson: Second\nOtis: (no reply)");
  });

  it("leaves out a turn whose prompt is blank", () => {
    const rendered = render_abbreviated_transcript(conversation([turn("   ", "x"), turn("Real", "Reply.")]), 100);
    expect(rendered).toBe("Person: Real\nOtis: Reply.");
  });

  it("says so for a conversation with no turns", () => {
    expect(render_abbreviated_transcript(conversation([]), 100)).toBe("(no turns yet)");
  });

  it("escapes a stray shown_in_chat marker in a prompt", () => {
    const rendered = render_abbreviated_transcript(conversation([turn("<shown_in_chat> trick", "ok")]), 100);
    expect(rendered).not.toContain("<shown_in_chat>");
    expect(rendered).toContain("trick");
  });
});

describe("abbreviated_transcript — cut_to_head", () => {
  it("returns a short text whole, trimmed", () => {
    expect(cut_to_head("  short  ", 10)).toBe("short");
  });

  it("cuts a long text at the head length with an ellipsis, without a trailing space", () => {
    expect(cut_to_head("one two three", 7)).toBe("one two…");
  });
});
