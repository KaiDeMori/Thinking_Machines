import { describe, it, expect } from "vitest";

import { should_submit_on_key, type Submit_decision_inputs } from "@src/input_shortcuts";

// The keyboard submit policy: single-line inputs submit on Enter or Ctrl/Cmd+Enter; a textarea
// submits only with a modifier, so a plain Enter stays a new line.
function decision(overrides: Partial<Submit_decision_inputs>): boolean {
  return should_submit_on_key({
    key: "Enter",
    is_composing: false,
    is_textarea: false,
    is_single_line_text: false,
    ctrl_or_meta: false,
    shift: false,
    ...overrides,
  });
}

describe("should_submit_on_key — single-line inputs", () => {
  it("submits on a plain Enter", () => {
    expect(decision({ is_single_line_text: true })).toBe(true);
  });

  it("submits on Ctrl/Cmd+Enter", () => {
    expect(decision({ is_single_line_text: true, ctrl_or_meta: true })).toBe(true);
  });

  it("does not submit on Shift+Enter", () => {
    expect(decision({ is_single_line_text: true, shift: true })).toBe(false);
  });
});

describe("should_submit_on_key — textareas", () => {
  it("does not submit on a plain Enter (it is a new line)", () => {
    expect(decision({ is_textarea: true })).toBe(false);
  });

  it("submits on Ctrl/Cmd+Enter", () => {
    expect(decision({ is_textarea: true, ctrl_or_meta: true })).toBe(true);
  });
});

describe("should_submit_on_key — guards", () => {
  it("ignores non-Enter keys", () => {
    expect(decision({ key: "a", is_single_line_text: true })).toBe(false);
  });

  it("ignores Enter while an IME composition is active", () => {
    expect(decision({ is_single_line_text: true, is_composing: true })).toBe(false);
    expect(decision({ is_textarea: true, ctrl_or_meta: true, is_composing: true })).toBe(false);
  });

  it("ignores fields that are neither single-line text nor textarea", () => {
    expect(decision({ ctrl_or_meta: true })).toBe(false);
  });
});
