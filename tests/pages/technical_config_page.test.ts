import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const actual = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...actual, verify_api_key_connection: vi.fn() };
});
vi.mock("@src/preload/asset_preloading", () => ({ preload_then_enter: vi.fn() }));
vi.mock("@src/backup/personal_data_check", () => ({ is_any_personal_data_stored: vi.fn() }));

import { verify_api_key_connection } from "@src/anthropic/anthropic_client_seam";
import { is_any_personal_data_stored } from "@src/backup/personal_data_check";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { model_selection_section_id } from "@src/model_selection_hotkey";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { preload_then_enter } from "@src/preload/asset_preloading";
import {
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
  set_API_key_removal_flag,
  write_model_selection_revealed,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";

const verify_mock = vi.mocked(verify_api_key_connection);
const preload_mock = vi.mocked(preload_then_enter);
const personal_data_check_mock = vi.mocked(is_any_personal_data_stored);
const text = UI_strings_english;

const well_formed_key = "sk-ant-api03-" + "a".repeat(95);

function render(): { page: HTMLElement; navigate: ReturnType<typeof vi.fn> } {
  const page = document.createElement("main");
  document.body.append(page);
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

function key_of_length(length: number): string {
  return "sk-ant-" + "A".repeat(length - 7);
}

function enter_key_and_test(page: HTMLElement): void {
  type_into(page, well_formed_key);
  const test_button = test_button_of(page);
  expect(test_button.disabled).toBe(false);
  test_button.click();
}

function has_restore_heading(page: HTMLElement): boolean {
  return Array.from(page.querySelectorAll("h2")).some(
    (heading) => heading.textContent === text.technical_config.restore_backup_heading,
  );
}

function deferred<Value_type>(): { promise: Promise<Value_type>; resolve: (value: Value_type) => void } {
  let resolve!: (value: Value_type) => void;
  const promise = new Promise<Value_type>((resolve_promise) => {
    resolve = resolve_promise;
  });
  return { promise, resolve };
}

describe("technical_config_page — the restore offer follows the personal data check", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.replaceChildren();
    personal_data_check_mock.mockReset();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("when the check answers false, holds the Restore a backup heading followed by the restore control's button", async () => {
    personal_data_check_mock.mockResolvedValue(false);
    const { page } = render();

    await vi.waitFor(() => expect(has_restore_heading(page)).toBe(true));
    const heading = Array.from(page.querySelectorAll("h2")).find(
      (candidate) => candidate.textContent === text.technical_config.restore_backup_heading,
    )!;
    const restore_button = heading.nextElementSibling!.querySelector("button")!;
    expect(restore_button.textContent).toBe(text.backup_restore.restore_from_file);
  });

  it("when the check answers true, holds no Restore a backup heading", async () => {
    personal_data_check_mock.mockResolvedValue(true);
    const { page } = render();

    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    expect(has_restore_heading(page)).toBe(false);
  });

  it("when the check fails, holds no Restore a backup heading, and holds the API key textarea", async () => {
    personal_data_check_mock.mockRejectedValue(new Error("boom"));
    const { page } = render();

    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    expect(has_restore_heading(page)).toBe(false);
    expect(page.querySelector("#anthropic_api_key_input")).not.toBeNull();
  });

  it("when the check answers false, the API key input is focused once the page is shown", async () => {
    personal_data_check_mock.mockResolvedValue(false);
    const { page } = render();

    await vi.waitFor(() => expect(document.activeElement).toBe(key_input_of(page)));
  });

  it("when the check fails, the API key input is focused once the page is shown", async () => {
    personal_data_check_mock.mockRejectedValue(new Error("boom"));
    const { page } = render();

    await vi.waitFor(() => expect(document.activeElement).toBe(key_input_of(page)));
  });

  it("holds no element while the check is held open", () => {
    const pending = deferred<boolean>();
    personal_data_check_mock.mockReturnValue(pending.promise);
    const { page } = render();

    expect(page.childElementCount).toBe(0);
  });

  it("appends every element in order once the held-open check resolves to false", async () => {
    const pending = deferred<boolean>();
    personal_data_check_mock.mockReturnValue(pending.promise);
    const { page } = render();

    pending.resolve(false);
    await vi.waitFor(() => expect(page.childElementCount).toBeGreaterThan(0));

    const children = Array.from(page.children);
    expect(children.map((element) => element.tagName)).toEqual([
      "H1",
      "H2",
      "TEXTAREA",
      "BUTTON",
      "P",
      "H2",
      "LABEL",
      "SECTION",
      "H2",
      "DIV",
    ]);
    expect(children[0]!.textContent).toBe(text.config_hub.technical_config);
    expect(children[1]!.textContent).toBe(text.technical_config.api_key_heading);
    expect(children[2]!.id).toBe("anthropic_api_key_input");
    expect(children[3]!.textContent).toBe(text.technical_config.test);
    expect(children[5]!.textContent).toBe(text.technical_config.caching_heading);
    expect(children[6]!.tagName).toBe("LABEL");
    expect(children[8]!.textContent).toBe(text.technical_config.restore_backup_heading);
    expect(children[9]!.querySelector("button")?.textContent).toBe(text.backup_restore.restore_from_file);
  });

  it("appends nothing when the mount point is emptied while the check is held open, even once it resolves to false", async () => {
    const pending = deferred<boolean>();
    personal_data_check_mock.mockReturnValue(pending.promise);
    const { page } = render();

    page.replaceChildren();
    pending.resolve(false);
    await Promise.resolve();
    await Promise.resolve();

    expect(page.childElementCount).toBe(0);
  });

  it("with an old roster stored, when the check answers false, holds the Restore a backup heading", async () => {
    window.localStorage.setItem("otis_dio_users", JSON.stringify([{ user_id: "u1", username: "Ada" }]));
    window.localStorage.setItem("otis_dio_current_user_id", "u1");
    personal_data_check_mock.mockResolvedValue(false);
    const { page } = render();

    await vi.waitFor(() => expect(has_restore_heading(page)).toBe(true));
  });
});

describe("technical_config_page — render_technical_config_page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.replaceChildren();
    verify_mock.mockReset();
    preload_mock.mockReset();
    personal_data_check_mock.mockReset();
    verify_mock.mockResolvedValue({ status: "connection_ok" });
    personal_data_check_mock.mockResolvedValue(true);
  });

  it("on a fresh install, after the test, preloads into onboarding", async () => {
    const { page, navigate } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    enter_key_and_test(page);
    await vi.waitFor(() => expect(preload_mock).toHaveBeenCalledTimes(1));
    expect(preload_mock).toHaveBeenCalledWith(navigate, { name: "onboarding", step: "language" });
    expect(navigate).not.toHaveBeenCalled();
    expect(read_stored_api_key()).toBe(well_formed_key);
  });

  it("opened with a stored key, returns to the configuration hub without a preload", async () => {
    write_stored_api_key(well_formed_key);
    const { page, navigate } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    enter_key_and_test(page);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "config_hub" }));
    expect(preload_mock).not.toHaveBeenCalled();
  });

  it("keeps the page and leaves no key stored when the connection test fails", async () => {
    verify_mock.mockResolvedValue({ status: "invalid_api_key" });
    const { page, navigate } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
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
    document.body.replaceChildren();
    verify_mock.mockReset();
    preload_mock.mockReset();
    personal_data_check_mock.mockReset();
    personal_data_check_mock.mockResolvedValue(true);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("is a textarea sized for a whole key, with spellcheck and autocomplete off, marked as a single-line field", async () => {
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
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

  it("holds an empty value when no API key is stored", async () => {
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page).value).toBe(""));
  });

  it("holds the whole stored API key when one is stored", async () => {
    write_stored_api_key(well_formed_key);
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page).value).toBe(well_formed_key));
  });

  it("keeps its value after a Test that ends in invalid_api_key", async () => {
    verify_mock.mockResolvedValue({ status: "invalid_api_key" });
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    enter_key_and_test(page);
    await vi.waitFor(() => expect(line_of(page).textContent).toBe(text.technical_config.invalid_key));
    expect(key_input_of(page).value).toBe(well_formed_key);
  });

  it("shows an empty line with no API key stored and the API key removal flag not set", async () => {
    const { page } = render();
    await vi.waitFor(() => expect(line_of(page).textContent).toBe(""));
  });

  it("shows the removal notice when no API key is stored and the API key removal flag is set", async () => {
    set_API_key_removal_flag();
    const { page } = render();
    await vi.waitFor(() => expect(line_of(page).textContent).toBe(text.technical_config.API_key_removal_notice));
  });

  it("shows the removal notice again once the input is cleared after typing", async () => {
    set_API_key_removal_flag();
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    type_into(page, key_of_length(50));
    expect(line_of(page).textContent).not.toBe(text.technical_config.API_key_removal_notice);
    type_into(page, "");
    expect(line_of(page).textContent).toBe(text.technical_config.API_key_removal_notice);
  });

  it.each([
    ["an OpenAI API key", "sk-proj-abc", () => text.technical_config.check_message_OpenAI_API_key],
    ["a value that is no Anthropic API key", "hello", () => text.technical_config.check_message_not_Anthropic_API_key],
    ["an sk-ant- value of 50 characters", key_of_length(50), () => text.technical_config.check_message_wrong_length(108)],
  ])("for %s shows its check message and marks the input", async (_label, value, expected_message) => {
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    type_into(page, value);
    expect(line_of(page).textContent).toBe(expected_message());
    expect(key_input_of(page).classList.contains("shows-check-message")).toBe(true);
    expect(test_button_of(page).disabled).toBe(true);
  });

  it("removes a pasted line break from the value and enables Test for the key it leaves", async () => {
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    const key = key_of_length(108);
    type_into(page, key.slice(0, 54) + "\n" + key.slice(54));
    expect(key_input_of(page).value).toBe(key);
    expect(test_button_of(page).disabled).toBe(false);
  });
});

describe("technical_config_page — the hidden Model section", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.replaceChildren();
    personal_data_check_mock.mockReset();
    personal_data_check_mock.mockResolvedValue(true);
  });

  it("is present but hidden when the reveal flag is off", async () => {
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    const section = page.querySelector<HTMLElement>(`#${model_selection_section_id}`);
    expect(section).not.toBeNull();
    expect(section!.hidden).toBe(true);
  });

  it("is shown when the reveal flag is on", async () => {
    write_model_selection_revealed(true);
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    const section = page.querySelector<HTMLElement>(`#${model_selection_section_id}`);
    expect(section!.hidden).toBe(false);
  });

  it("writes the model selection through on change", async () => {
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    const model_select = page.querySelector<HTMLSelectElement>("#otis_model_select")!;
    expect(model_select.value).toBe(read_selected_otis_model());
    model_select.value = "claude-fable-5-1";
    model_select.dispatchEvent(new Event("change"));
    expect(read_selected_otis_model()).toBe("claude-fable-5-1");
  });

  it("writes the reasoning effort selection through on change", async () => {
    const { page } = render();
    await vi.waitFor(() => expect(key_input_of(page)).not.toBeNull());
    const effort_select = page.querySelector<HTMLSelectElement>("#reasoning_effort_select")!;
    expect(effort_select.value).toBe(read_selected_reasoning_effort());
    effort_select.value = "xhigh";
    effort_select.dispatchEvent(new Event("change"));
    expect(read_selected_reasoning_effort()).toBe("xhigh");
  });
});
