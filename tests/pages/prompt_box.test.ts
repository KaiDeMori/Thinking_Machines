import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@src/otis/conversation_turn", () => ({ start_conversation_turn: vi.fn() }));
vi.mock("@src/storage/technical_config_storage", async (import_original) => {
  const actual = await import_original<typeof import("@src/storage/technical_config_storage")>();
  return { ...actual, read_stored_api_key: vi.fn(() => "sk-ant-test-key") };
});

import { install_submit_shortcuts } from "@src/input_shortcuts";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { create_prompt_box, type Prompt_box } from "@src/pages/prompt_box";
import type { Conversation_session } from "@src/pages/conversation_session";
import { available_intents } from "@src/otis/otis_prose_layers";
import { start_conversation_turn } from "@src/otis/conversation_turn";
import {
  read_unsent_prompt,
  remove_unsent_prompt,
  save_unsent_prompt,
  unsent_prompts_key_prefix,
} from "@src/storage/unsent_prompt_store";
import { create_user, read_current_user, update_current_user } from "@src/storage/user_store";

const start_conversation_turn_mock = vi.mocked(start_conversation_turn);

const maximized_class = "prompt-box-maximized";

function mount_prompt_box(): Prompt_box {
  const prompt_box = create_prompt_box({ get_session: () => null, on_turn_started: vi.fn() });
  document.body.append(prompt_box.container);
  return prompt_box;
}

function textarea_of(prompt_box: Prompt_box): HTMLTextAreaElement {
  return prompt_box.container.querySelector("textarea")!;
}

function type_into(prompt_box: Prompt_box, text: string): void {
  const textarea = textarea_of(prompt_box);
  textarea.value = text;
  textarea.dispatchEvent(new Event("input"));
}

function click_send(prompt_box: Prompt_box): void {
  prompt_box.container.querySelector("button")!.click();
}

function send_button_of(prompt_box: Prompt_box): HTMLButtonElement {
  return prompt_box.container.querySelector("button")!;
}

function deferred<Value_type>(): { promise: Promise<Value_type>; resolve: (value: Value_type) => void } {
  let resolve!: (value: Value_type) => void;
  const promise = new Promise<Value_type>((resolve_promise) => {
    resolve = resolve_promise;
  });
  return { promise, resolve };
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

function build_session(conversation_id: string): Conversation_session {
  return {
    get_intent: () => available_intents[0],
    get_conversation_id: () => conversation_id,
    set_intent: async () => {},
    persist_if_needed: async () => {},
  };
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

describe("prompt_box — restoring the unsent prompt", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("restores the conversation's unsent prompt on the Conversation page", () => {
    const user = create_user("Robin");
    save_unsent_prompt(user.user_id, "conv-1", "left off here");

    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });

    expect(textarea_of(prompt_box).value).toBe("left off here");
  });

  it("the start page opens empty even when the user has an unsent prompt elsewhere", () => {
    const user = create_user("Robin");
    save_unsent_prompt(user.user_id, "conv-1", "left off here");

    const prompt_box = create_prompt_box({ get_session: () => null, on_turn_started: vi.fn() });

    expect(textarea_of(prompt_box).value).toBe("");
  });

  it("keeps two conversations' unsent prompts separate", () => {
    const user = create_user("Robin");
    save_unsent_prompt(user.user_id, "conv-1", "first conversation");
    save_unsent_prompt(user.user_id, "conv-2", "second conversation");

    const box_one = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });
    const box_two = create_prompt_box({ get_session: () => build_session("conv-2"), on_turn_started: vi.fn() });

    expect(textarea_of(box_one).value).toBe("first conversation");
    expect(textarea_of(box_two).value).toBe("second conversation");
  });
});

describe("prompt_box — the debounced save and pagehide", () => {
  beforeEach(() => {
    // Flushes and clears any pending save a previous test left in the module-level map, before the fresh state below.
    window.dispatchEvent(new Event("pagehide"));
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it("saves 1 s after the last keystroke, and a whitespace-only text after that removes the entry", () => {
    const user = create_user("Robin");
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "half a thought");
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBeNull();
    vi.advanceTimersByTime(999);
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBeNull();
    vi.advanceTimersByTime(1);
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("half a thought");

    type_into(prompt_box, "   ");
    vi.advanceTimersByTime(1000);
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBeNull();
  });

  it("restarts the timer on every keystroke, saving only once no further input follows for 1 s", () => {
    const user = create_user("Robin");
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "first");
    vi.advanceTimersByTime(900);
    type_into(prompt_box, "first, revised");
    vi.advanceTimersByTime(900);
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBeNull();
    vi.advanceTimersByTime(100);
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("first, revised");
  });

  it("pagehide runs the pending save immediately, ahead of the 1 s timer", () => {
    const user = create_user("Robin");
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "not yet due");
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBeNull();

    window.dispatchEvent(new Event("pagehide"));

    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("not yet due");
  });

  it("a pending save that fires after navigation still writes under the conversation_id it was scheduled under", () => {
    const user = create_user("Robin");
    let session = build_session("conv-1");
    const prompt_box = create_prompt_box({ get_session: () => session, on_turn_started: vi.fn() });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "typed before navigating away");
    // Navigation swaps what get_session returns, the way leaving the page for another conversation would; the timer is not cancelled by it.
    session = build_session("conv-2");

    vi.advanceTimersByTime(1000);

    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("typed before navigating away");
    expect(read_unsent_prompt(user.user_id, "conv-2")).toBeNull();
  });

  it("two prompt boxes each keep their own pending save, and pagehide runs both", () => {
    const user = create_user("Robin");
    const box_one = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });
    const box_two = create_prompt_box({ get_session: () => build_session("conv-2"), on_turn_started: vi.fn() });
    document.body.append(box_one.container, box_two.container);

    type_into(box_one, "first box's text");
    type_into(box_two, "second box's text");

    window.dispatchEvent(new Event("pagehide"));

    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("first box's text");
    expect(read_unsent_prompt(user.user_id, "conv-2")).toBe("second box's text");
  });
});

describe("prompt_box — clear_input", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("empties the textarea without writing storage", () => {
    const user = create_user("Robin");
    save_unsent_prompt(user.user_id, "conv-1", "kept in storage");
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });

    prompt_box.clear_input();

    expect(textarea_of(prompt_box).value).toBe("");
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("kept in storage");
  });
});

describe("prompt_box — focus and the send marker", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("focuses the textarea without scrolling on focus_input_without_scrolling", () => {
    const prompt_box = mount_prompt_box();
    const focus_spy = vi.spyOn(textarea_of(prompt_box), "focus");

    prompt_box.focus_input_without_scrolling();

    expect(focus_spy).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(textarea_of(prompt_box));
  });

  it("marks Send as the page's send button", () => {
    const prompt_box = mount_prompt_box();
    expect(send_button_of(prompt_box).dataset.sendShortcut).toBe("");
  });
});

describe("prompt_box — send", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    start_conversation_turn_mock.mockReset();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("writes the current text synchronously, starts the turn, and calls on_turn_started", async () => {
    const user = create_user("Robin");
    const session = build_session("conv-1");
    const on_turn_started = vi.fn();
    const prompt_box = create_prompt_box({ get_session: () => session, on_turn_started });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "hello otis");
    click_send(prompt_box);
    await vi.waitFor(() => expect(on_turn_started).toHaveBeenCalledTimes(1));

    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("hello otis");
    expect(start_conversation_turn_mock).toHaveBeenCalledWith({
      api_key: "sk-ant-test-key",
      user_id: user.user_id,
      conversation_id: "conv-1",
      intent: session.get_intent(),
      user_prompt: "hello otis",
    });
  });

  it("neither clears the textarea nor removes the unsent prompt", async () => {
    const user = create_user("Robin");
    const on_turn_started = vi.fn();
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "hello otis");
    click_send(prompt_box);
    await vi.waitFor(() => expect(on_turn_started).toHaveBeenCalledTimes(1));

    expect(textarea_of(prompt_box).value).toBe("hello otis");
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("hello otis");
  });

  it("cancels the pending debounce timer, leaving no timer scheduled", async () => {
    vi.useFakeTimers();
    try {
      create_user("Robin");
      const on_turn_started = vi.fn();
      const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started });
      document.body.append(prompt_box.container);

      type_into(prompt_box, "hello otis");
      expect(vi.getTimerCount()).toBeGreaterThan(0);

      click_send(prompt_box);
      await vi.advanceTimersByTimeAsync(0);

      expect(on_turn_started).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("deletes the box's pending save, so a pagehide after the commit writes nothing back", async () => {
    const user = create_user("Robin");
    const on_turn_started = vi.fn();
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "hello otis");
    click_send(prompt_box);
    await vi.waitFor(() => expect(on_turn_started).toHaveBeenCalledTimes(1));
    expect(read_unsent_prompt(user.user_id, "conv-1")).toBe("hello otis");

    // Stands in for the turn runner removing the entry once its commit has succeeded.
    remove_unsent_prompt(user.user_id, "conv-1");
    window.dispatchEvent(new Event("pagehide"));

    expect(read_unsent_prompt(user.user_id, "conv-1")).toBeNull();
  });

  it("shows a notice and starts no turn when there is no api key", async () => {
    const { read_stored_api_key } = await import("@src/storage/technical_config_storage");
    vi.mocked(read_stored_api_key).mockReturnValueOnce(null);
    create_user("Robin");
    const on_turn_started = vi.fn();
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started });
    document.body.append(prompt_box.container);

    // Send is disabled while the box holds nothing, and a click on a disabled button dispatches no click event, so the api-key check is reached by typing first.
    type_into(prompt_box, "hello otis");
    click_send(prompt_box);

    expect(prompt_box.container.querySelector("p")?.textContent).toBe(UI_strings_english.prompt_box.no_api_key);
    expect(start_conversation_turn_mock).not.toHaveBeenCalled();
    expect(on_turn_started).not.toHaveBeenCalled();
  });

  it('a Send with the textarea holding "  hello  " calls start_conversation_turn with user_prompt "hello"', async () => {
    const user = create_user("Robin");
    const on_turn_started = vi.fn();
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "  hello  ");
    click_send(prompt_box);
    await vi.waitFor(() => expect(on_turn_started).toHaveBeenCalledTimes(1));

    expect(start_conversation_turn_mock).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: user.user_id, user_prompt: "hello" }),
    );
  });

  it("while session.persist_if_needed() in a Send is unresolved, Send is disabled; after the Send completes, the textarea still holds the sent text and Send is enabled", async () => {
    create_user("Robin");
    const pending = deferred<void>();
    const session: Conversation_session = {
      get_intent: () => available_intents[0],
      get_conversation_id: () => "conv-1",
      set_intent: async () => {},
      persist_if_needed: () => pending.promise,
    };
    const on_turn_started = vi.fn();
    const prompt_box = create_prompt_box({ get_session: () => session, on_turn_started });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "hello otis");
    click_send(prompt_box);

    expect(send_button_of(prompt_box).disabled).toBe(true);

    pending.resolve();
    await vi.waitFor(() => expect(on_turn_started).toHaveBeenCalledTimes(1));

    expect(textarea_of(prompt_box).value).toBe("hello otis");
    expect(send_button_of(prompt_box).disabled).toBe(false);
  });
});

describe("prompt_box — Send state", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("a prompt box created with get_session returning null has Send disabled", () => {
    create_user("Robin");
    const prompt_box = mount_prompt_box();
    expect(send_button_of(prompt_box).disabled).toBe(true);
  });

  it('in a prompt box whose get_session returns null, typing "hello" enables Send', () => {
    create_user("Robin");
    const prompt_box = mount_prompt_box();
    type_into(prompt_box, "hello");
    expect(send_button_of(prompt_box).disabled).toBe(false);
  });

  it('typing "hello" and then typing "   " leaves Send disabled', () => {
    create_user("Robin");
    const prompt_box = mount_prompt_box();
    type_into(prompt_box, "hello");
    type_into(prompt_box, "   ");
    expect(send_button_of(prompt_box).disabled).toBe(true);
  });

  it('a prompt box on the Conversation page whose conversation has the unsent prompt "draft" has Send enabled at construction', () => {
    const user = create_user("Robin");
    save_unsent_prompt(user.user_id, "conv-1", "draft");
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });
    expect(send_button_of(prompt_box).disabled).toBe(false);
  });

  it('a prompt box on the Conversation page whose conversation has the unsent prompt "   " has Send disabled at construction', () => {
    const user = create_user("Robin");
    // Written directly, bypassing save_unsent_prompt: it treats a whitespace-only text as an empty entry and never persists it, so this is the only way to put one in storage.
    window.localStorage.setItem(unsent_prompts_key_prefix + user.user_id, JSON.stringify({ "conv-1": "   " }));

    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });

    expect(send_button_of(prompt_box).disabled).toBe(true);
  });

  it('after typing "hello", clear_input() leaves the textarea empty and Send disabled', () => {
    create_user("Robin");
    const prompt_box = mount_prompt_box();
    type_into(prompt_box, "hello");

    prompt_box.clear_input();

    expect(textarea_of(prompt_box).value).toBe("");
    expect(send_button_of(prompt_box).disabled).toBe(true);
  });
});

describe("prompt_box — the submit shortcut", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    start_conversation_turn_mock.mockReset();
    install_submit_shortcuts();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('with the textarea holding "   ", the submit shortcut does not call start_conversation_turn', async () => {
    create_user("Robin");
    const prompt_box = create_prompt_box({ get_session: () => build_session("conv-1"), on_turn_started: vi.fn() });
    document.body.append(prompt_box.container);

    type_into(prompt_box, "   ");
    textarea_of(prompt_box).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true }),
    );

    // Checked after pending work has had a chance to run, not synchronously right after the keydown.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(start_conversation_turn_mock).not.toHaveBeenCalled();
  });
});
