import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { classify_request_failure } from "@src/anthropic/model_response_outcome";
import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import type { Complete_meeting_turn } from "@src/storage/meeting_store";
import { clear_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";
import { create_user } from "@src/storage/user_store";
import { fixed_action_slot } from "@src/ui/fixed_actions";
import { begin_unload_guard, end_unload_guard } from "@src/ui/unload_guard";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => ({
  ...(await import_original<typeof import("@src/anthropic/anthropic_client_seam")>()),
  run_otis_tool_turn: vi.fn(),
}));

vi.mock("@src/storage/meeting_turn_commit", async (import_original) => {
  const actual = await import_original<typeof import("@src/storage/meeting_turn_commit")>();
  return { ...actual, commit_meeting_turn: vi.fn(actual.commit_meeting_turn) };
});

vi.mock("@src/storage/unwrapped_meeting_discard", async (import_original) => {
  const actual = await import_original<typeof import("@src/storage/unwrapped_meeting_discard")>();
  return { ...actual, discard_unwrapped_meeting: vi.fn(actual.discard_unwrapped_meeting) };
});

const { run_otis_tool_turn } = await import("@src/anthropic/anthropic_client_seam");
const { commit_meeting_turn } = await import("@src/storage/meeting_turn_commit");
const { discard_unwrapped_meeting } = await import("@src/storage/unwrapped_meeting_discard");
const { render_meet_otis_step } = await import("@src/pages/onboarding/meet_otis_step");

const run_otis_tool_turn_mock = vi.mocked(run_otis_tool_turn);
const commit_meeting_turn_mock = vi.mocked(commit_meeting_turn);
const discard_unwrapped_meeting_mock = vi.mocked(discard_unwrapped_meeting);

const text = UI_strings_english;

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

// The unload guard's listener is the only observable part of the guard: a cancelled beforeunload event is what makes a browser show its leave-site dialog.
function beforeunload_cancelled(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

function reply_ready_outcome(reply_text: string, message_id = "msg-1"): Otis_reply_outcome {
  return {
    status: "reply_ready",
    reply_text,
    entries: [],
    messages: [{ role: "assistant", content: reply_text }],
    message_id,
  };
}

function refused_outcome(): Otis_reply_outcome {
  return { status: "refused", entries: [], messages: [], message_id: "msg-refused" };
}

function tool_use(name: string, input: Record<string, unknown>, id = "t1"): Tool_use_block {
  return { type: "tool_use", id, name, input } as Tool_use_block;
}

function api_error(status: number, message = "denied"): APIError {
  return new Anthropic.APIError(status, undefined, message, undefined, null);
}

async function render(navigate = vi.fn()): Promise<HTMLElement> {
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  render_meet_otis_step(mount_point, navigate);
  await vi.waitFor(() => expect(mount_point.querySelector("textarea")).not.toBeNull());
  return mount_point;
}

function prompt_input_of(mount_point: HTMLElement): HTMLTextAreaElement {
  return mount_point.querySelector("textarea")!;
}

function send_button_of(mount_point: HTMLElement): HTMLButtonElement {
  return mount_point.querySelectorAll("button")[0];
}

// Only valid before the first Send: it removes the rather-not-say button from the page.
function rather_not_say_button_of(mount_point: HTMLElement): HTMLButtonElement {
  return mount_point.querySelectorAll("button")[1];
}

function status_line_of(mount_point: HTMLElement): HTMLElement {
  return mount_point.querySelector<HTMLElement>(":scope > p")!;
}

function continue_button(): HTMLButtonElement {
  return fixed_action_slot("bottom_right").querySelector("button")!;
}

// Writing .value directly fires no input event, so the disabled state does not follow it; this dispatches the same input event a real keystroke would.
function type_into(mount_point: HTMLElement, value: string): void {
  const textarea = prompt_input_of(mount_point);
  textarea.value = value;
  textarea.dispatchEvent(new Event("input"));
}

// The status line moves off the waiting line on every outcome, so it is the settle point for every turn.
async function wait_for_turn_to_settle(mount_point: HTMLElement): Promise<void> {
  await vi.waitFor(() =>
    expect(status_line_of(mount_point).textContent).not.toBe(text.onboarding.meet_otis.waiting_for_otis_line),
  );
}

async function send_typed_turn(mount_point: HTMLElement, message: string): Promise<void> {
  type_into(mount_point, message);
  send_button_of(mount_point).click();
  await wait_for_turn_to_settle(mount_point);
}

// The unload guard's counter is module state shared by every test in this file, so a test that leaves its meeting unwrapped wraps it before it ends.
async function wrap_meeting(mount_point: HTMLElement): Promise<void> {
  run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, _request, dispatch) => {
    await dispatch(tool_use("end_meeting", {}, "t-wrap"));
    return reply_ready_outcome("Take care.", "msg-wrap");
  });
  await send_typed_turn(mount_point, "Goodbye");
  expect(continue_button().hidden).toBe(false);
}

describe("meet_otis_step — the unload guard covers the meeting", () => {
  let user_id: string;
  let alert_spy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    expect(beforeunload_cancelled()).toBe(false);
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
    user_id = create_user("Robin").user_id;
    write_stored_api_key("test-key");
    alert_spy = vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    alert_spy.mockRestore();
  });

  it("cancels beforeunload after the page renders with no stored meeting", async () => {
    const mount_point = await render();

    expect(beforeunload_cancelled()).toBe(true);

    await wrap_meeting(mount_point);
  });

  it("cancels beforeunload after a typed turn that ends in reply_ready without end_meeting", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Nice to meet you."));

    await send_typed_turn(mount_point, "Hello Otis");

    expect(continue_button().hidden).toBe(true);
    expect(beforeunload_cancelled()).toBe(true);

    await wrap_meeting(mount_point);
  });

  it("cancels beforeunload after a typed turn whose outcome is refused", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    await send_typed_turn(mount_point, "Hello Otis");

    expect(beforeunload_cancelled()).toBe(true);

    await wrap_meeting(mount_point);
  });

  it("does not cancel beforeunload after a typed turn in which the model calls end_meeting and which ends in reply_ready", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, _request, dispatch) => {
      await dispatch(tool_use("end_meeting", {}));
      return reply_ready_outcome("Take care.");
    });

    await send_typed_turn(mount_point, "Nice to meet you");

    expect(continue_button().hidden).toBe(false);
    expect(beforeunload_cancelled()).toBe(false);
  });

  it("does not cancel beforeunload after a rather-not-say turn that ends in reply_ready", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Understood."));

    rather_not_say_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(continue_button().hidden).toBe(false);
    expect(beforeunload_cancelled()).toBe(false);
  });

  it("ends only its own guard span: with a guard begun before the render, beforeunload stays cancelled after the meeting wraps, and is not cancelled once that guard ends", async () => {
    begin_unload_guard();
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Understood."));

    rather_not_say_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(continue_button().hidden).toBe(false);
    expect(beforeunload_cancelled()).toBe(true);

    end_unload_guard();
    expect(beforeunload_cancelled()).toBe(false);
  });

  it("does not cancel beforeunload after a load with a stored wrapped meeting", async () => {
    const seeded_turn: Complete_meeting_turn = {
      turn_id: "seed-turn",
      user_message: "Hello Otis",
      wraps: false,
      created_at: new Date().toISOString(),
      messages: [
        { role: "user", content: "Hello Otis" },
        { role: "assistant", content: "Take care." },
      ],
      message_id: "seed-msg",
    };
    await commit_meeting_turn({
      user_id,
      meeting_kind: "meet_otis",
      turn: seeded_turn,
      closes_meeting: true,
      staged_steps: [],
    });

    await render();

    expect(continue_button().hidden).toBe(false);
    expect(beforeunload_cancelled()).toBe(false);
  });

  it("does not cancel beforeunload at the moment it navigates to technical_config after a turn whose request receives HTTP 401 for the stored key", async () => {
    let cancelled_at_navigation: boolean | null = null;
    const navigate = vi.fn(() => {
      cancelled_at_navigation = beforeunload_cancelled();
    });
    const mount_point = await render(navigate);
    run_otis_tool_turn_mock.mockImplementationOnce(async (api_key) => {
      const error = api_error(401);
      remove_confirmed_invalid_API_key(api_key, error);
      return { ...classify_request_failure(error), entries: [], messages: [], message_id: null };
    });

    await send_typed_turn(mount_point, "Hello Otis");

    expect(navigate).toHaveBeenCalledWith({ name: "technical_config" });
    expect(cancelled_at_navigation).toBe(false);
  });

  it("does not cancel beforeunload at the moment it navigates to technical_config after a Send with no stored API key", async () => {
    clear_stored_api_key();
    let cancelled_at_navigation: boolean | null = null;
    const navigate = vi.fn(() => {
      cancelled_at_navigation = beforeunload_cancelled();
    });
    const mount_point = await render(navigate);

    await send_typed_turn(mount_point, "Hello Otis");

    expect(navigate).toHaveBeenCalledWith({ name: "technical_config" });
    expect(cancelled_at_navigation).toBe(false);
  });

  it("does not cancel beforeunload after a turn during which the page is detached from the document", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Nice to meet you."));
    commit_meeting_turn_mock.mockImplementationOnce(async () => {
      mount_point.remove();
      throw new Error("stored data could not be read");
    });

    await send_typed_turn(mount_point, "Hello Otis");

    expect(mount_point.isConnected).toBe(false);
    expect(beforeunload_cancelled()).toBe(false);
  });

  it("does not cancel beforeunload after a load whose discard_unwrapped_meeting rejects", async () => {
    discard_unwrapped_meeting_mock.mockRejectedValueOnce(new Error("load failed"));

    const mount_point = await render();

    expect(status_line_of(mount_point).textContent).toContain("load failed");
    expect(beforeunload_cancelled()).toBe(false);
  });
});

describe("meet_otis_step — the unload guard with no current user", () => {
  beforeEach(async () => {
    expect(beforeunload_cancelled()).toBe(false);
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("does not cancel beforeunload after the page renders its heading", async () => {
    const mount_point = document.createElement("div");
    document.body.append(mount_point);

    render_meet_otis_step(mount_point, vi.fn());
    await vi.waitFor(() => expect(mount_point.querySelector("h1")).not.toBeNull());

    expect(mount_point.querySelector("textarea")).toBeNull();
    expect(beforeunload_cancelled()).toBe(false);
  });
});
