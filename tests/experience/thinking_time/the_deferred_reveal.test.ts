import "fake-indexeddb/auto";

import type { Otis_reply_outcome, Tool_call_entry } from "@src/anthropic/anthropic_client_seam";
import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import { registered_conversation_turn, start_conversation_turn } from "@src/otis/conversation_turn";
import { find_intent_by_id, type Available_intent } from "@src/otis/otis_prose_layers";
import { person_information_write_tool_name } from "@src/otis/person_information_tool";
import { read_conversation_by_id } from "@src/storage/conversation_store";
import { tool_results_store_name } from "@src/storage/indexed_db";
import { read_person_information } from "@src/storage/person_information_store";
import { count_records } from "@src/storage/seam/database_seam";

import {
  API_key_for_tests,
  browser_asks_before_leaving,
  clean_up_after_the_test,
  commit_delay_stub,
  discuss_intent_id,
  hold_turns_before_commit,
  is_shown,
  load_reloaded_app,
  open_conversation_page,
  prepare_a_fresh_browser,
  release_held_turns,
  seed_conversation,
  send_prompt,
  take_model_request,
  until,
  type Conversation_page_view,
} from "./helpers";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => ({
  ...(await import_original<typeof import("@src/anthropic/anthropic_client_seam")>()),
  create_anthropic_client: () => {
    throw new Error("A test must not create an Anthropic client.");
  },
  run_otis_tool_turn: vi.fn(),
}));

vi.mock("@src/dev/artificial_thinking_delay", () => ({ apply_artificial_thinking_delay: vi.fn() }));

// No test here starts a thinking visual, so the shelf offers none.
vi.mock("@src/thinking_visuals/thinking_visual_catalog", () => ({ thinking_visuals: [], parked_thinking_visuals: [] }));

// The scene pictures come from a generated asset tree that a fresh checkout lacks.
vi.mock("@src/visual_representation/visual_representation_scene_image", async (import_original) => ({
  ...(await import_original<typeof import("@src/visual_representation/visual_representation_scene_image")>()),
  build_visual_representation_scene_image: () => document.createElement("img"),
}));

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

let message_counter = 0;

function reply_outcome(reply_text: string, entries: Tool_call_entry[] = []): Otis_reply_outcome {
  message_counter += 1;
  return {
    status: "reply_ready",
    reply_text,
    entries,
    messages: [{ role: "assistant", content: [{ type: "text", text: reply_text }] }],
    message_id: `message_${message_counter}`,
  };
}

async function answer_with_reply(reply_text: string): Promise<void> {
  (await take_model_request()).resolve(reply_outcome(reply_text));
}

function discuss_intent(): Available_intent {
  const intent = find_intent_by_id(discuss_intent_id);
  if (intent === undefined) throw new Error("The discuss intent is not available.");
  return intent;
}

// The router remounts the fixed actions and replaces the page, while the left page's closures stay alive for as long as their promises are pending.
function leave_page(view: Conversation_page_view): void {
  view.app.mount_route_fixed_actions({ name: "home" }, () => {});
  view.mount_point.remove();
}

async function stored_turn_statuses(conversation_id: string): Promise<string[]> {
  const conversation = await read_conversation_by_id(conversation_id);
  return (conversation?.turns ?? []).map((turn) => turn.turn_status);
}

const person_information_tool_use = {
  type: "tool_use",
  id: "toolu_person_information",
  name: person_information_write_tool_name,
  input: { full_content: "A read of the person staged during the turn" },
} as Tool_use_block;

const stub_tool_entry: Tool_call_entry = {
  tool_name: "stub_tool",
  tool_use_id: "toolu_stub_tool",
  call_input: {},
  result: { outcome: "ok", record: { value: 1 } },
};

interface Stored_traces_of_turn {
  turn_count: number | undefined;
  tool_result_count: number;
  person_information: string | null;
}

async function stored_traces_of_turn(conversation_id: string): Promise<Stored_traces_of_turn> {
  const conversation = await read_conversation_by_id(conversation_id);
  return {
    turn_count: conversation?.turns.length,
    tool_result_count: await count_records({ store_name: tool_results_store_name }),
    person_information: await read_person_information(),
  };
}

interface Fresh_page_load_observation extends Stored_traces_of_turn {
  waiting_area_shown: boolean;
  prompt_box_shown: boolean;
}

// The reply is in memory and paid for while the commit has not run: the one moment in which a turn holds everything it would store.
async function observe_store_with_uncommitted_reply_across_fresh_page_load(): Promise<Fresh_page_load_observation> {
  const conversation_id = await seed_conversation([]);
  const first_view = await open_conversation_page();
  await send_prompt(first_view, "A question");
  const model_request = await take_model_request();
  await model_request.dispatch(person_information_tool_use);
  hold_turns_before_commit();
  model_request.resolve(reply_outcome("A reply", [stub_tool_entry]));
  await until(() => commit_delay_stub.entered_count === 1);
  leave_page(first_view);
  const fresh_view = await open_conversation_page(await load_reloaded_app());
  const waiting_area_shown = is_shown(fresh_view.waiting_area);
  const prompt_box_shown = is_shown(fresh_view.prompt_box);
  return { ...(await stored_traces_of_turn(conversation_id)), waiting_area_shown, prompt_box_shown };
}

describe("The deferred reveal", () => {
  test("Otis's replies render through one pipeline.", async () => {
    const reply_words = "A reply that carries a script";
    await seed_conversation([
      { prompt: "A question", reply: `${reply_words} <script>probe()</script>`, status: "complete" },
    ]);
    const view = await open_conversation_page();
    expect({
      reply_words_shown: view.reply_text.includes(reply_words),
      script_elements_in_reply: view.mount_point.querySelectorAll(".otis-reply script").length,
    }).toEqual({ reply_words_shown: true, script_elements_in_reply: 0 });
  });

  test("A turn in flight runs on while the person moves elsewhere in the app.", async () => {
    const conversation_id = await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const entry = registered_conversation_turn(conversation_id);
    leave_page(view);
    await answer_with_reply("A reply");
    const result = await entry?.result;
    expect({ result: result?.kind, stored_statuses: await stored_turn_statuses(conversation_id) }).toEqual({
      result: "reply_ready",
      stored_statuses: ["ready_to_reveal"],
    });
  });

  test("An unload guard (`begin_unload_guard`) spans the turn in flight.", async () => {
    const conversation_id = await seed_conversation([]);
    start_conversation_turn({
      api_key: API_key_for_tests,
      conversation_id,
      intent: discuss_intent(),
      user_prompt: "A question",
    });
    const entry = registered_conversation_turn(conversation_id);
    const guarded_while_waiting_for_model = browser_asks_before_leaving();
    const model_request = await take_model_request();
    hold_turns_before_commit();
    model_request.resolve(reply_outcome("A reply"));
    await until(() => commit_delay_stub.entered_count === 1);
    const guarded_while_reply_is_uncommitted = browser_asks_before_leaving();
    release_held_turns();
    await entry?.result;
    expect([
      guarded_while_waiting_for_model,
      guarded_while_reply_is_uncommitted,
      browser_asks_before_leaving(),
    ]).toEqual([true, true, false]);
  });

  test("A reload ends a turn in flight, and nothing of that turn is stored.", { timeout: 60_000 }, async () => {
    expect(await observe_store_with_uncommitted_reply_across_fresh_page_load()).toEqual({
      waiting_area_shown: false,
      prompt_box_shown: true,
      turn_count: 0,
      tool_result_count: 0,
      person_information: null,
    });
  });
});
