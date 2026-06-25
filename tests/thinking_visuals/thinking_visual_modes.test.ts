import { describe, it, expect } from "vitest";

import { resolve_known_thinking_visual_mode_id } from "@src/thinking_visuals/thinking_visual_modes";

// The thinking-visual mode is remembered per user as the previous turn's choice; resolution keeps
// a recognised id and otherwise falls back to the default, so an unset preference or a mode that
// no longer exists never leaves the chooser without a valid selection.
describe("thinking_visual_modes — resolve_known_thinking_visual_mode_id", () => {
  it("keeps a recognised mode id", () => {
    expect(resolve_known_thinking_visual_mode_id("window")).toBe("window");
  });

  it("defaults to the first mode when the preference is unset", () => {
    expect(resolve_known_thinking_visual_mode_id(null)).toBe("window");
    expect(resolve_known_thinking_visual_mode_id("")).toBe("window");
  });

  it("defaults to the first mode for an unrecognised id (e.g. screen, not yet built)", () => {
    expect(resolve_known_thinking_visual_mode_id("screen")).toBe("window");
  });
});
