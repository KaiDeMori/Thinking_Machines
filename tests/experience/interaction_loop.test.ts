import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  drive_tool_loop,
  run_otis_tool_turn,
  type Tool_dispatch,
  type Tool_result_payload,
} from "@src/anthropic/anthropic_client_seam";
import type {
  Message,
  Message_create_params,
  Message_param,
  Tool_result_block_param,
  Tool_use_block,
} from "@src/anthropic/anthropic_types";
import type { Navigate } from "@src/app_router";
import {
  conversation_history_overview_tool_name,
  conversation_history_read_tool_bundle,
  conversation_history_read_tool_name,
  conversation_history_search_tool_name,
} from "@src/conversation_history/conversation_history_read_tools";
import {
  conversation_history_move_tool_name,
  conversation_history_rename_category_tool_name,
  conversation_history_sort_tool_name,
} from "@src/conversation_history/conversation_history_write_tools";
import { registered_conversation_turn, start_conversation_turn } from "@src/otis/conversation_turn";
import { wrap_on_screen } from "@src/otis/on_screen";
import { read_otis_manual_tool_name } from "@src/otis/otis_manual_tool";
import {
  available_intents,
  find_intent_by_id,
  otis_character_layer,
  otis_chat_legend_layer,
  otis_notebook_stance_layer,
  type Available_intent,
  type Intent_id,
} from "@src/otis/otis_prose_layers";
import { create_ruse_generator_dispatch, ruse_generator_tool_name } from "@src/otis/ruse_generator_tool";
import { render_entries_to_person } from "@src/otis/tool_entry_registry";
import { create_turn_write_set } from "@src/otis/turn_write_set";
import { begin_new_conversation_session } from "@src/pages/conversation_session";
import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { render_home_page } from "@src/pages/home_page";
import {
  clear_active_conversation_id,
  read_active_conversation_id,
} from "@src/storage/active_conversation_id_store";
import { create_category } from "@src/storage/conversation_category_store";
import {
  delete_conversation,
  read_all_conversations,
  read_conversation_by_id,
  sort_conversation,
  type Stored_conversation,
} from "@src/storage/conversation_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { read_tool_results_for_turns, to_stored_tool_results } from "@src/storage/tool_result_store";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...original, run_otis_tool_turn: vi.fn() };
});

// The development build waits five seconds before it commits a turn, and the test runner is a development build.
vi.mock("@src/dev/artificial_thinking_delay", () => ({
  apply_artificial_thinking_delay: async (): Promise<void> => {},
}));

const run_otis_tool_turn_mock = vi.mocked(run_otis_tool_turn);

const long_test_timeout_milliseconds = 30_000;
const test_API_key = "sk-ant-api03-test-key";
const default_user_prompt = "A first prompt typed by the test";
const default_reply_text = "A scripted reply";
const own_words = "Words the person chose without any help";
const send_button_label = "Send";

// Written out, not read from the UI strings, because the label of each button is what the tests check.
const intent_labels = {
  learn_about: "What do you want to learn about?",
  interests: "What interests you?",
  on_your_mind: "What is currently on your mind?",
  discuss: "What do you want to discuss?",
  soundscape: "How about music?",
  talked_about: "What have we talked about?",
  help_with_this_place: "Need help with this place?",
} satisfies Record<Intent_id, string>;

const intent_ids_of_available_intents: Intent_id[] = [
  "learn_about",
  "interests",
  "on_your_mind",
  "discuss",
  "soundscape",
  "help_with_this_place",
];

const history_read_tool_names = [
  conversation_history_overview_tool_name,
  conversation_history_read_tool_name,
  conversation_history_search_tool_name,
];

const history_write_tool_names = [
  conversation_history_sort_tool_name,
  conversation_history_move_tool_name,
  conversation_history_rename_category_tool_name,
];

const tides_prompt = "A question about tides";
const tides_reply = "A scripted reply about tides";
const tides_title = "Tide notes";
const tides_summary = "Summary of the tide talk";
const lanterns_prompt = "A question about lanterns";
const lanterns_reply = "A scripted reply about lanterns";
const shelf_category_name = "Water and light";

const correct_statement = "A statement the test declares correct";
const almost_true_statement = "ALMOST_TRUE_STATEMENT_MARKER";
const planted_flaw = "PLANTED_FLAW_MARKER";

const manual_file_path = resolve(process.cwd(), "documentation", "Otis_Manual.md");

const intent_files = import.meta.glob<string>("../../otis/intents/*.intent.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

const model_requests: Message_create_params[] = [];
let model_message_count = 0;

beforeEach(() => {
  // A new factory drops every database the previous test wrote.
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  document.body.replaceChildren();
  model_requests.length = 0;
  run_otis_tool_turn_mock.mockReset();
});

function model_message(parts: { stop_reason: Message["stop_reason"]; content: Message["content"] }): Message {
  model_message_count += 1;
  return {
    id: `scripted_message_${model_message_count}`,
    type: "message",
    role: "assistant",
    model: "claude-opus-5",
    container: null,
    content: parts.content,
    context_management: null,
    diagnostics: null,
    stop_details: null,
    stop_reason: parts.stop_reason,
    stop_sequence: null,
    usage: {
      cache_creation: null,
      cache_creation_input_tokens: null,
      cache_read_input_tokens: null,
      fallback_credit: null,
      inference_geo: null,
      input_tokens: 0,
      iterations: null,
      output_tokens: 0,
      output_tokens_details: null,
      server_tool_use: null,
      service_tier: null,
      speed: null,
    },
  };
}

function end_turn_message(reply_text: string): Message {
  return model_message({ stop_reason: "end_turn", content: [{ type: "text", text: reply_text, citations: null }] });
}

function tool_use_message(calls: { name: string; input: unknown }[]): Message {
  return model_message({
    stop_reason: "tool_use",
    content: calls.map((call, index) => ({
      type: "tool_use" as const,
      id: `scripted_tool_use_${index + 1}`,
      name: call.name,
      input: call.input,
    })),
  });
}

function tool_use_block(name: string, input: unknown): Tool_use_block {
  return { type: "tool_use", id: `tool_use_of_${name}`, name, input };
}

function intent_of(intent_id: Intent_id): Available_intent {
  const intent = find_intent_by_id(intent_id);
  if (!intent) throw new Error(`No intent has the id "${intent_id}".`);
  return intent;
}

interface Model_turn_script {
  model_messages?: Message[];
  inside_the_turn?: (dispatch: Tool_dispatch) => Promise<void>;
}

function script_next_model_turn(script: Model_turn_script = {}): void {
  run_otis_tool_turn_mock.mockImplementationOnce(async (...call_arguments) => {
    const [, request, dispatch] = call_arguments;
    model_requests.push(request);
    await script.inside_the_turn?.(dispatch);
    const remaining_messages = [...(script.model_messages ?? [end_turn_message(default_reply_text)])];
    return drive_tool_loop(
      async () => {
        const next_message = remaining_messages.shift();
        if (!next_message) throw new Error("The script holds no further model message.");
        return next_message;
      },
      request.messages,
      dispatch,
    );
  });
}

interface Completed_turn {
  conversation_id: string;
  request: Message_create_params;
}

async function run_turn(parts: {
  intent_id: Intent_id;
  user_prompt?: string;
  script?: Model_turn_script;
}): Promise<Completed_turn> {
  const intent = intent_of(parts.intent_id);
  const session = begin_new_conversation_session(intent);
  await session.persist_if_needed();
  const conversation_id = session.get_conversation_id();
  script_next_model_turn(parts.script);
  start_conversation_turn({
    api_key: test_API_key,
    conversation_id,
    intent,
    user_prompt: parts.user_prompt ?? default_user_prompt,
    documents: [],
  });
  const registered_turn = registered_conversation_turn(conversation_id);
  if (!registered_turn) throw new Error("The turn was not registered.");
  const result = await registered_turn.result;
  if (result.kind !== "reply_ready") throw new Error(`The turn ended as ${JSON.stringify(result)}.`);
  const request = model_requests.at(-1);
  if (!request) throw new Error("No request reached the model.");
  return { conversation_id, request };
}

async function requests_of_a_turn_per_intent(): Promise<Map<Intent_id, Message_create_params>> {
  const requests = new Map<Intent_id, Message_create_params>();
  for (const intent of available_intents) {
    const { request } = await run_turn({ intent_id: intent.intent_id });
    requests.set(intent.intent_id, request);
  }
  return requests;
}

async function payload_of_tool_called_during_turn(parts: {
  intent_id: Intent_id;
  tool_name: string;
  input: unknown;
}): Promise<{ payload: Tool_result_payload; active_conversation_id: string }> {
  const payloads: Tool_result_payload[] = [];
  const { conversation_id } = await run_turn({
    intent_id: parts.intent_id,
    script: {
      inside_the_turn: async (dispatch) => {
        payloads.push(await dispatch(tool_use_block(parts.tool_name, parts.input)));
      },
    },
  });
  const payload = payloads[0];
  if (!payload) throw new Error(`The tool "${parts.tool_name}" was not called.`);
  return { payload, active_conversation_id: conversation_id };
}

interface Seeded_shelf {
  tides_conversation_id: string;
  lanterns_conversation_id: string;
}

async function seed_two_previous_conversations(): Promise<Seeded_shelf> {
  const tides = await run_turn({
    intent_id: "discuss",
    user_prompt: tides_prompt,
    script: { model_messages: [end_turn_message(tides_reply)] },
  });
  const lanterns = await run_turn({
    intent_id: "discuss",
    user_prompt: lanterns_prompt,
    script: { model_messages: [end_turn_message(lanterns_reply)] },
  });
  const category = await create_category(shelf_category_name);
  await sort_conversation(tides.conversation_id, {
    title: tides_title,
    summary: tides_summary,
    category_id: category.category_id,
  });
  return { tides_conversation_id: tides.conversation_id, lanterns_conversation_id: lanterns.conversation_id };
}

// The Home button clears the active conversation id, so a person who reaches the start page has the stored conversation in IndexedDB alone.
async function store_a_conversation(): Promise<string> {
  const session = begin_new_conversation_session(intent_of("discuss"));
  await session.persist_if_needed();
  clear_active_conversation_id();
  return session.get_conversation_id();
}

function tool_names_of(request: Message_create_params): string[] {
  return (request.tools ?? []).flatMap((tool) => ("name" in tool ? [tool.name] : []));
}

function system_text_of(request: Message_create_params): string {
  const system = request.system;
  if (system === undefined) return "";
  if (typeof system === "string") return system;
  return system.map((block) => block.text).join("\n\n");
}

function tool_result_blocks_of(messages: Message_param[]): Tool_result_block_param[] {
  return messages.flatMap((message) =>
    Array.isArray(message.content)
      ? message.content.filter((block): block is Tool_result_block_param => block.type === "tool_result")
      : [],
  );
}

function mount_point_in_document(): HTMLElement {
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  return mount_point;
}

function buttons_outside_the_prompt_box(page: HTMLElement): HTMLButtonElement[] {
  return Array.from(page.querySelectorAll("button")).filter((button) => button.closest(".prompt-box") === null);
}

function label_of(button: HTMLButtonElement): string {
  return (button.textContent ?? "").trim();
}

function labels_of(page: HTMLElement): string[] {
  return buttons_outside_the_prompt_box(page).map(label_of);
}

function labels_of_intents(intent_ids: Intent_id[]): string[] {
  return intent_ids.map((intent_id) => intent_labels[intent_id]);
}

function without_consecutive_repeats(values: number[]): number[] {
  return values.filter((value, index) => index === 0 || value !== values[index - 1]);
}

function prompt_box_of(page: HTMLElement): HTMLElement {
  const prompt_box = page.querySelector<HTMLElement>(".prompt-box");
  if (!prompt_box) throw new Error("The page holds no prompt box.");
  return prompt_box;
}

function click_button_labelled(parent: HTMLElement, label: string): void {
  const button = Array.from(parent.querySelectorAll("button")).find((candidate) => label_of(candidate) === label);
  if (!button) throw new Error(`No button is labelled "${label}".`);
  button.click();
}

function type_into_prompt_box(page: HTMLElement, text: string): void {
  const textarea = prompt_box_of(page).querySelector("textarea");
  if (!textarea) throw new Error("The prompt box holds no textarea.");
  textarea.value = text;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

// A button is the signal that the page has finished deciding what to offer.
async function render_start_page_and_wait_for_buttons(navigate: Navigate = vi.fn<Navigate>()): Promise<HTMLElement> {
  const start_page = mount_point_in_document();
  render_conversation_start_page(start_page, navigate);
  await vi.waitFor(() => expect(buttons_outside_the_prompt_box(start_page).length).toBeGreaterThan(0));
  return start_page;
}

// The page navigates right after it starts the turn, so this is the one moment at which the registered turn is certain to exist.
function navigate_following_started_turns(): { navigate: Navigate; followed_turns: Promise<unknown>[] } {
  const followed_turns: Promise<unknown>[] = [];
  const navigate = vi.fn<Navigate>(() => {
    const active_conversation_id = read_active_conversation_id();
    const registered_turn = active_conversation_id === null ? null : registered_conversation_turn(active_conversation_id);
    if (registered_turn) followed_turns.push(registered_turn.result);
  });
  return { navigate, followed_turns };
}

async function request_sent_after_choosing(intent_id: Intent_id): Promise<Message_create_params> {
  const { navigate, followed_turns } = navigate_following_started_turns();
  const start_page = await render_start_page_and_wait_for_buttons(navigate);
  script_next_model_turn();
  click_button_labelled(start_page, intent_labels[intent_id]);
  type_into_prompt_box(start_page, own_words);
  click_button_labelled(prompt_box_of(start_page), send_button_label);
  await vi.waitFor(() => expect(followed_turns).toHaveLength(1));
  await Promise.all(followed_turns);
  const request = model_requests.at(-1);
  if (!request) throw new Error("No request reached the model.");
  return request;
}

async function wait_for_stored_conversations(expected_count: number): Promise<Stored_conversation[]> {
  return vi.waitFor(async () => {
    const conversations = await read_all_conversations();
    expect(conversations).toHaveLength(expected_count);
    return conversations;
  });
}

// The conversation record is created when the first words are typed, and it records the selected intent.
async function intent_stored_after_choosing(label: string): Promise<string> {
  const start_page = await render_start_page_and_wait_for_buttons();
  click_button_labelled(start_page, label);
  type_into_prompt_box(start_page, own_words);
  const [conversation] = await wait_for_stored_conversations(1);
  return conversation.intent_id;
}

function intent_file_texts_by_intent_id(): Map<string, string> {
  return new Map(
    Object.entries(intent_files).map(([path, text]) => [
      path.slice(path.lastIndexOf("/") + 1).replace(/\.intent\.md$/, ""),
      text,
    ]),
  );
}

async function ruse_round(): Promise<{ text_for_otis: string; blocks_shown_to_the_person: string[] }> {
  const dispatch = create_ruse_generator_dispatch(test_API_key, async () => ({
    status: "ok",
    record: { faulty_statement: almost_true_statement, altered_fact: planted_flaw, sources: [] },
  }));
  const payload = await dispatch(tool_use_block(ruse_generator_tool_name, { correct_statement }));
  if (!("entry" in payload)) throw new Error("The ruse generator returned no entry.");
  const stored_results = to_stored_tool_results("ruse_turn", [
    { tool_use_id: "tool_use_of_ruse", tool_name: ruse_generator_tool_name, result: payload.entry },
  ]);
  return { text_for_otis: payload.text, blocks_shown_to_the_person: render_entries_to_person(stored_results) };
}

describe("The intent buttons", () => {
  test("A new conversation begins with a small choice of intents, offered as fixed options.", async () => {
    const start_page = await render_start_page_and_wait_for_buttons();
    const offered_labels = labels_of(start_page);
    const expected_labels = labels_of_intents(intent_ids_of_available_intents);
    const free_text_fields_outside_the_prompt_box = Array.from(start_page.querySelectorAll("textarea, input")).filter(
      (field) => field.closest(".prompt-box") === null,
    ).length;

    expect({
      offered_labels_of_the_available_intents: offered_labels.filter((label) => expected_labels.includes(label)).sort(),
      free_text_fields_outside_the_prompt_box,
    }).toEqual({
      offered_labels_of_the_available_intents: [...expected_labels].sort(),
      free_text_fields_outside_the_prompt_box: 0,
    });
  });

  test("The person picks the intent on Home.", async () => {
    const home_page = mount_point_in_document();
    render_home_page(home_page, vi.fn<Navigate>());
    await vi.waitFor(() => expect(home_page.querySelector("h1")).not.toBeNull());
    const labels_on_home = labels_of(home_page);
    const expected_labels = labels_of_intents(intent_ids_of_available_intents);

    expect(expected_labels.filter((label) => labels_on_home.includes(label))).toEqual(expected_labels);
  });

  test("The intent button \"What do you want to learn about?\" is the intent `learn_about`.", async () => {
    expect(await intent_stored_after_choosing(intent_labels.learn_about)).toBe("learn_about");
  });

  test("The intent button \"What interests you?\" is the intent `interests`.", async () => {
    expect(await intent_stored_after_choosing(intent_labels.interests)).toBe("interests");
  });

  test("The intent button \"What is currently on your mind?\" is the intent `on_your_mind`.", async () => {
    expect(await intent_stored_after_choosing(intent_labels.on_your_mind)).toBe("on_your_mind");
  });

  test("The intent button \"What do you want to discuss?\" is the intent `discuss`.", async () => {
    expect(await intent_stored_after_choosing(intent_labels.discuss)).toBe("discuss");
  });

  test("The intent \"How about music?\" (`soundscape`) is the one deliberate topic among the intents.", async () => {
    expect(await intent_stored_after_choosing(intent_labels.soundscape)).toBe("soundscape");
  });

  test("The intent \"Need help with this place?\" (`help_with_this_place`) is the one intent whose topic is the app itself rather than something to think about.", async () => {
    expect(await intent_stored_after_choosing(intent_labels.help_with_this_place)).toBe("help_with_this_place");
  });

  test(
    "On every turn, including the turn of `help_with_this_place`, Otis carries `read_otis_manual`.",
    async () => {
      const requests = await requests_of_a_turn_per_intent();
      const intents_without_the_manual_tool = [...requests]
        .filter(([, request]) => !tool_names_of(request).includes(read_otis_manual_tool_name))
        .map(([intent_id]) => intent_id);

      expect({
        turn_of_help_with_this_place_checked: requests.has("help_with_this_place"),
        intents_without_the_manual_tool,
      }).toEqual({ turn_of_help_with_this_place_checked: true, intents_without_the_manual_tool: [] });
    },
    long_test_timeout_milliseconds,
  );

  test("The tool `read_otis_manual` returns the whole manual.", async () => {
    // Read from disk, not imported, so the comparison does not pass through the module under test.
    const manual_text = readFileSync(manual_file_path, "utf8");
    const { payload } = await payload_of_tool_called_during_turn({
      intent_id: "help_with_this_place",
      tool_name: read_otis_manual_tool_name,
      input: {},
    });

    expect({
      is_error: payload.is_error,
      manual_file_is_not_empty: manual_text.length > 0,
      text_is_the_whole_manual_file: payload.text === manual_text,
    }).toEqual({ is_error: false, manual_file_is_not_empty: true, text_is_the_whole_manual_file: true });
  });

  test("The intents `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, and `help_with_this_place` are `available_intents`.", () => {
    const available_intent_ids = available_intents.map((intent) => intent.intent_id);

    expect(intent_ids_of_available_intents.filter((intent_id) => !available_intent_ids.includes(intent_id))).toEqual([]);
  });

  test("Clicking an intent button selects that intent.", async () => {
    const start_page = await render_start_page_and_wait_for_buttons();
    click_button_labelled(start_page, intent_labels.interests);
    click_button_labelled(start_page, intent_labels.discuss);
    const selected_labels = buttons_outside_the_prompt_box(start_page)
      .filter((button) => button.classList.contains("selected"))
      .map(label_of);
    type_into_prompt_box(start_page, own_words);
    const [conversation] = await wait_for_stored_conversations(1);

    expect({ selected_labels, intent_of_the_started_conversation: conversation.intent_id }).toEqual({
      selected_labels: [intent_labels.discuss],
      intent_of_the_started_conversation: "discuss",
    });
  });

  test(
    "When an intent is selected, its intent file becomes the intent layer of the system prompt",
    async () => {
      write_stored_api_key(test_API_key);
      await store_a_conversation();
      const file_texts = intent_file_texts_by_intent_id();
      const intent_ids_of_files_in_the_prompt = (system_text: string): string[] =>
        [...file_texts]
          .filter(([, text]) => text.trim().length > 0 && system_text.includes(text.trim()))
          .map(([intent_id]) => intent_id)
          .sort();
      const files_in_the_prompt_by_intent: Record<string, string[]> = {};
      const expected_files_by_intent: Record<string, string[]> = {};
      for (const intent of available_intents) {
        const request = await request_sent_after_choosing(intent.intent_id);
        files_in_the_prompt_by_intent[intent.intent_id] = intent_ids_of_files_in_the_prompt(system_text_of(request));
        expected_files_by_intent[intent.intent_id] = [intent.intent_id];
      }

      expect(files_in_the_prompt_by_intent).toEqual(expected_files_by_intent);
    },
    long_test_timeout_milliseconds,
  );

  test("The intent \"What have we talked about?\" (`talked_about`) shows once at least one conversation is stored.", async () => {
    const start_page_without_conversation = await render_start_page_and_wait_for_buttons();
    const shown_without_a_stored_conversation = labels_of(start_page_without_conversation).includes(intent_labels.talked_about);
    await store_a_conversation();
    const start_page_with_conversation = await render_start_page_and_wait_for_buttons();
    const shown_with_a_stored_conversation = labels_of(start_page_with_conversation).includes(intent_labels.talked_about);

    expect({ shown_without_a_stored_conversation, shown_with_a_stored_conversation }).toEqual({
      shown_without_a_stored_conversation: false,
      shown_with_a_stored_conversation: true,
    });
  });

  test("Whether at least one conversation is stored is checked fresh on every render of the page.", async () => {
    const conversation_id = await store_a_conversation();
    const first_render = await render_start_page_and_wait_for_buttons();
    const shown_while_a_conversation_is_stored = labels_of(first_render).includes(intent_labels.talked_about);
    await delete_conversation(conversation_id);
    const second_render = await render_start_page_and_wait_for_buttons();
    const shown_after_the_conversation_is_deleted = labels_of(second_render).includes(intent_labels.talked_about);

    expect({ shown_while_a_conversation_is_stored, shown_after_the_conversation_is_deleted }).toEqual({
      shown_while_a_conversation_is_stored: true,
      shown_after_the_conversation_is_deleted: false,
    });
  });

  test("The check for stored conversations is asynchronous", async () => {
    await store_a_conversation();
    const start_page = mount_point_in_document();
    render_conversation_start_page(start_page, vi.fn<Navigate>());
    const shown_right_after_the_render_call = labels_of(start_page).includes(intent_labels.talked_about);
    await vi.waitFor(() => expect(buttons_outside_the_prompt_box(start_page).length).toBeGreaterThan(0));
    const shown_once_the_check_has_settled = labels_of(start_page).includes(intent_labels.talked_about);

    expect({ shown_right_after_the_render_call, shown_once_the_check_has_settled }).toEqual({
      shown_right_after_the_render_call: false,
      shown_once_the_check_has_settled: true,
    });
  });

  test("The page awaits the check for stored conversations before it renders any button", async () => {
    await store_a_conversation();
    const start_page = mount_point_in_document();
    const button_counts_seen_by_the_observer: number[] = [];
    const observer = new MutationObserver(() => {
      button_counts_seen_by_the_observer.push(buttons_outside_the_prompt_box(start_page).length);
    });
    observer.observe(start_page, { childList: true, subtree: true });
    render_conversation_start_page(start_page, vi.fn<Navigate>());
    const buttons_right_after_the_render_call = buttons_outside_the_prompt_box(start_page).length;
    await vi.waitFor(() => expect(buttons_outside_the_prompt_box(start_page).length).toBeGreaterThan(0));
    observer.disconnect();
    const buttons_once_the_check_has_settled = buttons_outside_the_prompt_box(start_page).length;

    expect({
      buttons_right_after_the_render_call,
      button_counts_that_added_buttons: without_consecutive_repeats(
        button_counts_seen_by_the_observer.filter((count) => count > 0),
      ),
    }).toEqual({
      buttons_right_after_the_render_call: 0,
      button_counts_that_added_buttons: [buttons_once_the_check_has_settled],
    });
  });
});

describe("The human initiates", () => {
  test("After the intent is chosen, the person writes the first prompt to Otis in their own words.", async () => {
    write_stored_api_key(test_API_key);
    const { navigate, followed_turns } = navigate_following_started_turns();
    const start_page = await render_start_page_and_wait_for_buttons(navigate);
    script_next_model_turn();

    const prompt_box_hidden_before_the_choice = prompt_box_of(start_page).hidden;
    click_button_labelled(start_page, intent_labels.discuss);
    const prompt_box_hidden_after_the_choice = prompt_box_of(start_page).hidden;
    type_into_prompt_box(start_page, own_words);
    click_button_labelled(prompt_box_of(start_page), send_button_label);
    await vi.waitFor(() => expect(followed_turns).toHaveLength(1));
    await Promise.all(followed_turns);

    expect({
      prompt_box_hidden_before_the_choice,
      prompt_box_hidden_after_the_choice,
      last_message_sent_to_otis: model_requests.at(-1)?.messages.at(-1),
    }).toEqual({
      prompt_box_hidden_before_the_choice: true,
      prompt_box_hidden_after_the_choice: false,
      last_message_sent_to_otis: { role: "user", content: own_words },
    });
  });
});

describe("Thinking with the person", () => {
  test(
    "The prose layers, which ask Otis for the behaviour in this chapter (\"The Socratic method\" and \"Escape hatches\"), are composed into the turn",
    async () => {
      const requests = await requests_of_a_turn_per_intent();
      const intents_without_the_layers_composed_in_order = [...requests]
        .filter(([intent_id, request]) => {
          const composed_layers = [
            otis_character_layer,
            otis_chat_legend_layer,
            intent_of(intent_id).intent_layer,
            otis_notebook_stance_layer,
          ]
            .map((layer) => layer.trim())
            .join("\n\n");
          return !system_text_of(request).startsWith(composed_layers);
        })
        .map(([intent_id]) => intent_id);

      expect({ intents_checked: [...requests.keys()], intents_without_the_layers_composed_in_order }).toEqual({
        intents_checked: available_intents.map((intent) => intent.intent_id),
        intents_without_the_layers_composed_in_order: [],
      });
    },
    long_test_timeout_milliseconds,
  );
});

describe("Ruse rounds", () => {
  test("In a ruse round, Otis presents an almost-true statement.", async () => {
    const { text_for_otis, blocks_shown_to_the_person } = await ruse_round();

    expect({
      blocks_shown_to_the_person,
      statement_put_on_screen_for_otis: text_for_otis.includes(wrap_on_screen(almost_true_statement)),
    }).toEqual({ blocks_shown_to_the_person: [almost_true_statement], statement_put_on_screen_for_otis: true });
  });

  test("In a ruse round, the person hunts for the one planted flaw of the almost-true statement.", async () => {
    const { blocks_shown_to_the_person } = await ruse_round();

    expect({
      blocks_shown_to_the_person: blocks_shown_to_the_person.length,
      blocks_naming_the_planted_flaw: blocks_shown_to_the_person.filter((block) => block.includes(planted_flaw)).length,
    }).toEqual({ blocks_shown_to_the_person: 1, blocks_naming_the_planted_flaw: 0 });
  });
});

describe("Looking back — the conversation history", () => {
  test(
    "Every conversation turn carries read-only tools over the previous conversations.",
    async () => {
      const requests = await requests_of_a_turn_per_intent();
      const intents_missing_a_history_read_tool = [...requests]
        .filter(([, request]) => history_read_tool_names.some((tool_name) => !tool_names_of(request).includes(tool_name)))
        .map(([intent_id]) => intent_id);

      const [active_conversation, previous_conversation] = await wait_for_stored_conversations(requests.size);
      const stored_conversations_before_the_read_tools = JSON.stringify(await read_all_conversations());
      const write_set = create_turn_write_set();
      const dispatch = conversation_history_read_tool_bundle(active_conversation.conversation_id, write_set).dispatch;
      if (!dispatch) throw new Error("The history read bundle has no dispatch.");
      await dispatch(tool_use_block(conversation_history_overview_tool_name, { uncapped: false }));
      await dispatch(
        tool_use_block(conversation_history_read_tool_name, {
          conversation_id: previous_conversation.conversation_id,
          uncapped: false,
        }),
      );
      await dispatch(
        tool_use_block(conversation_history_search_tool_name, {
          query: default_reply_text,
          mode: "phrase",
          case_sensitive: false,
          uncapped: false,
        }),
      );
      const stored_conversations_after_the_read_tools = JSON.stringify(await read_all_conversations());

      expect({
        intents_checked: [...requests.keys()],
        intents_missing_a_history_read_tool,
        writes_staged_by_the_read_tools: write_set.staged_steps().length,
        stored_conversations_changed_by_the_read_tools:
          stored_conversations_after_the_read_tools !== stored_conversations_before_the_read_tools,
      }).toEqual({
        intents_checked: available_intents.map((intent) => intent.intent_id),
        intents_missing_a_history_read_tool: [],
        writes_staged_by_the_read_tools: 0,
        stored_conversations_changed_by_the_read_tools: false,
      });
    },
    long_test_timeout_milliseconds,
  );

  test("One of these tools gives the overview of the shelf.", async () => {
    const shelf = await seed_two_previous_conversations();
    const { payload, active_conversation_id } = await payload_of_tool_called_during_turn({
      intent_id: "discuss",
      tool_name: conversation_history_overview_tool_name,
      input: { uncapped: true },
    });

    expect({
      is_error: payload.is_error,
      every_previous_conversation_listed: [shelf.tides_conversation_id, shelf.lanterns_conversation_id].every((id) =>
        payload.text.includes(id),
      ),
      category_listed: payload.text.includes(shelf_category_name),
      title_and_summary_listed: payload.text.includes(tides_title) && payload.text.includes(tides_summary),
      active_conversation_listed: payload.text.includes(active_conversation_id),
    }).toEqual({
      is_error: false,
      every_previous_conversation_listed: true,
      category_listed: true,
      title_and_summary_listed: true,
      active_conversation_listed: false,
    });
  });

  test("One of these tools gives one previous conversation with its transcript.", async () => {
    const shelf = await seed_two_previous_conversations();
    const { payload } = await payload_of_tool_called_during_turn({
      intent_id: "discuss",
      tool_name: conversation_history_read_tool_name,
      input: { conversation_id: shelf.tides_conversation_id, uncapped: true },
    });

    expect({
      is_error: payload.is_error,
      prompt_in_the_transcript: payload.text.includes(tides_prompt),
      reply_in_the_transcript: payload.text.includes(tides_reply),
      other_conversation_in_the_transcript: payload.text.includes(lanterns_prompt),
    }).toEqual({
      is_error: false,
      prompt_in_the_transcript: true,
      reply_in_the_transcript: true,
      other_conversation_in_the_transcript: false,
    });
  });

  test("One of these tools is a search.", async () => {
    const shelf = await seed_two_previous_conversations();
    const { payload } = await payload_of_tool_called_during_turn({
      intent_id: "discuss",
      tool_name: conversation_history_search_tool_name,
      input: { query: "tides", mode: "phrase", case_sensitive: false, uncapped: true },
    });

    expect({
      is_error: payload.is_error,
      names_the_conversation_that_matches: payload.text.includes(shelf.tides_conversation_id),
      names_the_conversation_that_does_not_match: payload.text.includes(shelf.lanterns_conversation_id),
    }).toEqual({
      is_error: false,
      names_the_conversation_that_matches: true,
      names_the_conversation_that_does_not_match: false,
    });
  });

  test("The tools are silent in chat: their results reach Otis only.", async () => {
    const shelf = await seed_two_previous_conversations();
    const { conversation_id } = await run_turn({
      intent_id: "discuss",
      script: {
        model_messages: [
          tool_use_message([
            { name: conversation_history_overview_tool_name, input: { uncapped: false } },
            { name: conversation_history_read_tool_name, input: { conversation_id: shelf.tides_conversation_id, uncapped: false } },
            {
              name: conversation_history_search_tool_name,
              input: { query: "tides", mode: "phrase", case_sensitive: false, uncapped: false },
            },
          ]),
          end_turn_message(default_reply_text),
        ],
      },
    });
    const conversation = await read_conversation_by_id(conversation_id);
    const turn = conversation?.turns[0];
    if (!turn) throw new Error("The conversation holds no turn.");
    const stored_rows = (await read_tool_results_for_turns([turn.turn_id])).get(turn.turn_id) ?? [];

    expect({
      tool_results_with_text_that_reached_otis: tool_result_blocks_of(turn.messages).filter(
        (block) => typeof block.content === "string" && block.content.length > 0,
      ).length,
      stored_tool_result_rows: stored_rows.length,
      blocks_shown_in_chat: render_entries_to_person(stored_rows),
    }).toEqual({ tool_results_with_text_that_reached_otis: 3, stored_tool_result_rows: 0, blocks_shown_in_chat: [] });
  });

  test(
    "The \"What have we talked about?\" (`talked_about`) conversation is where the shelf is kept.",
    async () => {
      const requests = await requests_of_a_turn_per_intent();
      const intents_carrying_a_history_write_tool = [...requests]
        .filter(([, request]) => history_write_tool_names.some((tool_name) => tool_names_of(request).includes(tool_name)))
        .map(([intent_id]) => intent_id);

      expect(intents_carrying_a_history_write_tool).toEqual(["talked_about"]);
    },
    long_test_timeout_milliseconds,
  );
});
