import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { create_navigate, type Navigate } from "@src/app_router";
import type { Otis_reply_outcome, Tool_dispatch } from "@src/anthropic/anthropic_client_seam";
import type { Message, Message_create_params, Message_param, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Call_model_outcome } from "@src/anthropic/call_model";
import {
  conversation_history_overview_tool_name,
  conversation_history_read_tool_name,
  conversation_history_search_tool_name,
} from "@src/conversation_history/conversation_history_read_tools";
import {
  conversation_history_move_tool_name,
  conversation_history_rename_category_tool_name,
  conversation_history_sort_tool_name,
} from "@src/conversation_history/conversation_history_write_tools";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { registered_conversation_turn, type Registered_conversation_turn } from "@src/otis/conversation_turn";
import { read_otis_manual_tool_name } from "@src/otis/otis_manual_tool";
import {
  available_intents,
  otis_character_layer,
  otis_chat_legend_layer,
  otis_notebook_stance_layer,
} from "@src/otis/otis_prose_layers";
import { ruse_generator_tool_name } from "@src/otis/ruse_generator_tool";
import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { read_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { read_all_categories } from "@src/storage/conversation_category_store";
import {
  create_conversation,
  read_active_conversation,
  read_conversation_by_id,
  type Stored_conversation,
} from "@src/storage/conversation_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import manual_markdown from "../../documentation/Otis_Manual.md?raw";

interface Scripted_round {
  text?: string;
  tool_uses?: { tool_use_id: string; tool_name: string; input: unknown }[];
}

interface Captured_turn {
  API_key: string;
  request: Message_create_params;
  dispatch: Tool_dispatch;
  messages_seen_by_model: Message_param[][];
}

const model_harness = vi.hoisted(() => {
  const state = {
    scripted_rounds: [] as Scripted_round[],
    call_model_outcomes: [] as Call_model_outcome[],
    captured_turns: [] as Captured_turn[],
  };

  function reset(): void {
    state.scripted_rounds = [];
    state.call_model_outcomes = [];
    state.captured_turns = [];
  }

  function scripted_message(round: Scripted_round, message_number: number): Message {
    const tool_uses = round.tool_uses ?? [];
    const text_blocks = round.text === undefined ? [] : [{ type: "text", text: round.text, citations: null }];
    const tool_use_blocks = tool_uses.map((tool_use) => ({
      type: "tool_use",
      id: tool_use.tool_use_id,
      name: tool_use.tool_name,
      input: tool_use.input,
    }));
    return {
      id: `msg_scripted_${message_number}`,
      type: "message",
      role: "assistant",
      model: "scripted",
      content: [...text_blocks, ...tool_use_blocks],
      stop_reason: tool_uses.length > 0 ? "tool_use" : "end_turn",
      stop_sequence: null,
    } as unknown as Message;
  }

  return { state, reset, scripted_message };
});

// The real tool loop runs over a scripted model, so a turn needs no network while its request, its dispatch and its stored results stay the code's own.
vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return {
    ...original,
    run_otis_tool_turn: async (
      API_key: string,
      request: Message_create_params,
      dispatch: Tool_dispatch,
    ): Promise<Otis_reply_outcome> => {
      const captured_turn: Captured_turn = { API_key, request, dispatch, messages_seen_by_model: [] };
      model_harness.state.captured_turns.push(captured_turn);
      const rounds = [...model_harness.state.scripted_rounds];
      let round_index = 0;
      return original.drive_tool_loop(
        async (messages) => {
          captured_turn.messages_seen_by_model.push([...messages]);
          const round = rounds[round_index] ?? { text: "A scripted reply." };
          round_index += 1;
          return model_harness.scripted_message(round, round_index);
        },
        request.messages,
        dispatch,
      );
    },
  };
});

vi.mock("@src/anthropic/call_model", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/call_model")>();
  return {
    ...original,
    call_model: async (): Promise<Call_model_outcome> => {
      const outcome = model_harness.state.call_model_outcomes.shift();
      if (outcome === undefined) throw new Error("The scripted model has no answer left for call_model.");
      return outcome;
    },
  };
});

// The test runner sets the development flag, which would hold every reply back for five seconds before it is stored.
vi.mock("@src/dev/artificial_thinking_delay", () => ({
  apply_artificial_thinking_delay: async (): Promise<void> => {},
}));

const intent_labels = {
  learn_about: "What do you want to learn about?",
  interests: "What interests you?",
  on_your_mind: "What is currently on your mind?",
  discuss: "What do you want to discuss?",
  soundscape: "How about music?",
  help_with_this_place: "Need help with this place?",
  talked_about: "What have we talked about?",
} as const;

type Known_intent_id = keyof typeof intent_labels;

const known_intent_ids = Object.keys(intent_labels) as Known_intent_id[];

// Loaded the way the layers are loaded, so an intent wired to the wrong file shows.
const intent_files = import.meta.glob<string>("../../otis/intents/*.intent.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

// Generous on purpose: several test files may run on the same machine at once.
const wait_milliseconds = 10_000;
vi.setConfig({ testTimeout: 30_000 });

const test_API_key = "sk-ant-test-key";
const first_words = "I have been wondering about something.";
const follow_up_words = "Tell me more.";

const ruse_correct_statement = "Water boils at 100 degrees Celsius at sea level.";
const ruse_faulty_statement = "Water boils at 90 degrees Celsius at sea level.";
const ruse_altered_fact = "the boiling temperature";
const scripted_closing_reply = "Over to you.";

const mounted_pages: HTMLElement[] = [];

beforeEach(() => {
  localStorage.clear();
  // A fresh factory is the cleared store: the code opens and closes its database per operation, so no open connection can block the replacement.
  globalThis.indexedDB = new IDBFactory();
  // A request that escapes the scripted model fails at once instead of leaving the machine.
  vi.stubGlobal("fetch", () => Promise.reject(new Error("The test tried to reach the network.")));
  model_harness.reset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  clear_mounted_pages();
});

function new_mount_point(): HTMLElement {
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  mounted_pages.push(mount_point);
  return mount_point;
}

function clear_mounted_pages(): void {
  for (const mount_point of mounted_pages) mount_point.remove();
  mounted_pages.length = 0;
}

interface Conversation_start {
  mount_point: HTMLElement;
  turn_registered: Promise<Registered_conversation_turn>;
}

// The registered turn is taken at the moment Send navigates, because a turn that succeeds drops out of the registry the moment it settles.
function open_conversation_start(): Conversation_start {
  const mount_point = new_mount_point();
  let register_turn: (registered_turn: Registered_conversation_turn) => void = () => {};
  let fail_to_register_turn: (error: Error) => void = () => {};
  const turn_registered = new Promise<Registered_conversation_turn>((resolve, reject) => {
    register_turn = resolve;
    fail_to_register_turn = reject;
  });
  const navigate: Navigate = () => {
    const conversation_id = read_active_conversation_id();
    const registered_turn = conversation_id === null ? null : registered_conversation_turn(conversation_id);
    if (registered_turn === null) fail_to_register_turn(new Error("Send started no turn."));
    else register_turn(registered_turn);
  };
  render_conversation_start_page(mount_point, navigate);
  return { mount_point, turn_registered };
}

function open_conversation_page(): HTMLElement {
  const mount_point = new_mount_point();
  create_navigate(mount_point)({ name: "conversation" });
  return mount_point;
}

function is_hidden(element: Element): boolean {
  return element.closest("[hidden]") !== null;
}

function last_of<Item>(items: readonly Item[]): Item | undefined {
  return items[items.length - 1];
}

function visible_button_labels_of(mount_point: HTMLElement): string[] {
  return Array.from(mount_point.querySelectorAll("button"))
    .filter((button) => !is_hidden(button))
    .map((button) => button.textContent ?? "");
}

function selected_button_labels_of(mount_point: HTMLElement): string[] {
  return Array.from(mount_point.querySelectorAll("button.selected")).map((button) => button.textContent ?? "");
}

function button_labelled(mount_point: HTMLElement, label: string): HTMLButtonElement {
  const button = Array.from(mount_point.querySelectorAll("button")).find((candidate) => candidate.textContent === label);
  if (!button) throw new Error(`The page offers no button labelled "${label}".`);
  return button;
}

function visible_button_in_document(label: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll("button")).find(
    (candidate) => candidate.textContent === label && !is_hidden(candidate),
  );
  if (!button) throw new Error(`No visible button is labelled "${label}".`);
  return button;
}

function prompt_input_of(mount_point: HTMLElement): HTMLTextAreaElement {
  const prompt_input = mount_point.querySelector("textarea");
  if (!prompt_input) throw new Error("The page has no prompt box.");
  return prompt_input;
}

function type_words(mount_point: HTMLElement, words: string): void {
  const prompt_input = prompt_input_of(mount_point);
  prompt_input.value = words;
  prompt_input.dispatchEvent(new Event("input", { bubbles: true }));
}

// The conversation is stored once the first words are typed, so waiting for it is waiting for the typing to land.
async function conversation_stored_after_picking(intent_label: string): Promise<Stored_conversation> {
  const conversation_start = open_conversation_start();
  button_labelled(conversation_start.mount_point, intent_label).click();
  type_words(conversation_start.mount_point, first_words);
  return vi.waitFor(
    async () => {
      const conversation = await read_active_conversation();
      if (conversation === null) throw new Error("The conversation is not stored yet.");
      return conversation;
    },
    { timeout: wait_milliseconds },
  );
}

async function send_first_prompt_on(
  conversation_start: Conversation_start,
  intent_label: string,
  words: string,
): Promise<Captured_turn> {
  write_stored_api_key(test_API_key);
  button_labelled(conversation_start.mount_point, intent_label).click();
  type_words(conversation_start.mount_point, words);
  button_labelled(conversation_start.mount_point, current_UI_strings().prompt_box.send).click();
  const registered_turn = await conversation_start.turn_registered;
  const turn_result = await registered_turn.result;
  if (turn_result.kind !== "reply_ready") {
    throw new Error(`The turn did not end in a reply: ${JSON.stringify(turn_result)}`);
  }
  const captured_turn = last_of(model_harness.state.captured_turns);
  if (captured_turn === undefined) throw new Error("The turn reached no model.");
  return captured_turn;
}

async function send_first_prompt(intent_label: string): Promise<Captured_turn> {
  return send_first_prompt_on(open_conversation_start(), intent_label, first_words);
}

async function open_conversation_page_with_reply_shown(): Promise<HTMLElement> {
  const mount_point = open_conversation_page();
  const reveal_label = current_UI_strings().conversation.reveal_button;
  const reveal_button = await vi.waitFor(() => visible_button_in_document(reveal_label), { timeout: wait_milliseconds });
  reveal_button.click();
  await vi.waitFor(
    () => {
      if (is_hidden(prompt_input_of(mount_point))) throw new Error("The prompt box is not shown yet.");
    },
    { timeout: wait_milliseconds },
  );
  return mount_point;
}

async function send_follow_up_prompt(conversation_page: HTMLElement): Promise<Captured_turn> {
  const stored_turn_count = (await read_active_conversation())?.turns.length ?? 0;
  const captured_turn_count = model_harness.state.captured_turns.length;
  type_words(conversation_page, follow_up_words);
  button_labelled(conversation_page, current_UI_strings().prompt_box.send).click();
  await vi.waitFor(
    async () => {
      const conversation = await read_active_conversation();
      if ((conversation?.turns.length ?? 0) <= stored_turn_count) {
        throw new Error("The follow-up turn is not stored yet.");
      }
    },
    { timeout: wait_milliseconds },
  );
  const reveal_label = current_UI_strings().conversation.reveal_button;
  await vi.waitFor(() => visible_button_in_document(reveal_label), { timeout: wait_milliseconds });
  const captured_turn = model_harness.state.captured_turns[captured_turn_count];
  if (captured_turn === undefined) throw new Error("The follow-up turn reached no model.");
  return captured_turn;
}

function reply_blocks_of(conversation_page: HTMLElement): string[] {
  const reply = conversation_page.querySelector(".otis-reply");
  if (!reply) throw new Error("The page shows no reply.");
  return Array.from(reply.children).map((block) => (block.textContent ?? "").trim());
}

function system_text_of(request: Message_create_params): string {
  const system = request.system;
  if (system === undefined) return "";
  if (typeof system === "string") return system;
  return system.map((block) => block.text).join("\n\n");
}

function tool_names_of(request: Message_create_params): string[] {
  return (request.tools ?? []).flatMap((tool) => ("name" in tool ? [tool.name] : []));
}

function tool_use_block(tool_use_id: string, tool_name: string, input: unknown): Tool_use_block {
  return { type: "tool_use", id: tool_use_id, name: tool_name, input } as Tool_use_block;
}

function intent_file_of(intent_id: string): string {
  const content = intent_files[`../../otis/intents/${intent_id}.intent.md`];
  if (content === undefined) throw new Error(`There is no intent file for "${intent_id}".`);
  return content;
}

async function turns_lacking_the_tool(tool_name: string): Promise<string[]> {
  const turns_without_the_tool: string[] = [];
  for (const intent_id of known_intent_ids) {
    const first_turn = await send_first_prompt(intent_labels[intent_id]);
    const conversation_page = await open_conversation_page_with_reply_shown();
    const follow_up_turn = await send_follow_up_prompt(conversation_page);
    if (!tool_names_of(first_turn.request).includes(tool_name)) {
      turns_without_the_tool.push(`${intent_id}, first turn`);
    }
    if (!tool_names_of(follow_up_turn.request).includes(tool_name)) {
      turns_without_the_tool.push(`${intent_id}, follow-up turn`);
    }
    clear_mounted_pages();
  }
  return turns_without_the_tool;
}

function structured_outcome(payload: unknown): Call_model_outcome {
  const message = {
    id: "msg_structured",
    type: "message",
    role: "assistant",
    model: "scripted",
    content: [{ type: "text", text: JSON.stringify(payload), citations: null }],
    stop_reason: "end_turn",
    stop_sequence: null,
  } as unknown as Message;
  return { status: "message_ready", message };
}

function script_a_ruse_round(): void {
  model_harness.state.scripted_rounds = [
    {
      tool_uses: [
        {
          tool_use_id: "toolu_ruse",
          tool_name: ruse_generator_tool_name,
          input: { correct_statement: ruse_correct_statement },
        },
      ],
    },
    { text: scripted_closing_reply },
  ];
  model_harness.state.call_model_outcomes = [
    structured_outcome({ entirely_true: true, reason: "Every claim holds." }),
    structured_outcome({ faulty_statement: ruse_faulty_statement, altered_fact: ruse_altered_fact }),
    structured_outcome({
      fact_differs_only: true,
      faulty_statement_is_false: true,
      no_secondary_inconsistencies: true,
      notes: "",
    }),
  ];
}

async function store_a_previous_conversation(): Promise<string> {
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: "discuss",
    conversation_opening: render_conversation_opening(),
  });
  return conversation_id;
}

function tool_result_ids_delivered_in(messages: Message_param[]): string[] {
  const closing_message = last_of(messages);
  if (closing_message === undefined || typeof closing_message.content === "string") return [];
  return closing_message.content.flatMap((block) => (block.type === "tool_result" ? [block.tool_use_id] : []));
}

describe("The intent buttons", () => {
  test("A new conversation begins with a small choice of intents", async () => {
    const mount_point = new_mount_point();
    create_navigate(mount_point)({ name: "home" });
    const start_label = current_UI_strings().home.start_new_conversation;
    const start_button = await vi.waitFor(() => button_labelled(mount_point, start_label), {
      timeout: wait_milliseconds,
    });
    start_button.click();
    expect(visible_button_labels_of(mount_point).sort()).toEqual(Object.values(intent_labels).sort());
  });

  test('The choice offers the intents "What do you want to learn about?", "What interests you?", "What is currently on your mind?", and "What do you want to discuss?".', () => {
    const conversation_start = open_conversation_start();
    expect(visible_button_labels_of(conversation_start.mount_point)).toEqual(
      expect.arrayContaining([
        "What do you want to learn about?",
        "What interests you?",
        "What is currently on your mind?",
        "What do you want to discuss?",
      ]),
    );
  });

  test('The intent "What do you want to learn about?" is `learn_about`.', async () => {
    const conversation = await conversation_stored_after_picking(intent_labels.learn_about);
    expect(conversation.intent_id).toBe("learn_about");
  });

  test('The intent "What interests you?" is `interests`.', async () => {
    const conversation = await conversation_stored_after_picking(intent_labels.interests);
    expect(conversation.intent_id).toBe("interests");
  });

  test('The intent "What is currently on your mind?" is `on_your_mind`.', async () => {
    const conversation = await conversation_stored_after_picking(intent_labels.on_your_mind);
    expect(conversation.intent_id).toBe("on_your_mind");
  });

  test('The intent "What do you want to discuss?" is `discuss`.', async () => {
    const conversation = await conversation_stored_after_picking(intent_labels.discuss);
    expect(conversation.intent_id).toBe("discuss");
  });

  test('The intent "How about music?" is `soundscape`.', async () => {
    const conversation = await conversation_stored_after_picking(intent_labels.soundscape);
    expect(conversation.intent_id).toBe("soundscape");
  });

  test('The intent "Need help with this place?" is `help_with_this_place`.', async () => {
    const conversation = await conversation_stored_after_picking(intent_labels.help_with_this_place);
    expect(conversation.intent_id).toBe("help_with_this_place");
  });

  test("On the turn of the `help_with_this_place` conversation, Otis carries `read_otis_manual`.", async () => {
    const captured_turn = await send_first_prompt(intent_labels.help_with_this_place);
    expect(tool_names_of(captured_turn.request)).toContain(read_otis_manual_tool_name);
  });

  test("`read_otis_manual` is the tool that returns the whole manual.", async () => {
    const captured_turn = await send_first_prompt(intent_labels.help_with_this_place);
    const result = await captured_turn.dispatch(tool_use_block("toolu_manual", read_otis_manual_tool_name, {}));
    expect({ is_the_whole_manual: result.text === manual_markdown, is_error: result.is_error }).toEqual({
      is_the_whole_manual: true,
      is_error: false,
    });
  });

  test("All these intents are `available_intents`", () => {
    expect(available_intents.map((intent) => intent.intent_id)).toEqual(
      expect.arrayContaining([
        "learn_about",
        "interests",
        "on_your_mind",
        "discuss",
        "soundscape",
        "help_with_this_place",
      ]),
    );
  });

  test("Clicking an intent selects it.", () => {
    const conversation_start = open_conversation_start();
    button_labelled(conversation_start.mount_point, intent_labels.interests).click();
    button_labelled(conversation_start.mount_point, intent_labels.discuss).click();
    expect(selected_button_labels_of(conversation_start.mount_point)).toEqual([intent_labels.discuss]);
  });

  test("When an intent is selected, its intent file becomes the intent layer of the system prompt.", async () => {
    const intents_composed_wrongly: string[] = [];
    for (const intent_id of known_intent_ids) {
      const captured_turn = await send_first_prompt(intent_labels[intent_id]);
      const system_text = system_text_of(captured_turn.request);
      const composed_intent_ids = known_intent_ids.filter((candidate) =>
        system_text.includes(intent_file_of(candidate).trim()),
      );
      if (composed_intent_ids.length !== 1 || composed_intent_ids[0] !== intent_id) {
        intents_composed_wrongly.push(`${intent_id} composed ${composed_intent_ids.join(", ") || "no intent file"}`);
      }
    }
    expect(intents_composed_wrongly).toEqual([]);
  });

  test('The intent "What have we talked about?" is `talked_about`.', async () => {
    const conversation = await conversation_stored_after_picking(intent_labels.talked_about);
    expect(conversation.intent_id).toBe("talked_about");
  });

  test("The `talked_about` conversation keeps the shelf.", async () => {
    const captured_turn = await send_first_prompt(intent_labels.talked_about);
    expect(tool_names_of(captured_turn.request)).toEqual(
      expect.arrayContaining([
        conversation_history_sort_tool_name,
        conversation_history_move_tool_name,
        conversation_history_rename_category_tool_name,
      ]),
    );
  });
});

describe("The human initiates", () => {
  test("After the intent is chosen, the person writes the first prompt to Otis in their own words.", async () => {
    const conversation_start = open_conversation_start();
    const prompt_box_hidden_before_the_pick = is_hidden(prompt_input_of(conversation_start.mount_point));
    const captured_turn = await send_first_prompt_on(conversation_start, intent_labels.discuss, first_words);
    expect({
      prompt_box_hidden_before_the_pick,
      first_prompt_to_otis: last_of(captured_turn.request.messages),
    }).toEqual({
      prompt_box_hidden_before_the_pick: true,
      first_prompt_to_otis: { role: "user", content: first_words },
    });
  });
});

describe("Thinking with the person", () => {
  test("The prose layers that ask Otis for the behaviour of the Socratic method and the escape hatches are composed into the turn", async () => {
    const captured_turn = await send_first_prompt(intent_labels.discuss);
    const system_text = system_text_of(captured_turn.request);
    const layers = {
      character: otis_character_layer,
      chat_legend: otis_chat_legend_layer,
      intent: intent_file_of("discuss"),
      notebook_stance: otis_notebook_stance_layer,
    };
    const layers_in_system_prompt_order = Object.entries(layers)
      .map(([layer_name, layer_text]) => ({ layer_name, position: system_text.indexOf(layer_text.trim()) }))
      .filter(({ position }) => position >= 0)
      .sort((first_layer, second_layer) => first_layer.position - second_layer.position)
      .map(({ layer_name }) => layer_name);
    expect(layers_in_system_prompt_order).toEqual(["character", "chat_legend", "intent", "notebook_stance"]);
  });
});

describe("Ruse rounds", () => {
  test("In a ruse round, Otis presents an almost-true statement.", async () => {
    script_a_ruse_round();
    await send_first_prompt(intent_labels.discuss);
    const conversation_page = await open_conversation_page_with_reply_shown();
    expect(reply_blocks_of(conversation_page)).toEqual([ruse_faulty_statement, scripted_closing_reply]);
  });

  test("In a ruse round, the person hunts for the almost-true statement's one planted flaw.", async () => {
    script_a_ruse_round();
    await send_first_prompt(intent_labels.discuss);
    const conversation_page = await open_conversation_page_with_reply_shown();
    const chat_text = reply_blocks_of(conversation_page).join("\n");
    expect({
      statement_shown: chat_text.includes(ruse_faulty_statement),
      flaw_named: chat_text.includes(ruse_altered_fact),
    }).toEqual({ statement_shown: true, flaw_named: false });
  });
});

describe("Looking back — the conversation history", () => {
  test("Every conversation turn carries a read-only tool over the previous conversations: the overview of the shelf.", async () => {
    expect(await turns_lacking_the_tool(conversation_history_overview_tool_name)).toEqual([]);
  });

  test("Every conversation turn carries a read-only tool over the previous conversations: one previous conversation with its transcript.", async () => {
    expect(await turns_lacking_the_tool(conversation_history_read_tool_name)).toEqual([]);
  });

  test("Every conversation turn carries a read-only tool over the previous conversations: a search.", async () => {
    expect(await turns_lacking_the_tool(conversation_history_search_tool_name)).toEqual([]);
  });

  test("The read-only tools over the previous conversations are silent in chat: their results reach Otis only.", async () => {
    const previous_conversation_id = await store_a_previous_conversation();
    model_harness.state.scripted_rounds = [
      {
        tool_uses: [
          {
            tool_use_id: "toolu_overview",
            tool_name: conversation_history_overview_tool_name,
            input: { uncapped: false },
          },
          {
            tool_use_id: "toolu_read",
            tool_name: conversation_history_read_tool_name,
            input: { conversation_id: previous_conversation_id, uncapped: false },
          },
          {
            tool_use_id: "toolu_search",
            tool_name: conversation_history_search_tool_name,
            input: { query: "anything", mode: "phrase", case_sensitive: false, uncapped: false },
          },
        ],
      },
      { text: scripted_closing_reply },
    ];
    const previous_conversation_before = await read_conversation_by_id(previous_conversation_id);
    const captured_turn = await send_first_prompt(intent_labels.discuss);
    const conversation_page = await open_conversation_page_with_reply_shown();
    const previous_conversation_after = await read_conversation_by_id(previous_conversation_id);
    expect({
      chat_blocks: reply_blocks_of(conversation_page),
      results_delivered_to_otis: tool_result_ids_delivered_in(captured_turn.messages_seen_by_model[1] ?? []),
      previous_conversation_untouched:
        JSON.stringify(previous_conversation_after) === JSON.stringify(previous_conversation_before),
    }).toEqual({
      chat_blocks: [scripted_closing_reply],
      results_delivered_to_otis: ["toolu_overview", "toolu_read", "toolu_search"],
      previous_conversation_untouched: true,
    });
  });

  test("The `talked_about` conversation keeps the shelf.", async () => {
    const previous_conversation_id = await store_a_previous_conversation();
    model_harness.state.scripted_rounds = [
      {
        tool_uses: [
          {
            tool_use_id: "toolu_sort",
            tool_name: conversation_history_sort_tool_name,
            input: {
              conversation_id: previous_conversation_id,
              title: "Boiling water",
              summary: "A question about boiling points.",
              category_name: "Science",
            },
          },
        ],
      },
      { text: scripted_closing_reply },
    ];
    await send_first_prompt(intent_labels.talked_about);
    const filed_conversation = await read_conversation_by_id(previous_conversation_id);
    const categories = await read_all_categories();
    expect({
      title: filed_conversation?.title,
      summary: filed_conversation?.summary,
      category_name: categories.find((category) => category.category_id === filed_conversation?.category_id)?.name,
    }).toEqual({
      title: "Boiling water",
      summary: "A question about boiling points.",
      category_name: "Science",
    });
  });
});
