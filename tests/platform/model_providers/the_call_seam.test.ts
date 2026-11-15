import "fake-indexeddb/auto";

import { type Mock } from "vitest";

import type { Navigate } from "@src/app_router";
import {
  drive_tool_loop,
  run_otis_tool_turn,
  type Message_creator,
  type Tool_dispatch,
} from "@src/anthropic/anthropic_client_seam";
import { otis_model, otis_model_max_tokens } from "@src/anthropic/anthropic_models";
import type { Message, Message_param, Tool_use_block } from "@src/anthropic/anthropic_types";
import { render_meet_otis_step } from "@src/pages/onboarding/meet_otis_step";
import { read_conversation_by_id, type Stored_turn } from "@src/storage/conversation_store";
import { read_person_information } from "@src/storage/person_information_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { fixed_action_slot } from "@src/ui/fixed_actions";

import {
  answer_message,
  converse,
  message_of,
  message_requests,
  next_conversation_id,
  person_API_key,
  prepare_each_test,
  queue_answers,
  sent_message_body,
  text_block,
  unexpected_dispatch,
  type Scripted_answer,
  type Wire_body,
  type Wire_request,
} from "./helpers";

vi.mock("@anthropic-ai/sdk", async (import_original) =>
  (await import("./sdk_transport")).with_test_transport(await import_original<typeof import("@anthropic-ai/sdk")>()),
);

prepare_each_test();

interface Scripted_creator {
  create_message: Message_creator;
  calls: Message_param[][];
}

interface Meet_otis_view {
  mount_point: HTMLElement;
  navigate: Mock<Navigate>;
  prompt_input: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
  composer: HTMLElement;
}

const mounted_elements: HTMLElement[] = [];

function clear_fixed_actions(): void {
  for (const position of ["top_left", "top_right", "bottom_left", "bottom_centre", "bottom_right"] as const) {
    fixed_action_slot(position).replaceChildren();
  }
}

beforeEach(() => {
  clear_fixed_actions();
});

afterEach(() => {
  for (const element of mounted_elements.splice(0)) element.remove();
});

function wait_until<Result_type>(assertion: () => Result_type | Promise<Result_type>): Promise<Result_type> {
  return vi.waitFor(assertion, { timeout: 15_000, interval: 25 });
}

const accepting_dispatch: Tool_dispatch = async () => ({ text: "A tool result.", is_error: false });

function tool_use_block(id: string, name: string, input: unknown = {}): Tool_use_block {
  return { type: "tool_use", id, name, input };
}

function scripted_creator(messages: Message[], options: { repeat_last?: boolean } = {}): Scripted_creator {
  const calls: Message_param[][] = [];
  const remaining = [...messages];
  const create_message: Message_creator = async (conversation) => {
    calls.push([...conversation]);
    const next = remaining.length > 1 || !options.repeat_last ? remaining.shift() : remaining[0];
    if (!next) throw new Error("the scripted creator has no message left");
    return next;
  };
  return { create_message, calls };
}

function opaque_base64(seed: string, length: number): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let state = 0;
  for (const character of seed) state = (state * 31 + character.charCodeAt(0)) >>> 0;
  let result = "";
  for (let index = 0; index < length; index += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    result += alphabet.charAt(state >>> 26);
  }
  return `${result}==`;
}

async function stored_turns_of(conversation_id: string): Promise<Stored_turn[]> {
  return (await read_conversation_by_id(conversation_id))?.turns ?? [];
}

function mount_point_for_test(): HTMLElement {
  const element = document.createElement("div");
  document.body.append(element);
  mounted_elements.push(element);
  return element;
}

function query_required<Element_type extends Element>(root: ParentNode, selector: string): Element_type {
  const element = root.querySelector<Element_type>(selector);
  if (!element) throw new Error(`no element matches ${selector}`);
  return element;
}

function enter_text(field: HTMLTextAreaElement, text: string): void {
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

async function open_meet_otis(navigate: Mock<Navigate> = vi.fn<Navigate>()): Promise<Meet_otis_view> {
  const mount_point = mount_point_for_test();
  render_meet_otis_step(mount_point, navigate);
  await wait_until(() => {
    expect(mount_point.querySelector("textarea")).not.toBeNull();
  });
  const prompt_input = query_required<HTMLTextAreaElement>(mount_point, "textarea");
  const composer = prompt_input.parentElement;
  if (!composer) throw new Error("the prompt input has no composer");
  return {
    mount_point,
    navigate,
    prompt_input,
    send_button: query_required<HTMLButtonElement>(mount_point, "button[data-send-shortcut]"),
    composer,
  };
}

async function send_meet_otis_message(
  parts: { text?: string; answers?: Scripted_answer[]; navigate?: Mock<Navigate> } = {},
): Promise<Meet_otis_view> {
  queue_answers(...(parts.answers ?? [answer_message()]));
  const view = await open_meet_otis(parts.navigate);
  enter_text(view.prompt_input, parts.text ?? "Hello there.");
  view.send_button.click();
  await wait_until(() => {
    expect(view.composer.hidden).toBe(false);
  });
  return view;
}

const web_search_use_block = { type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "something" } };

function answer_error_event(error_type: string): Scripted_answer {
  const message_start = { type: "message_start", message: { ...message_of(), content: [], stop_reason: null } };
  const error = { type: "error", error: { type: error_type, message: "An error during the stream." } };
  return () =>
    new Response(
      `event: message_start\ndata: ${JSON.stringify(message_start)}\n\nevent: error\ndata: ${JSON.stringify(error)}\n\n`,
      { status: 200, headers: { "content-type": "text/event-stream" } },
    );
}

describe("The call seam", () => {
  test("The tool loop runs the `tool_use` blocks one at a time", async () => {
    const events: string[] = [];
    const dispatch: Tool_dispatch = async (tool_use) => {
      events.push(`start ${tool_use.id}`);
      await new Promise((resolve) => setTimeout(resolve, tool_use.id === "toolu_1" ? 20 : 0));
      events.push(`end ${tool_use.id}`);
      return { text: "A tool result.", is_error: false };
    };
    const creator = scripted_creator([
      message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "slow_tool"), tool_use_block("toolu_2", "quick_tool")] }),
      message_of(),
    ]);
    await drive_tool_loop(creator.create_message, [], dispatch);
    expect(events).toEqual(["start toolu_1", "end toolu_1", "start toolu_2", "end toolu_2"]);
  });

  test.each([
    [
      "The tool loop is capped at 10 rounds",
      message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "a_tool")] }),
      accepting_dispatch,
    ],
    [
      "The `pause_turn` handling is bounded by the same round cap as ordinary tool use",
      message_of({ stop_reason: "pause_turn", content: [web_search_use_block] }),
      unexpected_dispatch,
    ],
  ])("%s", async (_title, repeated_message, dispatch) => {
    const creator = scripted_creator([repeated_message], { repeat_last: true });
    const outcome = await drive_tool_loop(creator.create_message, [], dispatch);
    expect({ creator_calls: creator.calls.length, outcome }).toEqual({
      creator_calls: 10,
      outcome: { status: "tool_rounds_exhausted", round_limit: 10 },
    });
  });

  test("An error event during the stream resolves by its error type and raises no API key alert", async () => {
    const alert_spy = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    // The reachability probe succeeds, so only the error type prevents the alert.
    vi.stubGlobal("fetch", async () => new Response(null));
    queue_answers(answer_error_event("overloaded_error"));
    try {
      const outcome = await run_otis_tool_turn(
        person_API_key,
        { model: otis_model, max_tokens: otis_model_max_tokens, messages: [{ role: "user", content: "A question." }] },
        unexpected_dispatch,
      );
      expect({ outcome, alerts: alert_spy.mock.calls.length }).toMatchObject({
        outcome: { status: "provider_transient", error_type: "overloaded_error" },
        alerts: 0,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

function thinking_binding_of(request: Wire_request): { beta_header_names_it: boolean; prefix_mismatch_behavior: unknown } {
  const binding = (request.body as Wire_body).thinking?.block_binding as { prefix_mismatch_behavior?: unknown } | undefined;
  return {
    beta_header_names_it: (request.headers.get("anthropic-beta") ?? "").split(",").includes("thinking-binding-controls-2026-08-01"),
    prefix_mismatch_behavior: binding?.prefix_mismatch_behavior,
  };
}

describe("The conversation check", () => {
  test("The app keeps the prefix intact by never rebuilding a message", async () => {
    const conversation_id = next_conversation_id();
    await converse({
      conversation_id,
      user_prompt: "The first prompt.",
      answers: [
        answer_message({
          content: [{ type: "thinking", thinking: "", signature: opaque_base64("prefix", 80) }, text_block("The first reply.")],
        }),
      ],
    });
    await converse({ conversation_id, user_prompt: "The second prompt." });
    const [first_turn] = await stored_turns_of(conversation_id);
    const first_turn_messages = first_turn?.messages ?? [];
    expect(sent_message_body(1).messages.slice(1, 1 + first_turn_messages.length)).toEqual(first_turn_messages);
  });

  test("A later write of the person information replaces the stored text whole", async () => {
    const conversation_id = next_conversation_id();
    const first_notes = "Writes in Spanish and keeps the jargon in English.";
    const second_notes = "Mother tongue is German.";
    const answers_writing = (full_content: string): Scripted_answer[] => [
      answer_message({
        stop_reason: "tool_use",
        content: [tool_use_block("toolu_person_information", "person_information_write", { full_content })],
      }),
      answer_message(),
    ];
    const first_result = await converse({ conversation_id, user_prompt: "The first prompt.", answers: answers_writing(first_notes) });
    const stored_after_the_first = await read_person_information();
    const second_result = await converse({ conversation_id, user_prompt: "The second prompt.", answers: answers_writing(second_notes) });
    expect({
      results: [first_result.kind, second_result.kind],
      stored_after_the_first,
      stored_after_the_second: await read_person_information(),
    }).toEqual({
      results: ["reply_ready", "reply_ready"],
      stored_after_the_first: first_notes,
      stored_after_the_second: second_notes,
    });
  });

  test("Every replaying request carries `thinking-binding-controls-2026-08-01` with `prefix_mismatch_behavior: \"drop_block\"`", async () => {
    write_stored_api_key(person_API_key);
    await converse({ conversation_id: next_conversation_id() });
    await send_meet_otis_message();
    expect(message_requests().map(thinking_binding_of)).toEqual([
      { beta_header_names_it: true, prefix_mismatch_behavior: "drop_block" },
      { beta_header_names_it: true, prefix_mismatch_behavior: "drop_block" },
    ]);
  });
});
