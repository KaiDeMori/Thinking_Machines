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

describe("install_submit_shortcuts — Ctrl+Enter outside a text field", () => {
  function build_send_button(options: { in_hidden_container?: boolean; disabled?: boolean } = {}): {
    send_button: HTMLButtonElement;
    on_send: ReturnType<typeof vi.fn>;
  } {
    const container = document.createElement("div");
    container.hidden = options.in_hidden_container ?? false;
    const send_button = document.createElement("button");
    send_button.type = "button";
    send_button.dataset.sendShortcut = "";
    send_button.disabled = options.disabled ?? false;
    const on_send = vi.fn();
    send_button.addEventListener("click", on_send);
    container.append(send_button);
    document.body.append(container);
    return { send_button, on_send };
  }

  function build_plain_button(): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    document.body.append(button);
    return button;
  }

  function press_enter_on(
    target: EventTarget,
    modifiers: { ctrlKey?: boolean; metaKey?: boolean } = {},
  ): KeyboardEvent {
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...modifiers });
    target.dispatchEvent(event);
    return event;
  }

  beforeEach(() => {
    install_submit_shortcuts();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("presses the visible, enabled send button on Ctrl+Enter from a focused plain button", () => {
    const { on_send } = build_send_button();
    const event = press_enter_on(build_plain_button(), { ctrlKey: true });
    expect(on_send).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("presses it on Meta+Enter", () => {
    const { on_send } = build_send_button();
    press_enter_on(build_plain_button(), { metaKey: true });
    expect(on_send).toHaveBeenCalledTimes(1);
  });

  it("presses it on Ctrl+Enter with focus on the body", () => {
    const { on_send } = build_send_button();
    press_enter_on(document.body, { ctrlKey: true });
    expect(on_send).toHaveBeenCalledTimes(1);
  });

  it("leaves a send button inside a hidden container alone", () => {
    const { on_send } = build_send_button({ in_hidden_container: true });
    const event = press_enter_on(document.body, { ctrlKey: true });
    expect(on_send).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it("leaves a disabled send button alone", () => {
    const { on_send } = build_send_button({ disabled: true });
    press_enter_on(document.body, { ctrlKey: true });
    expect(on_send).not.toHaveBeenCalled();
  });

  it("presses nothing while a dialog is open", () => {
    const { on_send } = build_send_button();
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    press_enter_on(document.body, { ctrlKey: true });
    expect(on_send).not.toHaveBeenCalled();
  });

  it("presses nothing on a plain Enter", () => {
    const { on_send } = build_send_button();
    press_enter_on(build_plain_button());
    expect(on_send).not.toHaveBeenCalled();
  });

  it("leaves Ctrl+Enter in a textarea to the textarea's own submit button", () => {
    const { on_send } = build_send_button();
    const container = document.createElement("div");
    const textarea = document.createElement("textarea");
    const own_submit_button = document.createElement("button");
    own_submit_button.type = "button";
    own_submit_button.dataset.submitShortcut = "";
    const on_own_submit = vi.fn();
    own_submit_button.addEventListener("click", on_own_submit);
    container.append(textarea, own_submit_button);
    document.body.append(container);

    press_enter_on(textarea, { ctrlKey: true });

    expect(on_own_submit).toHaveBeenCalledTimes(1);
    expect(on_send).not.toHaveBeenCalled();
  });
});
