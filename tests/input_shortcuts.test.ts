import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { install_submit_shortcuts, should_submit_on_key, type Submit_decision_inputs } from "@src/input_shortcuts";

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

describe("install_submit_shortcuts — a textarea marked data-single-line", () => {
  function build_field(options: { marked: boolean; button_disabled: boolean }): {
    textarea: HTMLTextAreaElement;
    on_click: ReturnType<typeof vi.fn>;
  } {
    const container = document.createElement("div");
    const textarea = document.createElement("textarea");
    if (options.marked) textarea.dataset.singleLine = "";
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.submitShortcut = "";
    button.disabled = options.button_disabled;
    const on_click = vi.fn();
    button.addEventListener("click", on_click);
    container.append(textarea, button);
    document.body.append(container);
    return { textarea, on_click };
  }

  function press_enter(
    textarea: HTMLTextAreaElement,
    modifiers: { ctrlKey?: boolean; shiftKey?: boolean } = {},
  ): KeyboardEvent {
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...modifiers });
    textarea.dispatchEvent(event);
    return event;
  }

  beforeEach(() => {
    install_submit_shortcuts();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("clicks the enabled button once on Enter and prevents the line break", () => {
    const { textarea, on_click } = build_field({ marked: true, button_disabled: false });
    const event = press_enter(textarea);
    expect(on_click).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("clicks the enabled button once on Ctrl+Enter", () => {
    const { textarea, on_click } = build_field({ marked: true, button_disabled: false });
    press_enter(textarea, { ctrlKey: true });
    expect(on_click).toHaveBeenCalledTimes(1);
  });

  it("clicks nothing on Shift+Enter and prevents the line break", () => {
    const { textarea, on_click } = build_field({ marked: true, button_disabled: false });
    const event = press_enter(textarea, { shiftKey: true });
    expect(on_click).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it("clicks nothing on Enter while the button is disabled, and prevents the line break", () => {
    const { textarea, on_click } = build_field({ marked: true, button_disabled: true });
    const event = press_enter(textarea);
    expect(on_click).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves Enter in an unmarked textarea to the textarea: no click, no prevented default", () => {
    const { textarea, on_click } = build_field({ marked: false, button_disabled: false });
    const event = press_enter(textarea);
    expect(on_click).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});
