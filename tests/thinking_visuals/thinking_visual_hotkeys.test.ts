import { describe, it, expect } from "vitest";

import {
  all_shipped_hotkeys,
  caption_with_hotkey,
  hotkey_from_character,
  hotkey_from_key_event,
  judge_hotkey_entry,
  shipped_hotkey_for,
} from "@src/thinking_visuals/thinking_visual_hotkeys";

describe("thinking_visual_hotkeys — shipped_hotkey_for and all_shipped_hotkeys", () => {
  it("returns the fixed hotkey of each shipped button", () => {
    expect(shipped_hotkey_for("blank_screen", undefined)).toBe("b");
    expect(shipped_hotkey_for("clouds_in_the_sky", "cartoon")).toBe("c");
    expect(shipped_hotkey_for("clouds_in_the_sky", "fluffy")).toBe("f");
    expect(shipped_hotkey_for("clouds_in_the_sky", "turbulent")).toBe("t");
    expect(shipped_hotkey_for("clouds_in_the_sky", "gooey")).toBe("g");
    expect(shipped_hotkey_for("fractal_clouds", "natural")).toBe("n");
    expect(shipped_hotkey_for("fractal_clouds_WebGL", "natural")).toBe("w");
  });

  it("returns undefined for a styled world asked without a style, and for a world without a shipped button", () => {
    expect(shipped_hotkey_for("clouds_in_the_sky", undefined)).toBeUndefined();
    expect(shipped_hotkey_for("away", undefined)).toBeUndefined();
  });

  it("lists every shipped hotkey in table order", () => {
    expect(all_shipped_hotkeys()).toEqual(["b", "c", "f", "t", "g", "n", "w"]);
  });
});

describe("thinking_visual_hotkeys — hotkey_from_character", () => {
  it("lower-cases a letter and keeps a digit", () => {
    expect(hotkey_from_character("F")).toBe("f");
    expect(hotkey_from_character("f")).toBe("f");
    expect(hotkey_from_character("7")).toBe("7");
    expect(hotkey_from_character("Ä")).toBe("ä");
  });

  it("accepts nothing but one letter or one decimal digit", () => {
    for (const character of [" ", "/", "'", "²", "", "ab"]) {
      expect(hotkey_from_character(character)).toBeNull();
    }
  });
});

describe("thinking_visual_hotkeys — hotkey_from_key_event", () => {
  const plain_press = { key: "f", ctrlKey: false, altKey: false, metaKey: false, repeat: false, isComposing: false };

  it("gives the lower-cased key of a press without modifiers, with or without Shift", () => {
    const shifted_press = { ...plain_press, key: "F", shiftKey: true };
    expect(hotkey_from_key_event({ ...plain_press, key: "F" })).toBe("f");
    expect(hotkey_from_key_event(shifted_press)).toBe("f");
  });

  it("gives nothing for a press with Ctrl, Alt, or Meta, a key repeat, or a composition", () => {
    expect(hotkey_from_key_event({ ...plain_press, ctrlKey: true })).toBeNull();
    expect(hotkey_from_key_event({ ...plain_press, altKey: true })).toBeNull();
    expect(hotkey_from_key_event({ ...plain_press, metaKey: true })).toBeNull();
    expect(hotkey_from_key_event({ ...plain_press, repeat: true })).toBeNull();
    expect(hotkey_from_key_event({ ...plain_press, isComposing: true })).toBeNull();
  });

  it("gives nothing for a named key or the space bar", () => {
    expect(hotkey_from_key_event({ ...plain_press, key: "Enter" })).toBeNull();
    expect(hotkey_from_key_event({ ...plain_press, key: "Escape" })).toBeNull();
    expect(hotkey_from_key_event({ ...plain_press, key: " " })).toBeNull();
  });
});

describe("thinking_visual_hotkeys — judge_hotkey_entry", () => {
  const nothing_taken: ReadonlySet<string> = new Set();

  it("reads an empty entry as no hotkey", () => {
    expect(judge_hotkey_entry("", nothing_taken)).toEqual({ kind: "none" });
  });

  it("accepts a free letter in either case, normalised to lower case", () => {
    expect(judge_hotkey_entry("x", nothing_taken)).toEqual({ kind: "accepted", hotkey: "x" });
    expect(judge_hotkey_entry("X", nothing_taken)).toEqual({ kind: "accepted", hotkey: "x" });
  });

  it("rejects a taken hotkey in either case", () => {
    const taken: ReadonlySet<string> = new Set(["c"]);
    expect(judge_hotkey_entry("c", taken)).toEqual({ kind: "rejected" });
    expect(judge_hotkey_entry("C", taken)).toEqual({ kind: "rejected" });
  });

  it("rejects a character that is neither a letter nor a digit", () => {
    expect(judge_hotkey_entry(" ", nothing_taken)).toEqual({ kind: "rejected" });
    expect(judge_hotkey_entry("/", nothing_taken)).toEqual({ kind: "rejected" });
  });
});

describe("thinking_visual_hotkeys — caption_with_hotkey", () => {
  it("marks the first matching character, compared without regard to case, in the caption's own case", () => {
    expect(caption_with_hotkey("Blank screen", "b")).toEqual({
      kind: "marked",
      before: "",
      marked: "B",
      after: "lank screen",
    });
    expect(caption_with_hotkey("Natural (WebGL)", "w")).toEqual({
      kind: "marked",
      before: "Natural (",
      marked: "W",
      after: "ebGL)",
    });
    expect(caption_with_hotkey("Cool", "o")).toEqual({ kind: "marked", before: "C", marked: "o", after: "ol" });
  });

  it("appends the hotkey in upper case when the caption lacks it", () => {
    expect(caption_with_hotkey("Cool", "x")).toEqual({ kind: "appended", caption: "Cool", suffix: " (X)" });
    expect(caption_with_hotkey("Cool", "7")).toEqual({ kind: "appended", caption: "Cool", suffix: " (7)" });
  });

  it("appends a hotkey in its own case when its upper case is longer than one character", () => {
    expect(caption_with_hotkey("Cool", "ß")).toEqual({ kind: "appended", caption: "Cool", suffix: " (ß)" });
  });
});
