import { describe, it, expect, vi, afterEach } from "vitest";

// jsdom has no canvas encoder, so the emblem capture resolves a stand-in Blob.
vi.mock("@src/thinking_visuals/thumbnail/thumbnail", async (import_original) => {
  const actual = await import_original<typeof import("@src/thinking_visuals/thumbnail/thumbnail")>();
  return { ...actual, canvas_to_blob: vi.fn(async () => new Blob(["emblem"], { type: "image/webp" })) };
});

import {
  open_custom_style_dialog,
  type Custom_style_dialog_options,
  type Custom_style_dialog_result,
} from "@src/thinking_visuals/custom_style_dialog";

interface Open_dialog {
  result: Promise<Custom_style_dialog_result>;
  card: HTMLElement;
  name_input: HTMLInputElement;
  hotkey_row: HTMLLabelElement;
  hotkey_input: HTMLInputElement;
  hotkey_message: HTMLParagraphElement;
  save_button: HTMLButtonElement;
  cancel_button: HTMLButtonElement;
}

function open_dialog(options: Partial<Custom_style_dialog_options> = {}): Open_dialog {
  const host = document.createElement("div");
  document.body.append(host);
  const result = open_custom_style_dialog({
    host,
    world_id: "clouds_in_the_sky",
    settings: {},
    mode: "create",
    hotkey_owners: new Map([["c", "Cartoon"]]),
    ...options,
  });
  return {
    result,
    card: host.querySelector<HTMLElement>(".custom-style-dialog__card")!,
    name_input: host.querySelector<HTMLInputElement>(".custom-style-dialog__name")!,
    hotkey_row: host.querySelector<HTMLLabelElement>(".custom-style-dialog__hotkey-row")!,
    hotkey_input: host.querySelector<HTMLInputElement>(".custom-style-dialog__hotkey")!,
    hotkey_message: host.querySelector<HTMLParagraphElement>(".custom-style-dialog__hotkey-message")!,
    save_button: host.querySelector<HTMLButtonElement>(".custom-style-dialog__save")!,
    cancel_button: host.querySelector<HTMLButtonElement>(".custom-style-dialog__cancel")!,
  };
}

function type_into(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_in(input: HTMLInputElement, key: string, modifiers: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers });
  input.dispatchEvent(event);
  return event;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("custom_style_dialog — the hotkey row", () => {
  it("holds a label with the text Hotkey around a one-character input, then the message line, between the name input and the actions", () => {
    const dialog = open_dialog();
    expect(dialog.hotkey_row.tagName).toBe("LABEL");
    expect(dialog.hotkey_row.textContent).toBe("Hotkey");
    expect(dialog.hotkey_row.contains(dialog.hotkey_input)).toBe(true);
    expect(dialog.hotkey_input.maxLength).toBe(1);
    const children = Array.from(dialog.card.children);
    const actions = dialog.card.querySelector(".custom-style-dialog__actions")!;
    expect(children.indexOf(dialog.hotkey_row)).toBe(children.indexOf(dialog.name_input) + 1);
    expect(children.indexOf(dialog.hotkey_message)).toBe(children.indexOf(dialog.hotkey_row) + 1);
    expect(children.indexOf(actions)).toBe(children.indexOf(dialog.hotkey_message) + 1);
    dialog.cancel_button.click();
  });

  it("opens with the initial hotkey", () => {
    const dialog = open_dialog({ mode: "edit", initial_display_name: "Cool", initial_hotkey: "q" });
    expect(dialog.hotkey_input.value).toBe("q");
    dialog.cancel_button.click();
  });

  it("marks a taken hotkey, names the button that carries it, and disables Save", () => {
    const dialog = open_dialog();
    type_into(dialog.name_input, "Cool");
    type_into(dialog.hotkey_input, "c");
    expect(dialog.hotkey_input.dataset.rejected).toBe("true");
    expect(dialog.hotkey_message.textContent).toBe("Already used by Cartoon.");
    expect(dialog.hotkey_message.title).toBe("Already used by Cartoon.");
    expect(dialog.save_button.disabled).toBe(true);
    dialog.cancel_button.click();
  });

  it("accepts a free letter with an empty message line and enables Save", () => {
    const dialog = open_dialog();
    type_into(dialog.name_input, "Cool");
    type_into(dialog.hotkey_input, "x");
    expect(dialog.hotkey_input.dataset.rejected).toBe("false");
    expect(dialog.hotkey_message.textContent).toBe("");
    expect(dialog.save_button.disabled).toBe(false);
    dialog.cancel_button.click();
  });

  it("marks a character that is neither a letter nor a digit, says so, and disables Save", () => {
    const dialog = open_dialog();
    type_into(dialog.name_input, "Cool");
    type_into(dialog.hotkey_input, "/");
    expect(dialog.hotkey_input.dataset.rejected).toBe("true");
    expect(dialog.hotkey_message.textContent).toBe("Letters and digits only.");
    expect(dialog.save_button.disabled).toBe(true);
    dialog.cancel_button.click();
  });

  it("empties the message line once a rejected hotkey is cleared", () => {
    const dialog = open_dialog();
    type_into(dialog.name_input, "Cool");
    type_into(dialog.hotkey_input, "c");
    type_into(dialog.hotkey_input, "");
    expect(dialog.hotkey_input.dataset.rejected).toBe("false");
    expect(dialog.hotkey_message.textContent).toBe("");
    expect(dialog.hotkey_message.title).toBe("");
    expect(dialog.save_button.disabled).toBe(false);
    dialog.cancel_button.click();
  });

  it("accepts an empty hotkey input", () => {
    const dialog = open_dialog();
    type_into(dialog.name_input, "Cool");
    expect(dialog.hotkey_input.dataset.rejected).toBe("false");
    expect(dialog.hotkey_message.textContent).toBe("");
    expect(dialog.save_button.disabled).toBe(false);
    dialog.cancel_button.click();
  });

  it("replaces the held hotkey with a pressed free letter", () => {
    const dialog = open_dialog({ mode: "edit", initial_display_name: "Cool", initial_hotkey: "q" });
    const event = press_in(dialog.hotkey_input, "x");
    expect(event.defaultPrevented).toBe(true);
    expect(dialog.hotkey_input.value).toBe("x");
    expect(dialog.hotkey_input.dataset.rejected).toBe("false");
    expect(dialog.hotkey_message.textContent).toBe("");
    expect(dialog.save_button.disabled).toBe(false);
    dialog.cancel_button.click();
  });

  it("replaces the held hotkey with a pressed taken letter and names its button", () => {
    const dialog = open_dialog({ mode: "edit", initial_display_name: "Cool", initial_hotkey: "q" });
    press_in(dialog.hotkey_input, "c");
    expect(dialog.hotkey_input.value).toBe("c");
    expect(dialog.hotkey_message.textContent).toBe("Already used by Cartoon.");
    expect(dialog.save_button.disabled).toBe(true);
    dialog.cancel_button.click();
  });

  it("replaces the held hotkey with a pressed character that is neither a letter nor a digit and says so", () => {
    const dialog = open_dialog({ mode: "edit", initial_display_name: "Cool", initial_hotkey: "q" });
    press_in(dialog.hotkey_input, "/");
    expect(dialog.hotkey_input.value).toBe("/");
    expect(dialog.hotkey_message.textContent).toBe("Letters and digits only.");
    dialog.cancel_button.click();
  });

  it("empties the field on Backspace and on Delete", () => {
    const dialog = open_dialog({ mode: "edit", initial_display_name: "Cool", initial_hotkey: "q" });
    expect(press_in(dialog.hotkey_input, "Backspace").defaultPrevented).toBe(true);
    expect(dialog.hotkey_input.value).toBe("");
    dialog.hotkey_input.value = "q";
    press_in(dialog.hotkey_input, "Delete");
    expect(dialog.hotkey_input.value).toBe("");
    dialog.cancel_button.click();
  });

  it("leaves Tab and a press with Ctrl to the browser", () => {
    const dialog = open_dialog({ mode: "edit", initial_display_name: "Cool", initial_hotkey: "q" });
    expect(press_in(dialog.hotkey_input, "Tab").defaultPrevented).toBe(false);
    expect(press_in(dialog.hotkey_input, "v", { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(dialog.hotkey_input.value).toBe("q");
    dialog.cancel_button.click();
  });

  it("saves the typed hotkey in lower case", async () => {
    const dialog = open_dialog();
    type_into(dialog.name_input, "Cool");
    type_into(dialog.hotkey_input, "X");
    dialog.save_button.click();
    const result = await dialog.result;
    expect(result.action === "save" && result.hotkey).toBe("x");
  });

  it("saves an undefined hotkey when the input is empty", async () => {
    const dialog = open_dialog();
    type_into(dialog.name_input, "Cool");
    dialog.save_button.click();
    const result = await dialog.result;
    expect(result.action).toBe("save");
    expect(result.action === "save" ? result.hotkey : "not a save").toBeUndefined();
  });
});
