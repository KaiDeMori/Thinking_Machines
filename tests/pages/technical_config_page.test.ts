import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const actual = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...actual, verify_api_key_connection: vi.fn() };
});
vi.mock("@src/preload/asset_preloading", () => ({ preload_then_enter: vi.fn() }));

import { verify_api_key_connection } from "@src/anthropic/anthropic_client_seam";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { model_selection_section_id } from "@src/model_selection_hotkey";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { preload_then_enter } from "@src/preload/asset_preloading";
import { set_active_conversation_pointer } from "@src/storage/session_state_store";
import {
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
  set_API_key_removal_flag,
  write_model_selection_revealed,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import { create_user } from "@src/storage/user_store";

const verify_mock = vi.mocked(verify_api_key_connection);
const preload_mock = vi.mocked(preload_then_enter);
const text = UI_strings_english;

const well_formed_key = "sk-ant-api03-" + "a".repeat(95);

function render(): { page: HTMLElement; navigate: ReturnType<typeof vi.fn> } {
  const page = document.createElement("main");
  const navigate = vi.fn();
  render_technical_config_page(page, navigate);
  return { page, navigate };
}

function key_input_of(page: HTMLElement): HTMLTextAreaElement {
  return page.querySelector<HTMLTextAreaElement>("#anthropic_api_key_input")!;
}

function test_button_of(page: HTMLElement): HTMLButtonElement {
  return Array.from(page.querySelectorAll("button")).find(
    (button) => button.textContent === text.technical_config.test,
  )!;
}

// The line under the API key input: the paragraph directly after Test.
function line_of(page: HTMLElement): HTMLElement {
  return test_button_of(page).nextElementSibling as HTMLElement;
}

// Writing .value directly fires no input event; this dispatches the one a real keystroke or paste would.
function type_into(page: HTMLElement, value: string): void {
  const key_input = key_input_of(page);
  key_input.value = value;
  key_input.dispatchEvent(new Event("input"));
}

// "sk-ant-" followed by as many "A" as make the whole value `length` characters long.
function key_of_length(length: number): string {
  return "sk-ant-" + "A".repeat(length - 7);
}

function enter_key_and_test(page: HTMLElement): void {
  type_into(page, well_formed_key);
  const test_button = test_button_of(page);
  expect(test_button.disabled).toBe(false);
  test_button.click();
}

function has_restore_section(page: HTMLElement): boolean {
  return Array.from(page.querySelectorAll("h2")).some(
    (heading) => heading.textContent === text.technical_config.restore_backup_heading,
  );
}

describe("technical_config_page — render_technical_config_page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    verify_mock.mockReset();
    preload_mock.mockReset();
    verify_mock.mockResolvedValue({ status: "connection_ok" });
  });

  it("on a fresh install offers a restore and, after the test, preloads into onboarding", async () => {
    const { page, navigate } = render();
    expect(has_restore_section(page)).toBe(true);
    enter_key_and_test(page);
    await vi.waitFor(() => expect(preload_mock).toHaveBeenCalledTimes(1));
    expect(preload_mock).toHaveBeenCalledWith(navigate, { name: "onboarding", step: "language" });
    expect(navigate).not.toHaveBeenCalled();
    expect(read_stored_api_key()).toBe(well_formed_key);
  });

  it("after a backup was restored into a fresh install, preloads into the restored state", async () => {
    create_user("Robin");
    set_active_conversation_pointer("conversation-123");
    const { page, navigate } = render();
    expect(has_restore_section(page)).toBe(false);
    enter_key_and_test(page);
    await vi.waitFor(() => expect(preload_mock).toHaveBeenCalledTimes(1));
    expect(preload_mock).toHaveBeenCalledWith(navigate, { name: "conversation" });
    expect(navigate).not.toHaveBeenCalled();
  });

  it("opened with a stored key, returns to the configuration hub without a preload", async () => {
    write_stored_api_key(well_formed_key);
    create_user("Robin");
    const { page, navigate } = render();
    expect(has_restore_section(page)).toBe(false);
    enter_key_and_test(page);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "config_hub" }));
    expect(preload_mock).not.toHaveBeenCalled();
  });

  it("keeps the page and leaves no key stored when the connection test fails", async () => {
    verify_mock.mockResolvedValue({ status: "invalid_api_key" });
    const { page, navigate } = render();
    enter_key_and_test(page);
    await vi.waitFor(() =>
      expect(Array.from(page.querySelectorAll("p")).map((paragraph) => paragraph.textContent)).toContain(
        text.technical_config.invalid_key,
      ),
    );
    expect(navigate).not.toHaveBeenCalled();
    expect(preload_mock).not.toHaveBeenCalled();
    expect(read_stored_api_key()).toBeNull();
  });
});

describe("technical_config_page — the API key input", () => {
  beforeEach(() => {
    window.localStorage.clear();
    verify_mock.mockReset();
    preload_mock.mockReset();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("is a textarea sized for a whole key, with spellcheck and autocomplete off, marked as a single-line field", () => {
    const { page } = render();
    const key_input = key_input_of(page);
    expect(key_input.tagName).toBe("TEXTAREA");
    expect(key_input.rows).toBe(3);
    expect(key_input.cols).toBe(38);
    expect(key_input.maxLength).toBe(120);
    expect(key_input.wrap).toBe("soft");
    expect(key_input.spellcheck).toBe(false);
    expect(key_input.autocomplete).toBe("off");
    expect(key_input.placeholder).toBe("sk-ant-…");
    expect(key_input.dataset.singleLine).toBeDefined();
  });

  it("holds an empty value when no API key is stored", () => {
    const { page } = render();
    expect(key_input_of(page).value).toBe("");
  });

  it("holds the whole stored API key when one is stored", () => {
    write_stored_api_key(well_formed_key);
    create_user("Robin");
    const { page } = render();
    expect(key_input_of(page).value).toBe(well_formed_key);
  });

  it("keeps its value after a Test that ends in invalid_api_key", async () => {
    verify_mock.mockResolvedValue({ status: "invalid_api_key" });
    const { page } = render();
    enter_key_and_test(page);
    await vi.waitFor(() => expect(line_of(page).textContent).toBe(text.technical_config.invalid_key));
    expect(key_input_of(page).value).toBe(well_formed_key);
  });

  it("shows an empty line for a current user with no API key stored and the API key removal flag not set", () => {
    create_user("Robin");
    const { page } = render();
    expect(line_of(page).textContent).toBe("");
  });

  it("is focused once the page is rendered into the document", () => {
    const page = document.createElement("main");
    document.body.append(page);
    render_technical_config_page(page, vi.fn());
    expect(document.activeElement).toBe(key_input_of(page));
  });

  it("shows the removal notice when no API key is stored and the API key removal flag is set", () => {
    set_API_key_removal_flag();
    const { page } = render();
    expect(line_of(page).textContent).toBe(text.technical_config.API_key_removal_notice);
  });

  it("shows an empty line when no API key is stored and the API key removal flag is not set", () => {
    const { page } = render();
    expect(line_of(page).textContent).toBe("");
  });

  it("shows the removal notice again once the input is cleared after typing", () => {
    set_API_key_removal_flag();
    const { page } = render();
    type_into(page, key_of_length(50));
    expect(line_of(page).textContent).not.toBe(text.technical_config.API_key_removal_notice);
    type_into(page, "");
    expect(line_of(page).textContent).toBe(text.technical_config.API_key_removal_notice);
  });

  it.each([
    ["an OpenAI API key", "sk-proj-abc", () => text.technical_config.check_message_OpenAI_API_key],
    ["a value that is no Anthropic API key", "hello", () => text.technical_config.check_message_not_Anthropic_API_key],
    ["an sk-ant- value of 50 characters", key_of_length(50), () => text.technical_config.check_message_wrong_length(108)],
  ])("for %s shows its check message and marks the input", (_label, value, expected_message) => {
    const { page } = render();
    type_into(page, value);
    expect(line_of(page).textContent).toBe(expected_message());
    expect(key_input_of(page).classList.contains("shows-check-message")).toBe(true);
    expect(test_button_of(page).disabled).toBe(true);
  });

  it("for a leading part of sk-ant- shows an empty line and does not mark the input", () => {
    const { page } = render();
    type_into(page, "sk-an");
    expect(line_of(page).textContent).toBe("");
    expect(key_input_of(page).classList.contains("shows-check-message")).toBe(false);
  });

  it("for an sk-ant- value of 108 characters shows an empty line, does not mark the input, and enables Test", () => {
    const { page } = render();
    type_into(page, key_of_length(108));
    expect(line_of(page).textContent).toBe("");
    expect(key_input_of(page).classList.contains("shows-check-message")).toBe(false);
    expect(test_button_of(page).disabled).toBe(false);
  });

  it("removes a pasted line break from the value and enables Test for the key it leaves", () => {
    const { page } = render();
    const key = key_of_length(108);
    type_into(page, key.slice(0, 54) + "\n" + key.slice(54));
    expect(key_input_of(page).value).toBe(key);
    expect(test_button_of(page).disabled).toBe(false);
  });

  it("keeps the outcome of a failed Test until the next change of the input, which replaces it", async () => {
    verify_mock.mockResolvedValue({ status: "invalid_api_key" });
    const { page } = render();
    enter_key_and_test(page);
    await vi.waitFor(() => expect(line_of(page).textContent).toBe(text.technical_config.invalid_key));
    type_into(page, key_of_length(50));
    expect(line_of(page).textContent).toBe(text.technical_config.check_message_wrong_length(108));
  });
});

describe("technical_config_page — the hidden Model section", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("is present but hidden when the reveal flag is off", () => {
    const { page } = render();
    const section = page.querySelector<HTMLElement>(`#${model_selection_section_id}`);
    expect(section).not.toBeNull();
    expect(section!.hidden).toBe(true);
  });

  it("is shown when the reveal flag is on", () => {
    write_model_selection_revealed(true);
    const { page } = render();
    const section = page.querySelector<HTMLElement>(`#${model_selection_section_id}`);
    expect(section!.hidden).toBe(false);
  });

  it("carries the current selection in both dropdowns", () => {
    const { page } = render();
    const model_select = page.querySelector<HTMLSelectElement>("#otis_model_select")!;
    const effort_select = page.querySelector<HTMLSelectElement>("#reasoning_effort_select")!;
    expect(model_select.value).toBe(read_selected_otis_model());
    expect(effort_select.value).toBe(read_selected_reasoning_effort());
  });

  it("writes the model selection through on change", () => {
    const { page } = render();
    const model_select = page.querySelector<HTMLSelectElement>("#otis_model_select")!;
    model_select.value = "claude-fable-5-1";
    model_select.dispatchEvent(new Event("change"));
    expect(read_selected_otis_model()).toBe("claude-fable-5-1");
  });

  it("writes the reasoning effort selection through on change", () => {
    const { page } = render();
    const effort_select = page.querySelector<HTMLSelectElement>("#reasoning_effort_select")!;
    effort_select.value = "xhigh";
    effort_select.dispatchEvent(new Event("change"));
    expect(read_selected_reasoning_effort()).toBe("xhigh");
  });
});
