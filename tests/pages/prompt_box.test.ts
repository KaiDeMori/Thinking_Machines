import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { create_prompt_box, type Prompt_box } from "@src/pages/prompt_box";
import { create_user, read_current_user, update_current_user } from "@src/storage/user_store";

const maximized_class = "prompt-box-maximized";

function mount_prompt_box(): Prompt_box {
  const prompt_box = create_prompt_box({ get_session: () => null, on_turn_sent: vi.fn() });
  document.body.append(prompt_box.container);
  return prompt_box;
}

function textarea_of(prompt_box: Prompt_box): HTMLTextAreaElement {
  return prompt_box.container.querySelector("textarea")!;
}

function size_toggle_of(prompt_box: Prompt_box): HTMLButtonElement {
  return prompt_box.container.querySelector<HTMLButtonElement>(".prompt-box-size-toggle")!;
}

function is_maximized(prompt_box: Prompt_box): boolean {
  return prompt_box.container.classList.contains(maximized_class);
}

function escape_keydown(): KeyboardEvent {
  return new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
}

describe("prompt_box — size toggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("starts normal for a user without the preference, offering Maximize as an inline icon", () => {
    const prompt_box = mount_prompt_box();
    expect(is_maximized(prompt_box)).toBe(false);
    const toggle = size_toggle_of(prompt_box);
    expect(toggle.title).toBe(UI_strings_english.prompt_box.maximize);
    expect(toggle.querySelector("svg")).not.toBeNull();
    expect(toggle.textContent?.trim()).toBe("");
  });

  it("starts maximized when the current user left it that way", () => {
    update_current_user({ prompt_box_maximized: true });
    const prompt_box = mount_prompt_box();
    expect(is_maximized(prompt_box)).toBe(true);
    expect(size_toggle_of(prompt_box).title).toBe(UI_strings_english.prompt_box.minimize);
  });

  it("maximizes on click, remembers it per user, swaps the icon, and returns focus to the textarea", () => {
    const prompt_box = mount_prompt_box();
    const toggle = size_toggle_of(prompt_box);
    const normal_icon = toggle.innerHTML;

    toggle.click();
    expect(is_maximized(prompt_box)).toBe(true);
    expect(read_current_user()?.prompt_box_maximized).toBe(true);
    expect(toggle.title).toBe(UI_strings_english.prompt_box.minimize);
    expect(toggle.innerHTML).not.toBe(normal_icon);
    expect(toggle.querySelector("svg")).not.toBeNull();
    expect(document.activeElement).toBe(textarea_of(prompt_box));

    toggle.click();
    expect(is_maximized(prompt_box)).toBe(false);
    expect(read_current_user()?.prompt_box_maximized).toBe(false);
    expect(toggle.innerHTML).toBe(normal_icon);
  });

  it("minimizes on Escape in the textarea, and lets Escape pass while normal", () => {
    const prompt_box = mount_prompt_box();
    const textarea = textarea_of(prompt_box);

    const escape_while_normal = escape_keydown();
    textarea.dispatchEvent(escape_while_normal);
    expect(escape_while_normal.defaultPrevented).toBe(false);
    expect(is_maximized(prompt_box)).toBe(false);

    size_toggle_of(prompt_box).click();
    const escape_while_maximized = escape_keydown();
    textarea.dispatchEvent(escape_while_maximized);
    expect(escape_while_maximized.defaultPrevented).toBe(true);
    expect(is_maximized(prompt_box)).toBe(false);
    expect(read_current_user()?.prompt_box_maximized).toBe(false);
  });

  it("keeps Send first in the actions row and the toggle last, with Send still the submit target", () => {
    const prompt_box = mount_prompt_box();
    const row = prompt_box.container.querySelector(".prompt-box-actions")!;
    const buttons = Array.from(row.querySelectorAll("button"));
    expect(buttons[0]?.textContent).toBe(UI_strings_english.prompt_box.send);
    expect(buttons[buttons.length - 1]).toBe(size_toggle_of(prompt_box));
    expect(prompt_box.container.querySelector("button[data-submit-shortcut]")).toBe(buttons[0]);
  });
});
