import { describe, it, expect, vi, beforeEach } from "vitest";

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

function enter_key_and_test(page: HTMLElement): void {
  const key_input = page.querySelector<HTMLInputElement>("#anthropic_api_key_input")!;
  key_input.value = well_formed_key;
  key_input.dispatchEvent(new Event("input"));
  const test_button = Array.from(page.querySelectorAll("button")).find(
    (button) => button.textContent === text.technical_config.test,
  )!;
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
  });

  it("is a text input with spellcheck off", () => {
    const { page } = render();
    const key_input = page.querySelector<HTMLInputElement>("#anthropic_api_key_input")!;
    expect(key_input.type).toBe("text");
    expect(key_input.spellcheck).toBe(false);
  });

  it("holds an empty value when no API key is stored", () => {
    const { page } = render();
    const key_input = page.querySelector<HTMLInputElement>("#anthropic_api_key_input")!;
    expect(key_input.value).toBe("");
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
