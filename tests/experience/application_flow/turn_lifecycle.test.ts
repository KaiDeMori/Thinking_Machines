import "fake-indexeddb/auto";

import { run_otis_tool_turn, type Otis_reply_outcome, type Tool_dispatch } from "@src/anthropic/anthropic_client_seam";
import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Navigate } from "@src/app_router";
import { registered_conversation_turn } from "@src/otis/conversation_turn";
import { render_conversation_page } from "@src/pages/conversation_page";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { read_conversation_by_id } from "@src/storage/conversation_store";
import { read_person_information } from "@src/storage/person_information_store";
import { read_unsent_prompt } from "@src/storage/unsent_prompt_store";

import {
  become_onboarded_install,
  clean_up_after_the_test,
  conversation_elements,
  create_mount_point,
  prepare_a_fresh_browser,
  reset_document,
  store_conversation,
  type_into,
  until,
  type Conversation_elements,
  type Navigate_spy,
  type Planned_conversation,
} from "./helpers";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...original, run_otis_tool_turn: vi.fn() };
});

// The development build holds every settled turn for five seconds to let the thinking visuals be seen; a test has no use for that wait.
vi.mock("@src/dev/artificial_thinking_delay", () => ({
  apply_artificial_thinking_delay: async (): Promise<void> => {},
}));

beforeEach(() => {
  prepare_a_fresh_browser();
  vi.mocked(run_otis_tool_turn).mockReset();
});

afterEach(clean_up_after_the_test);

const autosave_idle_milliseconds = 1000;

function is_shown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

interface Held_model_turn {
  readonly requests: Parameters<typeof run_otis_tool_turn>[1][];
  readonly dispatch_of_turn: () => Tool_dispatch;
  reply: (reply_text: string) => void;
  fail: (outcome: Otis_reply_outcome) => void;
  was_asked: () => boolean;
}

function reply_outcome(reply_text: string): Otis_reply_outcome {
  return {
    status: "reply_ready",
    reply_text,
    entries: [],
    messages: [{ role: "assistant", content: [{ type: "text", text: reply_text }] }],
    message_id: "message_of_the_test",
  };
}

const unreachable_message = "The request of the test did not go out.";

const unreachable_outcome: Otis_reply_outcome = { status: "request_unreachable", message: unreachable_message };

// The model's answer is the test's own data: the stub holds the turn in flight until the test releases it, so the page can be looked at while it waits.
function hold_next_model_turn(): Held_model_turn {
  let release: (outcome: Otis_reply_outcome) => void = () => {};
  const outcome = new Promise<Otis_reply_outcome>((resolve) => {
    release = resolve;
  });
  const requests: Parameters<typeof run_otis_tool_turn>[1][] = [];
  let dispatch_given: Tool_dispatch | null = null;
  vi.mocked(run_otis_tool_turn).mockImplementationOnce(async (...call_arguments) => {
    const [, request, dispatch] = call_arguments;
    requests.push(request);
    dispatch_given = dispatch;
    return outcome;
  });
  return {
    requests,
    dispatch_of_turn: () => {
      if (dispatch_given === null) throw new Error("The turn has not asked the model yet.");
      return dispatch_given;
    },
    reply: (reply_text) => release(reply_outcome(reply_text)),
    fail: (failure) => release(failure),
    was_asked: () => requests.length > 0,
  };
}

function tool_use(name: string, input: Record<string, unknown>): Tool_use_block {
  return { type: "tool_use", id: `tool_use_of_${name}`, name, input } as Tool_use_block;
}

interface Opened_conversation {
  mount_point: HTMLElement;
  navigate: Navigate_spy;
  conversation_id: string;
}

// The page is rendered on its own, without the router, so that every navigation it asks for is recorded and none of them is carried out.
async function open_conversation_page(plan: Planned_conversation = {}): Promise<Opened_conversation> {
  become_onboarded_install();
  const conversation_id = await store_conversation(plan);
  set_active_conversation_id(conversation_id);
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_conversation_page(mount_point, navigate);
  await until(() => mount_point.querySelector(".conversation-view") !== null, "the Conversation page has rendered");
  return { mount_point, navigate, conversation_id };
}

type Waiting_state = "idle" | "thinking" | "ready" | "failed";

function waiting_state_of(elements: Conversation_elements): Waiting_state {
  if (is_shown(elements.reveal_button)) return "ready";
  if (is_shown(elements.state_line)) return "thinking";
  if (is_shown(elements.failure_line)) return "failed";
  return "idle";
}

async function until_waiting_state(elements: Conversation_elements, state: Waiting_state): Promise<void> {
  await until(() => waiting_state_of(elements) === state, `the page is ${state}`);
}

async function send_prompt(elements: Conversation_elements, prompt: string): Promise<void> {
  type_into(elements.textarea, prompt);
  elements.send_button.click();
  await until_waiting_state(elements, "thinking");
}

async function open_stored_conversation_page(conversation_id: string): Promise<Opened_conversation> {
  reset_document();
  set_active_conversation_id(conversation_id);
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_conversation_page(mount_point, navigate);
  await until(() => mount_point.querySelector(".conversation-view") !== null, "the Conversation page has rendered");
  return { mount_point, navigate, conversation_id };
}

async function stored_turn_statuses(conversation_id: string): Promise<string[]> {
  return ((await read_conversation_by_id(conversation_id))?.turns ?? []).map((turn) => turn.turn_status);
}

function turn_is_in_flight(conversation_id: string): boolean {
  return registered_conversation_turn(conversation_id)?.settled === false;
}

describe("Turn lifecycle", () => {
  test("The prompt box saves its text as the conversation's unsent prompt after 1s idle and on `pagehide`, also for further typing after a save", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const textarea = conversation_elements(mount_point).textarea;

    type_into(textarea, "First words.");
    vi.advanceTimersByTime(autosave_idle_milliseconds);
    const saved_after_idle = read_unsent_prompt(conversation_id);
    type_into(textarea, "First words. More words.");
    const saved_right_after_further_typing = read_unsent_prompt(conversation_id);
    vi.advanceTimersByTime(autosave_idle_milliseconds);
    const saved_after_further_typing_and_idle = read_unsent_prompt(conversation_id);
    // The pagehide comes before the next idle, so it is what saves the newest words.
    type_into(textarea, "First words. More words. Last words.");
    window.dispatchEvent(new Event("pagehide"));

    expect({
      after_idle: saved_after_idle,
      right_after_further_typing: saved_right_after_further_typing,
      after_further_typing_and_idle: saved_after_further_typing_and_idle,
      after_further_typing_and_pagehide: read_unsent_prompt(conversation_id),
    }).toEqual({
      after_idle: "First words.",
      right_after_further_typing: "First words.",
      after_further_typing_and_idle: "First words. More words.",
      after_further_typing_and_pagehide: "First words. More words. Last words.",
    });
  });

  test("Send stores the prompt as the conversation's unsent prompt, and it stays stored while the turn is in flight", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();

    // The prompt is sent at once, before the idle autosave could store it, so the stored prompt is Send's own.
    await send_prompt(elements, "A question for Otis.");
    await until(() => model_turn.was_asked(), "the turn has asked the model");

    expect({
      turn_in_flight: turn_is_in_flight(conversation_id),
      unsent_prompt: read_unsent_prompt(conversation_id),
    }).toEqual({ turn_in_flight: true, unsent_prompt: "A question for Otis." });
    // Released and waited for, so that no turn stays in flight into the next test.
    model_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");
  });

  test("On a failure in `in_flight`, the lifecycle moves to `unsent_prompt_saved`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");

    model_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");

    expect({
      unsent_prompt_saved: read_unsent_prompt(conversation_id),
      turn_in_flight: turn_is_in_flight(conversation_id),
      stored_turns: await stored_turn_statuses(conversation_id),
    }).toEqual({ unsent_prompt_saved: "A question for Otis.", turn_in_flight: false, stored_turns: [] });
  });

  test("On the reply, the turn and the staged writes are committed", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");
    await until(() => model_turn.was_asked(), "the turn has asked the model");
    await model_turn.dispatch_of_turn()(tool_use("person_information_write", { full_content: "Curious about everything." }));
    const stored_before_the_reply = {
      turns: await stored_turn_statuses(conversation_id),
      person_information: await read_person_information(),
    };

    model_turn.reply("An answer from Otis.");
    await until_waiting_state(elements, "ready");

    const committed_turns = (await read_conversation_by_id(conversation_id))?.turns ?? [];
    expect({
      before_the_reply: stored_before_the_reply,
      after_the_reply: {
        turns: committed_turns.map((turn) => ({ user_prompt: turn.user_prompt, turn_status: turn.turn_status })),
        person_information: await read_person_information(),
      },
    }).toEqual({
      before_the_reply: { turns: [], person_information: null },
      after_the_reply: {
        turns: [{ user_prompt: "A question for Otis.", turn_status: "ready_to_reveal" }],
        person_information: "Curious about everything.",
      },
    });
  });

  test("The unsent prompt belongs to its conversation", async () => {
    become_onboarded_install();
    const first_conversation_id = await store_conversation({ unsent_prompt: "A draft in the first conversation." });
    const second_conversation_id = await store_conversation({ unsent_prompt: "A draft in the second conversation." });

    const first_page = await open_stored_conversation_page(first_conversation_id);
    const draft_in_the_first = conversation_elements(first_page.mount_point).textarea.value;
    const second_page = await open_stored_conversation_page(second_conversation_id);
    const draft_in_the_second = conversation_elements(second_page.mount_point).textarea.value;

    expect({ first: draft_in_the_first, second: draft_in_the_second }).toEqual({
      first: "A draft in the first conversation.",
      second: "A draft in the second conversation.",
    });
  });
});
