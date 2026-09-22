import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@src/storage/conversation_store", async (import_original) => {
  const actual = await import_original<typeof import("@src/storage/conversation_store")>();
  return { ...actual, append_turn_to_conversation: vi.fn() };
});
vi.mock("@src/storage/session_state_store", async (import_original) => {
  const actual = await import_original<typeof import("@src/storage/session_state_store")>();
  return { ...actual, clear_turn_draft: vi.fn(), save_turn_draft: vi.fn(), read_turn_draft: vi.fn(() => null) };
});
vi.mock("@src/storage/technical_config_storage", async (import_original) => {
  const actual = await import_original<typeof import("@src/storage/technical_config_storage")>();
  return { ...actual, read_stored_api_key: vi.fn(() => "sk-ant-test-key") };
});

import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { create_prompt_box, type Prompt_box, type Prompt_box_config } from "@src/pages/prompt_box";
import type { Conversation_session } from "@src/pages/conversation_session";
import { available_intents } from "@src/otis/otis_prose_layers";
import { append_turn_to_conversation, Conversation_absent_error } from "@src/storage/conversation_store";
import { clear_turn_draft } from "@src/storage/session_state_store";
import { create_user, read_current_user, update_current_user } from "@src/storage/user_store";

const append_turn_to_conversation_mock = vi.mocked(append_turn_to_conversation);
const clear_turn_draft_mock = vi.mocked(clear_turn_draft);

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

const h2_conversation_id = "conversation-h2";

function build_h2_session(): Conversation_session {
  return {
    get_intent: () => available_intents[0],
    get_conversation_id: () => h2_conversation_id,
    set_intent: async () => {},
    persist_if_needed: async () => {},
  };
}

function mount_h2_prompt_box(overrides: Partial<Prompt_box_config> = {}): {
  prompt_box: Prompt_box;
  on_turn_sent: ReturnType<typeof vi.fn>;
} {
  const on_turn_sent = vi.fn();
  const prompt_box = create_prompt_box({
    get_session: () => build_h2_session(),
    on_turn_sent,
    execute_request_on_send: false,
    ...overrides,
  });
  document.body.append(prompt_box.container);
  return { prompt_box, on_turn_sent };
}

function send_from(prompt_box: Prompt_box, user_prompt: string): void {
  textarea_of(prompt_box).value = user_prompt;
  prompt_box.container.querySelector("button")!.click();
}

function status_line_of(prompt_box: Prompt_box): HTMLElement {
  return prompt_box.container.querySelector("p")!;
}

function send_button_of(prompt_box: Prompt_box): HTMLButtonElement {
  return prompt_box.container.querySelector("button")!;
}

describe("prompt_box — handle_send and a conversation absent from storage (H2)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    append_turn_to_conversation_mock.mockReset();
    clear_turn_draft_mock.mockReset();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("keeps the typed text and the persisted draft, re-enables Send, skips on_turn_sent, and shows the absence notice, when append_turn_to_conversation raises Conversation_absent_error", async () => {
    append_turn_to_conversation_mock.mockRejectedValueOnce(
      new Conversation_absent_error({ conversation_id: h2_conversation_id, operation: "append_turn_to_conversation" }),
    );
    const { prompt_box, on_turn_sent } = mount_h2_prompt_box();

    send_from(prompt_box, "hello otis");
    await vi.waitFor(() => expect(send_button_of(prompt_box).disabled).toBe(false));

    expect(textarea_of(prompt_box).value).toBe("hello otis");
    expect(clear_turn_draft_mock).not.toHaveBeenCalled();
    expect(on_turn_sent).not.toHaveBeenCalled();
    expect(status_line_of(prompt_box).textContent).toBe(
      "This conversation no longer exists in storage, so the turn was not sent and your text has been kept.",
    );
  });

  it("clears the textarea, clears the draft, and calls on_turn_sent, when append_turn_to_conversation resolves — the control showing the notice path is not the normal one", async () => {
    append_turn_to_conversation_mock.mockResolvedValueOnce(undefined);
    const { prompt_box, on_turn_sent } = mount_h2_prompt_box();

    send_from(prompt_box, "hello otis");
    await vi.waitFor(() => expect(on_turn_sent).toHaveBeenCalledTimes(1));

    expect(textarea_of(prompt_box).value).toBe("");
    expect(clear_turn_draft_mock).toHaveBeenCalledTimes(1);
    expect(status_line_of(prompt_box).textContent).toBe("");
  });
});
