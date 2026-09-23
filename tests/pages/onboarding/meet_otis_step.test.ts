import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import type { Message_create_params, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { read_meeting } from "@src/storage/meeting_store";
import { read_notebook } from "@src/storage/notebook_store";
import { read_person_information } from "@src/storage/person_information_store";
import { clear_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";
import { create_user } from "@src/storage/user_store";
import { fixed_action_slot } from "@src/ui/fixed_actions";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => ({
  ...(await import_original<typeof import("@src/anthropic/anthropic_client_seam")>()),
  run_otis_tool_turn: vi.fn(),
}));

vi.mock("@src/storage/meeting_turn_commit", async (import_original) => {
  const actual = await import_original<typeof import("@src/storage/meeting_turn_commit")>();
  return { ...actual, commit_meeting_turn: vi.fn(actual.commit_meeting_turn) };
});

const { run_otis_tool_turn } = await import("@src/anthropic/anthropic_client_seam");
const { commit_meeting_turn } = await import("@src/storage/meeting_turn_commit");
const { render_meet_otis_step } = await import("@src/pages/onboarding/meet_otis_step");

const run_otis_tool_turn_mock = vi.mocked(run_otis_tool_turn);
const commit_meeting_turn_mock = vi.mocked(commit_meeting_turn);

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

function deferred<Value_type>(): { promise: Promise<Value_type>; resolve: (value: Value_type) => void } {
  let resolve!: (value: Value_type) => void;
  const promise = new Promise<Value_type>((resolve_promise) => {
    resolve = resolve_promise;
  });
  return { promise, resolve };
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

async function render(): Promise<HTMLElement> {
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  render_meet_otis_step(mount_point, vi.fn());
  await vi.waitFor(() => expect(mount_point.querySelector("textarea")).not.toBeNull());
  return mount_point;
}

function prompt_input_of(mount_point: HTMLElement): HTMLTextAreaElement {
  return mount_point.querySelector("textarea")!;
}

function send_button_of(mount_point: HTMLElement): HTMLButtonElement {
  return mount_point.querySelectorAll("button")[0];
}

function rather_not_say_button_of(mount_point: HTMLElement): HTMLButtonElement {
  return mount_point.querySelectorAll("button")[1];
}

function status_line_of(mount_point: HTMLElement): HTMLElement {
  return mount_point.querySelector<HTMLElement>(":scope > p")!;
}

function composer_of(mount_point: HTMLElement): HTMLElement {
  return prompt_input_of(mount_point).parentElement as HTMLElement;
}

function continue_button(): HTMLButtonElement {
  return fixed_action_slot("bottom_right").querySelector("button")!;
}

async function wait_for_turn_to_settle(mount_point: HTMLElement): Promise<void> {
  await vi.waitFor(() => expect(send_button_of(mount_point).disabled).toBe(false));
}

const text = UI_strings_english;

describe("meet_otis_step — submit_new_turn", () => {
  let user_id: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
    user_id = create_user("Robin").user_id;
    write_stored_api_key("test-key");
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("while the model request of the first typed turn is unresolved, nothing is written at Send", async () => {
    const mount_point = await render();
    const pending = deferred<Otis_reply_outcome>();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => pending.promise);

    prompt_input_of(mount_point).value = "Hello Otis";
    send_button_of(mount_point).click();
    await vi.waitFor(() => expect(run_otis_tool_turn_mock).toHaveBeenCalledTimes(1));

    expect(await read_meeting(user_id, "meet_otis")).toBeNull();

    pending.resolve(reply_ready_outcome("Nice to meet you."));
    await wait_for_turn_to_settle(mount_point);
  });

  it("while the model request is unresolved, a person_information_write staged earlier in the same turn is not yet in storage", async () => {
    const mount_point = await render();
    const pending = deferred<Otis_reply_outcome>();
    let staged = false;
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, _request, dispatch) => {
      await dispatch(tool_use("person_information_write", { full_content: "curious and warm" }));
      staged = true;
      return pending.promise;
    });

    prompt_input_of(mount_point).value = "Hello Otis";
    send_button_of(mount_point).click();
    await vi.waitFor(() => expect(staged).toBe(true));

    expect(await read_person_information(user_id)).toBe("");

    pending.resolve(reply_ready_outcome("Nice to meet you."));
    await wait_for_turn_to_settle(mount_point);
  });

  it("a notebook_write_page followed by a notebook_read_page of the same page in a later tool call of the same turn returns the written content", async () => {
    const mount_point = await render();
    let read_back = "";
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, _request, dispatch) => {
      await dispatch(tool_use("notebook_create_page", { page_title: "Impressions" }, "t1"));
      await dispatch(
        tool_use("notebook_write_page", { page_title: "Impressions", full_page_content: "curious and warm" }, "t2"),
      );
      const read_result = await dispatch(tool_use("notebook_read_page", { page_title: "Impressions" }, "t3"));
      read_back = read_result.text;
      return reply_ready_outcome("Noted.");
    });

    prompt_input_of(mount_point).value = "Hello Otis";
    send_button_of(mount_point).click();
    await vi.waitFor(() => expect(read_back).toBe("curious and warm"));
    await wait_for_turn_to_settle(mount_point);
  });

  it("a typed turn that ends in reply_ready stores the trimmed message with wraps false and messages and message_id present, and empties the textarea", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Nice to meet you."));

    prompt_input_of(mount_point).value = "  Hello Otis  ";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    const meeting = await read_meeting(user_id, "meet_otis");
    expect(meeting?.turns).toHaveLength(1);
    expect(meeting?.turns[0].user_message).toBe("Hello Otis");
    expect(meeting?.turns[0].wraps).toBe(false);
    expect(meeting?.turns[0].messages).toBeDefined();
    expect(meeting?.turns[0].message_id).toBeDefined();
    expect(prompt_input_of(mount_point).value).toBe("");
  });

  it("a person_information_write and a notebook_write_page staged before reply_ready land together with the turn", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, _request, dispatch) => {
      await dispatch(tool_use("person_information_write", { full_content: "curious and warm" }, "t1"));
      await dispatch(tool_use("notebook_create_page", { page_title: "Impressions" }, "t2"));
      await dispatch(
        tool_use("notebook_write_page", { page_title: "Impressions", full_page_content: "first impressions" }, "t3"),
      );
      return reply_ready_outcome("Noted.");
    });

    prompt_input_of(mount_point).value = "Hello Otis";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_person_information(user_id)).toBe("curious and warm");
    expect((await read_notebook(user_id))?.pages).toEqual({ Impressions: "first impressions" });
    expect((await read_meeting(user_id, "meet_otis"))?.turns).toHaveLength(1);
  });

  it("a typed turn whose outcome is other than reply_ready stores nothing, and restores the textarea exactly as sent, including surrounding whitespace", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    prompt_input_of(mount_point).value = "  Hello Otis  ";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting(user_id, "meet_otis")).toBeNull();
    expect(await read_person_information(user_id)).toBe("");
    expect(await read_notebook(user_id)).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("  Hello Otis  ");
  });

  it("a typed turn whose model request throws stores nothing, and restores the textarea exactly as sent", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => {
      throw new Error("network down");
    });

    prompt_input_of(mount_point).value = "Hello Otis";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting(user_id, "meet_otis")).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("Hello Otis");
  });

  it("a reply_ready turn whose commit_meeting_turn call rejects stores nothing, keeps the composer shown and the Continue step hidden, and restores the textarea", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Nice to meet you."));
    commit_meeting_turn_mock.mockRejectedValueOnce(new Error("write failed"));

    prompt_input_of(mount_point).value = "Hello Otis";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting(user_id, "meet_otis")).toBeNull();
    expect(composer_of(mount_point).hidden).toBe(false);
    expect(continue_button().hidden).toBe(true);
    expect(prompt_input_of(mount_point).value).toBe("Hello Otis");
  });

  it("a typed turn with no stored API key stores nothing, shows the no_api_key status, and restores the textarea", async () => {
    clear_stored_api_key();
    const mount_point = await render();

    prompt_input_of(mount_point).value = "Hello Otis";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(status_line_of(mount_point).textContent).toBe(text.prompt_box.no_api_key);
    expect(await read_meeting(user_id, "meet_otis")).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("Hello Otis");
    expect(run_otis_tool_turn_mock).not.toHaveBeenCalled();
  });

  it("a failed typed turn followed by a second Send runs the second turn as a new turn, with empty replayed_turns and the new user message", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    prompt_input_of(mount_point).value = "first attempt";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);
    expect(prompt_input_of(mount_point).value).toBe("first attempt");

    let second_request: Message_create_params | null = null;
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, request) => {
      second_request = request;
      return reply_ready_outcome("Nice to meet you.");
    });

    prompt_input_of(mount_point).value = "second attempt";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(second_request).not.toBeNull();
    expect(JSON.stringify(second_request!.messages)).not.toContain("first attempt");
    expect(second_request!.messages.at(-1)).toEqual({ role: "user", content: "second attempt" });

    const meeting = await read_meeting(user_id, "meet_otis");
    expect(meeting?.turns).toHaveLength(1);
    expect(meeting?.turns[0].user_message).toBe("second attempt");
  });

  it("after a failed typed turn, a Send with an emptied textarea does not start a model request", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    prompt_input_of(mount_point).value = "first attempt";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    prompt_input_of(mount_point).value = "";
    send_button_of(mount_point).click();

    // A started turn disables Send synchronously, before its first await, while the model request itself only starts after awaits; so both are checked, the second after pending work has had a chance to run.
    expect(send_button_of(mount_point).disabled).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(run_otis_tool_turn_mock).toHaveBeenCalledTimes(1);
  });

  it("a second successful typed turn sends the first turn's stored messages as its replayed_turns, and the stored meeting holds both turns in order", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("First reply", "msg-1"));

    prompt_input_of(mount_point).value = "first message";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    const first_turn = (await read_meeting(user_id, "meet_otis"))!.turns[0];

    let second_request: Message_create_params | null = null;
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, request) => {
      second_request = request;
      return reply_ready_outcome("Second reply", "msg-2");
    });

    prompt_input_of(mount_point).value = "second message";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(second_request).not.toBeNull();
    expect(second_request!.messages).toEqual(expect.arrayContaining(first_turn.messages!));

    const meeting = await read_meeting(user_id, "meet_otis");
    expect(meeting?.turns.map((turn) => turn.user_message)).toEqual(["first message", "second message"]);
  });

  it("a typed turn in which the model calls end_meeting and which ends in reply_ready stores wrapped: true, hides the composer, and shows the Continue step", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, _request, dispatch) => {
      await dispatch(tool_use("end_meeting", {}));
      return reply_ready_outcome("Take care.");
    });

    prompt_input_of(mount_point).value = "Nice to meet you";
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect((await read_meeting(user_id, "meet_otis"))?.wrapped).toBe(true);
    expect(composer_of(mount_point).hidden).toBe(true);
    expect(continue_button().hidden).toBe(false);
  });

  it("a rather-not-say turn that ends in reply_ready stores one turn with wraps: true and the button's label, and stores wrapped: true", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Understood."));

    rather_not_say_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    const meeting = await read_meeting(user_id, "meet_otis");
    expect(meeting?.turns).toHaveLength(1);
    expect(meeting?.turns[0].wraps).toBe(true);
    expect(meeting?.turns[0].user_message).toBe(text.onboarding.meet_otis.rather_not_say_button);
    expect(meeting?.wrapped).toBe(true);
  });

  it("a rather-not-say turn clicked with an empty textarea whose outcome is other than reply_ready stores nothing, leaves the textarea empty, and leaves the rather-not-say button not hidden", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    rather_not_say_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting(user_id, "meet_otis")).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("");
    expect(rather_not_say_button_of(mount_point).hidden).toBe(false);
  });
});
