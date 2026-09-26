import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

import { install_submit_shortcuts } from "@src/input_shortcuts";
import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { classify_request_failure } from "@src/anthropic/model_response_outcome";
import type { Message_create_params, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { type Complete_meeting_turn, read_meeting } from "@src/storage/meeting_store";
import { read_notebook, write_notebook_page } from "@src/storage/notebook_store";
import { read_person_information, write_person_information } from "@src/storage/person_information_store";
import { read_onboarding_resume_step, save_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";
import { read_onboarding_completion_flag } from "@src/storage/onboarding_completion_flag_store";
import { read_visual_representation, write_visual_representation } from "@src/storage/preference_store";
import { visual_representations } from "@src/visual_representation/visual_representation_catalog";
import {
  clear_stored_api_key,
  read_stored_api_key,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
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

// jsdom implements no image decoding at all; a real browser's decode() is what the scene image awaits before it is handed back.
if (typeof HTMLImageElement.prototype.decode !== "function") {
  HTMLImageElement.prototype.decode = async () => {};
}

const meeting_note =
  "<meeting_note>They pressed the button to let the question rest. My reply closes our meeting.</meeting_note>";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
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

// Only valid before the first Send: it removes the rather-not-say button from the page, so index 1 does not select it afterwards. A reference captured beforehand stays usable — detached, but still an element whose isConnected, disabled, and hidden can be read.
function rather_not_say_button_of(mount_point: HTMLElement): HTMLButtonElement {
  return mount_point.querySelectorAll("button")[1];
}

function status_line_of(mount_point: HTMLElement): HTMLElement {
  return mount_point.querySelector<HTMLElement>(":scope > p")!;
}

function composer_of(mount_point: HTMLElement): HTMLElement {
  return prompt_input_of(mount_point).parentElement as HTMLElement;
}

function reply_container_of(mount_point: HTMLElement): HTMLElement {
  return mount_point.querySelector<HTMLElement>(".otis-reply")!;
}

function continue_button(): HTMLButtonElement {
  return fixed_action_slot("bottom_right").querySelector("button")!;
}

async function render_capturing_navigate(): Promise<{
  mount_point: HTMLElement;
  navigate: ReturnType<typeof vi.fn>;
}> {
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  const navigate = vi.fn();
  render_meet_otis_step(mount_point, navigate);
  await vi.waitFor(() => expect(mount_point.querySelector("textarea")).not.toBeNull());
  return { mount_point, navigate };
}

function api_error(status: number, message = "denied"): APIError {
  return new Anthropic.APIError(status, undefined, message, undefined, null);
}

// Writing .value directly fires no input event, so the disabled state does not follow it; this dispatches the same input event a real keystroke would.
function type_into(mount_point: HTMLElement, value: string): void {
  const textarea = prompt_input_of(mount_point);
  textarea.value = value;
  textarea.dispatchEvent(new Event("input"));
}

// Send stays disabled once a committed turn leaves the textarea empty, so the settle point is the status line, which moves off the waiting line on every outcome.
async function wait_for_turn_to_settle(mount_point: HTMLElement): Promise<void> {
  await vi.waitFor(() =>
    expect(status_line_of(mount_point).textContent).not.toBe(text.onboarding.meet_otis.waiting_for_otis_line),
  );
}

const text = UI_strings_english;

describe("meet_otis_step — construction and Send state", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
    write_stored_api_key("test-key");
    install_submit_shortcuts();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("marks Send as the page's send button", async () => {
    const mount_point = await render();
    expect(send_button_of(mount_point).dataset.sendShortcut).toBe("");
  });

  it("on load with no stored meeting, Send is disabled, the rather-not-say button is in the document and not hidden, and the Continue forward step is hidden", async () => {
    const mount_point = await render();

    expect(send_button_of(mount_point).disabled).toBe(true);
    const rather_not_say = rather_not_say_button_of(mount_point);
    expect(rather_not_say.isConnected).toBe(true);
    expect(rather_not_say.hidden).toBe(false);
    expect(continue_button().hidden).toBe(true);
  });

  it("with no person information stored, after the step has loaded, read_person_information answers the empty string", async () => {
    await render();

    expect(await read_person_information()).toBe("");
  });

  it('typing "Kai" enables Send; typing "  \\n " afterwards disables it', async () => {
    const mount_point = await render();

    type_into(mount_point, "Kai");
    expect(send_button_of(mount_point).disabled).toBe(false);

    type_into(mount_point, "  \n ");
    expect(send_button_of(mount_point).disabled).toBe(true);
  });

  it('with the textarea holding "   ", the submit shortcut starts no model request, and the rather-not-say button stays in the document', async () => {
    const mount_point = await render();

    type_into(mount_point, "   ");
    prompt_input_of(mount_point).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true }),
    );

    // Checked after pending work has had a chance to run, not synchronously right after the keydown.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(run_otis_tool_turn_mock).not.toHaveBeenCalled();
    expect(rather_not_say_button_of(mount_point).isConnected).toBe(true);
  });

  it('directly after a Send with the textarea holding "Kai", before the model request resolves, the rather-not-say button is not in the document, and Send is disabled', async () => {
    const mount_point = await render();
    const pending = deferred<Otis_reply_outcome>();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => pending.promise);
    const rather_not_say = rather_not_say_button_of(mount_point);

    type_into(mount_point, "Kai");
    send_button_of(mount_point).click();

    expect(rather_not_say.isConnected).toBe(false);
    expect(send_button_of(mount_point).disabled).toBe(true);

    pending.resolve(reply_ready_outcome("Nice to meet you."));
    await wait_for_turn_to_settle(mount_point);
  });

  it("directly after a click on the rather-not-say button, before the model request resolves, the rather-not-say button is in the document and disabled, and Send is disabled", async () => {
    const mount_point = await render();
    const pending = deferred<Otis_reply_outcome>();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => pending.promise);

    rather_not_say_button_of(mount_point).click();

    const rather_not_say = rather_not_say_button_of(mount_point);
    expect(rather_not_say.isConnected).toBe(true);
    expect(rather_not_say.disabled).toBe(true);
    expect(send_button_of(mount_point).disabled).toBe(true);

    pending.resolve(reply_ready_outcome("Understood."));
    await wait_for_turn_to_settle(mount_point);
  });
});

describe("meet_otis_step — submit_new_turn", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
    write_stored_api_key("test-key");
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("with otis_dio_language holding 'deutsch', a Send makes the request's system prompt carry the German language hint", async () => {
    window.localStorage.setItem("otis_dio_language", "deutsch");
    const mount_point = await render();
    let captured_request: Message_create_params | null = null;
    // Reset rather than mockImplementationOnce alone: clearAllMocks (the file's afterEach) leaves a queued once-implementation in place, so a stray call queued by an earlier test could otherwise run ahead of this one's.
    run_otis_tool_turn_mock.mockReset();
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, request) => {
      captured_request = request;
      return reply_ready_outcome("Nice to meet you.");
    });

    type_into(mount_point, "hello");
    send_button_of(mount_point).click();
    // The waiting line itself renders in German once otis_dio_language is set, so the settle point here is the mocked call landing, not wait_for_turn_to_settle's English-worded comparison.
    await vi.waitFor(() => expect(run_otis_tool_turn_mock).toHaveBeenCalledTimes(1));

    const system_block = captured_request!.system as Array<{ text: string }>;
    expect(system_block[0].text).toContain("German");
  });

  it("after a Send of the typed text 'hello' has settled, read_meeting answers a meeting with one turn whose user_message is 'hello'", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockReset();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Nice to meet you."));

    type_into(mount_point, "hello");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    const meeting = await read_meeting("meet_otis");
    expect(meeting?.turns).toHaveLength(1);
    expect(meeting?.turns[0].user_message).toBe("hello");
  });

  it("while the model request of the first typed turn is unresolved, nothing is written at Send", async () => {
    const mount_point = await render();
    const pending = deferred<Otis_reply_outcome>();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => pending.promise);

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await vi.waitFor(() => expect(run_otis_tool_turn_mock).toHaveBeenCalledTimes(1));

    expect(await read_meeting("meet_otis")).toBeNull();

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

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await vi.waitFor(() => expect(staged).toBe(true));

    expect(await read_person_information()).toBe("");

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

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await vi.waitFor(() => expect(read_back).toBe("curious and warm"));
    await wait_for_turn_to_settle(mount_point);
  });

  it("a typed turn that ends in reply_ready without end_meeting stores the trimmed message with wraps false and messages and message_id present, carries the trimmed text as the new user message, empties the textarea, disables Send, and removes the rather-not-say button", async () => {
    const mount_point = await render();
    let captured_request: Message_create_params | null = null;
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, request) => {
      captured_request = request;
      return reply_ready_outcome("Nice to meet you.");
    });
    const rather_not_say = rather_not_say_button_of(mount_point);

    type_into(mount_point, "  Hello Otis  ");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    const meeting = await read_meeting("meet_otis");
    expect(meeting?.turns).toHaveLength(1);
    expect(meeting?.turns[0].user_message).toBe("Hello Otis");
    expect(meeting?.turns[0].wraps).toBe(false);
    expect(meeting?.turns[0].messages).toBeDefined();
    expect(meeting?.turns[0].message_id).toBeDefined();
    expect(prompt_input_of(mount_point).value).toBe("");
    expect(send_button_of(mount_point).disabled).toBe(true);
    expect(rather_not_say.isConnected).toBe(false);
    expect(captured_request).not.toBeNull();
    expect(captured_request!.messages.at(-1)).toEqual({ role: "user", content: "Hello Otis" });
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

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_person_information()).toBe("curious and warm");
    expect((await read_notebook())?.pages).toEqual({ Impressions: "first impressions" });
    expect((await read_meeting("meet_otis"))?.turns).toHaveLength(1);
  });

  it("a first typed turn whose outcome is refused stores nothing, leaves the rather-not-say button out of the document, leaves the textarea holding exactly the value it held at Send, and leaves Send enabled", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());
    const rather_not_say = rather_not_say_button_of(mount_point);

    type_into(mount_point, "  Hello Otis  ");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting("meet_otis")).toBeNull();
    expect(await read_person_information()).toBe("");
    expect(await read_notebook()).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("  Hello Otis  ");
    expect(rather_not_say.isConnected).toBe(false);
    expect(send_button_of(mount_point).disabled).toBe(false);
  });

  it("a typed turn whose model request throws stores nothing, and restores the textarea exactly as sent", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => {
      throw new Error("network down");
    });

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting("meet_otis")).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("Hello Otis");
  });

  it("a reply_ready turn whose commit_meeting_turn call rejects stores nothing, keeps the composer shown and the Continue step hidden, and restores the textarea", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("Nice to meet you."));
    commit_meeting_turn_mock.mockRejectedValueOnce(new Error("write failed"));

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting("meet_otis")).toBeNull();
    expect(composer_of(mount_point).hidden).toBe(false);
    expect(continue_button().hidden).toBe(true);
    expect(prompt_input_of(mount_point).value).toBe("Hello Otis");
  });

  it("a typed turn with no stored API key stores nothing, shows the no_api_key status, and restores the textarea", async () => {
    clear_stored_api_key();
    const mount_point = await render();

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(status_line_of(mount_point).textContent).toBe(text.prompt_box.no_api_key);
    expect(await read_meeting("meet_otis")).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("Hello Otis");
    expect(run_otis_tool_turn_mock).not.toHaveBeenCalled();
  });

  it("a failed typed turn followed by a second Send runs the second turn as a new turn, with empty replayed_turns and the new user message", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    type_into(mount_point, "first attempt");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);
    expect(prompt_input_of(mount_point).value).toBe("first attempt");

    let second_request: Message_create_params | null = null;
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, request) => {
      second_request = request;
      return reply_ready_outcome("Nice to meet you.");
    });

    type_into(mount_point, "second attempt");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(second_request).not.toBeNull();
    expect(JSON.stringify(second_request!.messages)).not.toContain("first attempt");
    expect(second_request!.messages.at(-1)).toEqual({ role: "user", content: "second attempt" });

    const meeting = await read_meeting("meet_otis");
    expect(meeting?.turns).toHaveLength(1);
    expect(meeting?.turns[0].user_message).toBe("second attempt");
  });

  it("after a failed typed turn, typing the textarea back to empty and clicking Send starts no second model request", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    type_into(mount_point, "first attempt");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    type_into(mount_point, "");
    expect(send_button_of(mount_point).disabled).toBe(true);
    send_button_of(mount_point).click();

    // Checked after pending work has had a chance to run, not synchronously right after the click.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(run_otis_tool_turn_mock).toHaveBeenCalledTimes(1);
  });

  it("a second successful typed turn sends the first turn's stored messages as its replayed_turns, and the stored meeting holds both turns in order", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => reply_ready_outcome("First reply", "msg-1"));

    type_into(mount_point, "first message");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    const first_turn = (await read_meeting("meet_otis"))!.turns[0];

    let second_request: Message_create_params | null = null;
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, request) => {
      second_request = request;
      return reply_ready_outcome("Second reply", "msg-2");
    });

    type_into(mount_point, "second message");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(second_request).not.toBeNull();
    expect(second_request!.messages).toEqual(expect.arrayContaining(first_turn.messages!));

    const meeting = await read_meeting("meet_otis");
    expect(meeting?.turns.map((turn) => turn.user_message)).toEqual(["first message", "second message"]);
  });

  it("a typed turn in which the model calls end_meeting and which ends in reply_ready stores wrapped: true, hides the composer, and shows the Continue step", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, _request, dispatch) => {
      await dispatch(tool_use("end_meeting", {}));
      return reply_ready_outcome("Take care.");
    });

    type_into(mount_point, "Nice to meet you");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect((await read_meeting("meet_otis"))?.wrapped).toBe(true);
    expect(composer_of(mount_point).hidden).toBe(true);
    expect(continue_button().hidden).toBe(false);
  });

  it("a rather-not-say turn's request carries the two-block new user message, and a reply_ready turn without end_meeting stores wrapped: true with the button's label, hides the composer, shows the Continue step, and renders the closing assistant text without the meeting note", async () => {
    const mount_point = await render();
    let captured_request: Message_create_params | null = null;
    run_otis_tool_turn_mock.mockImplementationOnce(async (_api_key, request) => {
      captured_request = request;
      return reply_ready_outcome("Understood, thank you for sharing that.");
    });

    rather_not_say_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    const expected_new_user_message = {
      role: "user",
      content: [
        { type: "text", text: text.onboarding.meet_otis.rather_not_say_button },
        { type: "text", text: meeting_note },
      ],
    };
    expect(captured_request).not.toBeNull();
    expect(captured_request!.messages.at(-1)).toEqual(expected_new_user_message);

    const meeting = await read_meeting("meet_otis");
    expect(meeting?.turns).toHaveLength(1);
    expect(meeting?.turns[0].wraps).toBe(true);
    expect(meeting?.turns[0].user_message).toBe(text.onboarding.meet_otis.rather_not_say_button);
    expect(meeting?.wrapped).toBe(true);
    expect(meeting?.turns[0].messages).toEqual(expect.arrayContaining([expected_new_user_message]));

    expect(composer_of(mount_point).hidden).toBe(true);
    expect(continue_button().hidden).toBe(false);
    expect(reply_container_of(mount_point).textContent?.trim()).toBe("Understood, thank you for sharing that.");
    expect(reply_container_of(mount_point).innerHTML).not.toContain("meeting_note");
  });

  it("a rather-not-say turn whose outcome is refused stores nothing, and afterwards the rather-not-say button is in the document, not hidden, and not disabled", async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());

    rather_not_say_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(await read_meeting("meet_otis")).toBeNull();
    expect(prompt_input_of(mount_point).value).toBe("");
    const rather_not_say = rather_not_say_button_of(mount_point);
    expect(rather_not_say.isConnected).toBe(true);
    expect(rather_not_say.hidden).toBe(false);
    expect(rather_not_say.disabled).toBe(false);
  });

  it('a rather-not-say turn clicked while the textarea holds "Kai" and whose outcome is refused leaves the textarea holding "Kai" and Send enabled', async () => {
    const mount_point = await render();
    run_otis_tool_turn_mock.mockImplementationOnce(async () => refused_outcome());
    type_into(mount_point, "Kai");

    rather_not_say_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(prompt_input_of(mount_point).value).toBe("Kai");
    expect(send_button_of(mount_point).disabled).toBe(false);
  });
});

describe("meet_otis_step — reload with a stored meeting", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
    write_stored_api_key("test-key");
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("a load with a stored wrapped meeting whose rather-not-say turn holds the two-block new user message reads through read_meeting without error, shows the Continue forward step, and renders the closing assistant text as the reply", async () => {
    const seeded_turn: Complete_meeting_turn = {
      turn_id: "seed-turn",
      user_message: text.onboarding.meet_otis.rather_not_say_button,
      wraps: true,
      created_at: new Date().toISOString(),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: text.onboarding.meet_otis.rather_not_say_button },
            { type: "text", text: meeting_note },
          ],
        },
        { role: "assistant", content: "Take care, and thank you for sitting with me." },
      ],
      message_id: "seed-msg",
    };
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: seeded_turn,
      closes_meeting: true,
      staged_steps: [],
    });

    const mount_point = await render();

    expect(await read_meeting("meet_otis")).not.toBeNull();
    expect(continue_button().hidden).toBe(false);
    expect(reply_container_of(mount_point).textContent?.trim()).toBe("Take care, and thank you for sitting with me.");
  });

  it("a load with a stored unwrapped meeting discards it and starts at the opening: no stored meeting, empty person information, the opening question as the reply, the rather-not-say button in the document, and the Continue forward step hidden", async () => {
    const earlier_turn: Complete_meeting_turn = {
      turn_id: "earlier-turn",
      user_message: "Hello Otis",
      wraps: false,
      created_at: new Date().toISOString(),
      messages: [
        { role: "user", content: "Hello Otis" },
        { role: "assistant", content: "An earlier reply from an interrupted meeting." },
      ],
      message_id: "earlier-msg",
    };
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: earlier_turn,
      closes_meeting: false,
      staged_steps: [],
    });
    await write_person_information("curious and warm");
    await write_notebook_page("A", "1");

    const mount_point = await render();

    expect(await read_meeting("meet_otis")).toBeNull();
    expect(await read_notebook()).toBeNull();
    expect(await read_person_information()).toBe("");
    expect(reply_container_of(mount_point).textContent).toContain("And you — who are you?");
    expect(reply_container_of(mount_point).textContent).not.toContain("An earlier reply from an interrupted meeting.");
    expect(rather_not_say_button_of(mount_point).isConnected).toBe(true);
    expect(continue_button().hidden).toBe(true);
  });

  it("the Continue forward step of a wrapped meeting clears the onboarding resume step and navigates to Home", async () => {
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: {
        turn_id: "closing-turn",
        user_message: "Hello Otis",
        wraps: false,
        created_at: new Date().toISOString(),
        messages: [
          { role: "user", content: "Hello Otis" },
          { role: "assistant", content: "Take care." },
        ],
        message_id: "closing-msg",
      },
      closes_meeting: true,
      staged_steps: [],
    });
    save_onboarding_resume_step("meet_otis");

    const { navigate } = await render_capturing_navigate();
    continue_button().click();

    expect(read_onboarding_completion_flag()).toBe(true);
    expect(read_onboarding_resume_step()).toBeNull();
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "home" });
  });
});

describe("meet_otis_step — with no meeting stored", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("with an empty localStorage, shows a textarea inside a composer whose hidden is false", async () => {
    const mount_point = await render();
    expect(composer_of(mount_point).hidden).toBe(false);
    expect(prompt_input_of(mount_point)).not.toBeNull();
  });
});

describe("meet_otis_step — the scene image", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("with a stored visual representation whose scenes resolve, the scene image's alt names the meeting", async () => {
    const representation = visual_representations[0]!;
    write_visual_representation(representation.id);
    expect(read_visual_representation()).toBe(representation.id);

    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    render_meet_otis_step(mount_point, vi.fn());
    await vi.waitFor(() => expect(mount_point.querySelector("img")).not.toBeNull());

    expect(mount_point.querySelector("img")!.alt).toBe(
      "Otis sits beside you, taking in who you are as you first meet.",
    );
  });
});

describe("meet_otis_step — a confirmed-invalid API key is removed", () => {
  let alert_spy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await reset_database();
    write_stored_api_key("test-key");
    alert_spy = vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    alert_spy.mockRestore();
  });

  it("navigates to technical_config once and alerts once after a turn whose request receives HTTP 401 for the stored key", async () => {
    const { mount_point, navigate } = await render_capturing_navigate();
    run_otis_tool_turn_mock.mockImplementationOnce(async (api_key) => {
      const error = api_error(401);
      remove_confirmed_invalid_API_key(api_key, error);
      return { ...classify_request_failure(error), entries: [], messages: [], message_id: null };
    });

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "technical_config" });
    expect(alert_spy).toHaveBeenCalledTimes(1);
    expect(await read_meeting("meet_otis")).toBeNull();
  });

  it("does not navigate to technical_config, leaves the stored key unchanged, and restores the typed message after a turn whose request receives HTTP 403", async () => {
    const { mount_point, navigate } = await render_capturing_navigate();
    run_otis_tool_turn_mock.mockImplementationOnce(async (api_key) => {
      const error = api_error(403);
      remove_confirmed_invalid_API_key(api_key, error);
      return { ...classify_request_failure(error), entries: [], messages: [], message_id: null };
    });

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(navigate).not.toHaveBeenCalledWith({ name: "technical_config" });
    expect(read_stored_api_key()).toBe("test-key");
    expect(prompt_input_of(mount_point).value).toBe("Hello Otis");
  });

  it("navigates to technical_config once for a Send with no stored API key", async () => {
    clear_stored_api_key();
    const { mount_point, navigate } = await render_capturing_navigate();

    type_into(mount_point, "Hello Otis");
    send_button_of(mount_point).click();
    await wait_for_turn_to_settle(mount_point);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "technical_config" });
    expect(run_otis_tool_turn_mock).not.toHaveBeenCalled();
  });
});
