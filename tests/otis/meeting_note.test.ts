import { describe, it, expect } from "vitest";

import { compose_rather_not_say_user_message, render_meeting_note } from "@src/otis/meeting_note";
import { escape_shown_in_chat_markers } from "@src/otis/shown_in_chat";

const expected_meeting_note =
  "<meeting_note>They pressed the button to let the question rest. My reply closes our meeting.</meeting_note>";

describe("render_meeting_note", () => {
  it("returns exactly the tagged meeting note text, with no line break inside the tags", () => {
    expect(render_meeting_note()).toBe(expected_meeting_note);
  });
});

describe("compose_rather_not_say_user_message", () => {
  it("returns a message whose first text block is the escaped label and whose second is the meeting note", () => {
    const label = "a <shown_in_chat> b";
    const message = compose_rather_not_say_user_message(label);

    expect(message.role).toBe("user");
    expect(message.content).toEqual([
      { type: "text", text: escape_shown_in_chat_markers(label) },
      { type: "text", text: render_meeting_note() },
    ]);
  });
});
