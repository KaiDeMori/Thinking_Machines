import "fake-indexeddb/auto";
import Anthropic from "@anthropic-ai/sdk";
import type { Mock } from "vitest";
import {
  drive_tool_loop,
  type Otis_reply_outcome,
  type Text_tool_result,
  type Tool_call_entry,
  type Tool_dispatch,
} from "@src/anthropic/anthropic_client_seam";
import { auxiliary_model } from "@src/anthropic/anthropic_models";
import type { Message, Message_create_params, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { call_model, Call_model_options } from "@src/anthropic/call_model";
import type { Navigate } from "@src/app_router";
import { render_abbreviated_transcript } from "@src/conversation_history/abbreviated_transcript";
import { render_conversation_history_overview } from "@src/conversation_history/conversation_history_overview";
import {
  conversation_history_overview_tool_name,
  conversation_history_read_tool_bundle,
  conversation_history_read_tool_name,
  conversation_history_read_tools,
  conversation_history_search_tool_name,
  create_conversation_history_read_dispatch,
  evaluate_conversation_history_read_tool,
  excerpt_radius,
  excerpts_per_conversation,
  read_tool_reply_head_length,
  search_modes,
  search_result_cap,
  type Search_mode,
} from "@src/conversation_history/conversation_history_read_tools";
import {
  read_conversation_history_snapshot,
  type Conversation_history_snapshot,
} from "@src/conversation_history/conversation_history_snapshot";
import {
  conversation_history_move_tool_name,
  conversation_history_rename_category_tool_name,
  conversation_history_sort_tool_name,
  conversation_history_write_tool_bundle,
  conversation_history_write_tools,
  create_conversation_history_write_dispatch,
  evaluate_conversation_history_write_tool,
  type Conversation_history_write_effect,
} from "@src/conversation_history/conversation_history_write_tools";
import {
  build_shelf_regions,
  first_prompt_line_of,
  max_first_prompt_line_length,
} from "@src/conversation_history/shelf";
import {
  open_sort_conversation_dialog,
  type Sort_conversation_dialog_options,
  type Sort_conversation_dialog_result,
  type Sort_dialog_proposal_outcome,
} from "@src/conversation_history/sort_conversation_dialog";
import {
  run_sort_conversation_flow,
  type Sort_conversation_flow_result,
} from "@src/conversation_history/sort_conversation_flow";
import {
  build_sort_proposal_context,
  build_sort_proposal_instruction,
  proposal_reply_head_length,
  request_sort_proposal,
  sort_proposal_instruction_keys,
} from "@src/conversation_history/sort_proposal";
import { install_submit_shortcuts } from "@src/input_shortcuts";
import { current_UI_strings, UI_strings_for_locale } from "@src/localisation/current_UI_strings";
import {
  registered_conversation_turn,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { notebook_tools } from "@src/otis/notebook_tools";
import { read_otis_manual_tool_name } from "@src/otis/otis_manual_tool";
import {
  available_intents,
  find_intent_by_id,
  otis_character_layer,
  otis_chat_legend_layer,
  otis_notebook_stance_layer,
  type Intent_id,
} from "@src/otis/otis_prose_layers";
import { person_information_write_tool_name } from "@src/otis/person_information_tool";
import { read_realm_tool_name } from "@src/otis/realm_tools";
import { build_recall_context } from "@src/otis/recall_context";
import { render_recall_message } from "@src/otis/recall_message";
import { ruse_generator_tool_name } from "@src/otis/ruse_generator_tool";
import { compose_tool_bundles } from "@src/otis/tool_composition";
import { render_entries_to_person, tool_entry_registry } from "@src/otis/tool_entry_registry";
import { create_turn_write_set, type Turn_write_set } from "@src/otis/turn_write_set";
import { render_conversation_page } from "@src/pages/conversation_page";
import { render_home_page } from "@src/pages/home_page";
import { render_meet_otis_step } from "@src/pages/onboarding/meet_otis_step";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import {
  build_category_record,
  create_category,
  find_category_by_name,
  put_category_step,
  read_all_categories,
  rename_category,
  type Stored_conversation_category,
} from "@src/storage/conversation_category_store";
import {
  create_conversation,
  delete_conversation,
  mark_turn_revealed,
  move_conversations,
  read_conversation_by_id,
  sort_conversation,
  type Sort_fields,
  type Stored_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { conversation_categories_store_name, conversations_store_name, tool_results_store_name } from "@src/storage/indexed_db";
import { write_notebook_page } from "@src/storage/notebook_store";
import { write_person_information } from "@src/storage/person_information_store";
import { write_language } from "@src/storage/preference_store";
import { count_records, run_storage_transaction_steps } from "@src/storage/seam/database_seam";
import { read_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";
import { read_tool_results_for_turns, type Stored_tool_result } from "@src/storage/tool_result_store";
import { fixed_action_slot } from "@src/ui/fixed_actions";

// The model client and the tool turn of a conversation are replaced by doubles that answer with each test's own data, and the diagnostics entry of a tool call is only observed.
const stubs = vi.hoisted(() => ({
  create_message: vi.fn(),
  run_tool_turn: vi.fn(),
  log_tool_call: vi.fn(),
}));

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => ({
  ...(await import_original<typeof import("@src/anthropic/anthropic_client_seam")>()),
  create_anthropic_client: () => ({ beta: { messages: { create: stubs.create_message } } }),
  run_otis_tool_turn: stubs.run_tool_turn,
}));

vi.mock("@src/diagnostics/file_log", async (import_original) => ({
  ...(await import_original<typeof import("@src/diagnostics/file_log")>()),
  log_tool_call: stubs.log_tool_call,
}));

// In a development build the delay is a real five-second wait before each reply is stored, and no behaviour here depends on it.
vi.mock("@src/dev/artificial_thinking_delay", () => ({ apply_artificial_thinking_delay: async () => {} }));

type Call_model = typeof call_model;

const test_API_key = "sk-ant-test-key";
const captured_requests: Message_create_params[] = [];

function reset_storage(): void {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
}

beforeAll(() => {
  install_submit_shortcuts();
});

beforeEach(() => {
  reset_storage();
  stubs.create_message.mockReset();
  stubs.run_tool_turn.mockReset();
  stubs.log_tool_call.mockReset();
  captured_requests.length = 0;
  stub_tool_turn(async () => reply_ready_outcome("A stubbed reply."));
  fixed_action_slot("top_right").replaceChildren();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const element of document.querySelectorAll("dialog, [data-test-root]")) element.remove();
});

function required<Value>(value: Value | null | undefined, description: string): Value {
  if (value === null || value === undefined) throw new Error(`Expected ${description} to exist.`);
  return value;
}

// Local noon of a January day in 2025: the same calendar day in every time zone, and no daylight-saving change in between.
function local_time(day: number, minute = 0): string {
  return new Date(2025, 0, day, 12, minute).toISOString();
}

// Only Date is faked, so the storage layer keeps its real scheduling while a writer stamps the time the test chooses.
async function at_time<Result>(iso_time: string, action: () => Promise<Result>): Promise<Result> {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(iso_time) });
  try {
    return await action();
  } finally {
    vi.useRealTimers();
  }
}

function create_mount_point(): HTMLElement {
  const mount_point = document.createElement("div");
  mount_point.dataset.testRoot = "";
  document.body.append(mount_point);
  return mount_point;
}

function build_turn(parts: {
  user_prompt: string;
  reply?: string | undefined;
  created_at?: string | undefined;
  turn_id?: string | undefined;
}): Stored_turn {
  const turn_id = parts.turn_id ?? crypto.randomUUID();
  return {
    turn_id,
    intent_id: "discuss",
    user_prompt: parts.user_prompt,
    turn_status: "complete",
    created_at: parts.created_at ?? local_time(1),
    messages: [
      { role: "user", content: parts.user_prompt },
      { role: "assistant", content: [{ type: "text", text: parts.reply ?? "" }] },
    ],
    message_id: `message_${turn_id}`,
  };
}

interface Conversation_parts {
  conversation_id?: string;
  intent_id?: string;
  created_at?: string;
  turns?: Stored_turn[];
  title?: string;
  summary?: string;
  category_id?: string;
}

function build_conversation(parts: Conversation_parts = {}): Stored_conversation {
  const conversation: Stored_conversation = {
    conversation_id: parts.conversation_id ?? crypto.randomUUID(),
    intent_id: parts.intent_id ?? "discuss",
    created_at: parts.created_at ?? local_time(1),
    conversation_opening: { role: "user", content: "opening" },
    turns: parts.turns ?? [],
  };
  if (parts.title !== undefined) conversation.title = parts.title;
  if (parts.summary !== undefined) conversation.summary = parts.summary;
  if (parts.category_id !== undefined) conversation.category_id = parts.category_id;
  return conversation;
}

function build_category(parts: {
  name: string;
  category_id?: string;
  created_at?: string;
}): Stored_conversation_category {
  return {
    category_id: parts.category_id ?? crypto.randomUUID(),
    name: parts.name,
    created_at: parts.created_at ?? local_time(1),
  };
}

function snapshot_of(parts: {
  conversations: Stored_conversation[];
  categories?: Stored_conversation_category[];
  active_conversation_id?: string;
}): Conversation_history_snapshot {
  return {
    conversations: parts.conversations,
    categories: parts.categories ?? [],
    active_conversation_id: parts.active_conversation_id ?? "active_conversation",
  };
}

async function seed_category(parts: {
  name: string;
  created_at?: string;
  category_id?: string;
}): Promise<Stored_conversation_category> {
  const category: Stored_conversation_category = {
    ...build_category_record(parts.name),
    ...(parts.category_id === undefined ? {} : { category_id: parts.category_id }),
    created_at: parts.created_at ?? local_time(1),
  };
  await run_storage_transaction_steps({
    store_names: [conversation_categories_store_name],
    steps: [put_category_step(category)],
  });
  return category;
}

interface Seeded_exchange {
  user_prompt: string;
  reply?: string | undefined;
  created_at?: string | undefined;
}

// Every stored record is written by the app's own writers; the clock is set only to make the creation order of the records the test's choice.
async function seed_conversation(parts: {
  created_at: string;
  conversation_id?: string;
  intent_id?: string;
  exchanges?: Seeded_exchange[];
  sorted?: Sort_fields;
}): Promise<Stored_conversation> {
  const conversation_id = parts.conversation_id ?? crypto.randomUUID();
  await at_time(parts.created_at, () =>
    create_conversation({
      conversation_id,
      intent_id: parts.intent_id ?? "discuss",
      conversation_opening: { role: "user", content: "opening" },
    }),
  );
  for (const exchange of parts.exchanges ?? []) {
    await commit_conversation_turn({
      conversation_id,
      turn: build_turn({
        user_prompt: exchange.user_prompt,
        reply: exchange.reply,
        created_at: exchange.created_at ?? parts.created_at,
      }),
      tool_results: [],
      staged_steps: [],
    });
  }
  if (parts.sorted) await sort_conversation(conversation_id, parts.sorted);
  return required(await read_conversation_by_id(conversation_id), "the seeded conversation");
}

function seed_filed_conversation(
  category: Stored_conversation_category,
  parts: { title: string; day: number; summary?: string; conversation_id?: string },
): Promise<Stored_conversation> {
  return seed_conversation({
    created_at: local_time(parts.day),
    ...(parts.conversation_id === undefined ? {} : { conversation_id: parts.conversation_id }),
    sorted: { title: parts.title, summary: parts.summary ?? "", category_id: category.category_id },
  });
}

async function write_transactions_during(
  action: () => Promise<unknown>,
): Promise<Array<{ store_names: string[]; mode: string | undefined }>> {
  const transaction_spy = vi.spyOn(IDBDatabase.prototype, "transaction");
  try {
    await action();
    return transaction_spy.mock.calls.map(([store_names, mode]) => ({
      store_names: (typeof store_names === "string" ? [store_names] : [...store_names]).sort(),
      mode,
    }));
  } finally {
    transaction_spy.mockRestore();
  }
}

function tool_use_of(name: string, input: Record<string, unknown>): Tool_use_block {
  return { type: "tool_use", id: `tool_use_of_${name}`, name, input } as Tool_use_block;
}

function reply_ready_outcome(reply_text: string): Otis_reply_outcome {
  return {
    status: "reply_ready",
    reply_text,
    entries: [],
    messages: [{ role: "assistant", content: [{ type: "text", text: reply_text }] }],
    message_id: `message_${crypto.randomUUID()}`,
  };
}

interface Tool_turn_call {
  request: Message_create_params;
  dispatch: Tool_dispatch;
}

function stub_tool_turn(behaviour: (call: Tool_turn_call) => Promise<Otis_reply_outcome>): void {
  stubs.run_tool_turn.mockImplementation(async (...call_arguments: unknown[]) => {
    const call = { request: call_arguments[1] as Message_create_params, dispatch: call_arguments[2] as Tool_dispatch };
    captured_requests.push(call.request);
    return behaviour(call);
  });
}

// The stub carries only the fields the code under test reads.
function build_message(parts: { content: unknown[]; stop_reason: string }): Message {
  return {
    id: `message_${crypto.randomUUID()}`,
    type: "message",
    role: "assistant",
    model: "stub-model",
    content: parts.content,
    stop_reason: parts.stop_reason,
    stop_sequence: null,
  } as unknown as Message;
}

function end_turn_message(text: string): Message {
  return build_message({ content: [{ type: "text", text }], stop_reason: "end_turn" });
}

function proposal_message(proposal: { title: string; summary: string; category: string }): Message {
  return end_turn_message(JSON.stringify(proposal));
}

function scripted_tool_turn(
  call: Tool_turn_call,
  tool_uses: Tool_use_block[],
  closing_text: string,
): Promise<Otis_reply_outcome> {
  const scripted = [build_message({ content: tool_uses, stop_reason: "tool_use" }), end_turn_message(closing_text)];
  let round = 0;
  return drive_tool_loop(
    async () => {
      const message = required(scripted[round], "a scripted message");
      round += 1;
      return message;
    },
    call.request.messages,
    call.dispatch,
  );
}

function tool_names_of(request: Message_create_params): string[] {
  return (request.tools ?? []).flatMap((tool) => ("name" in tool ? [tool.name] : []));
}

async function run_turn(parts: {
  conversation_id: string;
  intent_id: Intent_id;
  user_prompt?: string;
}): Promise<Conversation_turn_result> {
  start_conversation_turn({
    api_key: test_API_key,
    conversation_id: parts.conversation_id,
    intent: required(find_intent_by_id(parts.intent_id), `the intent ${parts.intent_id}`),
    user_prompt: parts.user_prompt ?? "A question for the stub.",
    documents: [],
  });
  return required(registered_conversation_turn(parts.conversation_id), "the registered turn").result;
}

// A turn that fails before the model is asked would leave the previous request on record, so it fails loudly here.
async function tool_names_of_a_turn(parts: { conversation_id: string; intent_id: Intent_id }): Promise<string[]> {
  const requests_before = captured_requests.length;
  const result = await run_turn(parts);
  if (result.kind !== "reply_ready" || captured_requests.length !== requests_before + 1) {
    throw new Error(`The turn did not reach the model: ${JSON.stringify(result)}`);
  }
  return tool_names_of(last_request());
}

// Commits what the tools staged the way a turn that ends in a reply does.
async function commit_staged_writes(write_set: Turn_write_set, active_conversation_id: string): Promise<void> {
  await commit_conversation_turn({
    conversation_id: active_conversation_id,
    turn: build_turn({ user_prompt: "The turn that carries the staged writes." }),
    tool_results: [],
    staged_steps: write_set.staged_steps(),
  });
}

function overview_of(snapshot: Conversation_history_snapshot, uncapped = false): Text_tool_result {
  return evaluate_conversation_history_read_tool(
    snapshot,
    tool_use_of(conversation_history_overview_tool_name, { uncapped }),
  );
}

function read_of(snapshot: Conversation_history_snapshot, conversation_id: string, uncapped = false): Text_tool_result {
  return evaluate_conversation_history_read_tool(
    snapshot,
    tool_use_of(conversation_history_read_tool_name, { conversation_id, uncapped }),
  );
}

function search_of(
  snapshot: Conversation_history_snapshot,
  input: { query: string; mode?: Search_mode; case_sensitive?: boolean; uncapped?: boolean },
): Text_tool_result {
  return evaluate_conversation_history_read_tool(
    snapshot,
    tool_use_of(conversation_history_search_tool_name, {
      query: input.query,
      mode: input.mode ?? "phrase",
      case_sensitive: input.case_sensitive ?? false,
      uncapped: input.uncapped ?? false,
    }),
  );
}

function conversation_ids_in(text: string): string[] {
  return [...text.matchAll(/conversation_id: ([^\s·)]+)/g)].map((match) => required(match[1], "an id"));
}

function hit_heads_of(search_text: string): string[] {
  return search_text.split("\n").filter((line) => line.startsWith("- ["));
}

function excerpt_labels_of(search_text: string): string[] {
  return search_text.split("\n").flatMap((line) => {
    const match = /^ {2}(Title|Summary|Turn \d+, (?:Person|Otis)): /.exec(line);
    return match ? [required(match[1], "a label")] : [];
  });
}

function prompt_excerpts_of(search_text: string): string[] {
  return search_text.split("\n").flatMap((line) => {
    const match = /^ {2}Turn \d+, Person: (.*)$/.exec(line);
    return match ? [required(match[1], "an excerpt")] : [];
  });
}

function frame_line_of(result: Text_tool_result): string {
  return result.text.split("\n")[0] ?? "";
}

function title_line_of(read_result: Text_tool_result): string {
  return read_result.text.split("\n").find((line) => line.startsWith("Title")) ?? "";
}

function last_request(): Message_create_params {
  return required(captured_requests[captured_requests.length - 1], "the last request");
}

const read_tool_names = conversation_history_read_tools.map((tool) => tool.name);
const write_tool_names = conversation_history_write_tools.map((tool) => tool.name);

function evaluate_write(snapshot: Conversation_history_snapshot, name: string, input: Record<string, unknown>) {
  return evaluate_conversation_history_write_tool(snapshot, tool_use_of(name, input));
}

function tokens_by_position(text: string, tokens: readonly string[]): string[] {
  return tokens
    .map((token) => ({ token, position: text.indexOf(token) }))
    .filter(({ position }) => position >= 0)
    .sort((first, second) => first.position - second.position)
    .map(({ token }) => token);
}

function longest_run_of(text: string, character: string): number {
  const runs = text.match(new RegExp(`${character}+`, "g")) ?? [];
  return Math.max(0, ...runs.map((run) => run.length));
}

function labelled_control<Control extends HTMLElement>(
  root: ParentNode,
  label_text: string,
  control_type: abstract new () => Control,
): Control {
  const label = required(
    [...root.querySelectorAll("label")].find((candidate) => candidate.textContent === label_text),
    `the label ${label_text}`,
  );
  const control = required(label.ownerDocument.getElementById(label.htmlFor), `the control of ${label_text}`);
  if (!(control instanceof control_type)) throw new Error(`The control of ${label_text} has an unexpected type.`);
  return control;
}

function labelled_button(root: ParentNode, label_text: string): HTMLButtonElement {
  return required(
    [...root.querySelectorAll("button")].find((candidate) => candidate.textContent === label_text),
    `the button ${label_text}`,
  );
}

function selected_option_text(select: HTMLSelectElement): string {
  return select.selectedOptions[0]?.textContent ?? "";
}

interface Dialog_handle {
  dialog: HTMLDialogElement;
  title_input: HTMLInputElement;
  summary_input: HTMLTextAreaElement;
  category_select: HTMLSelectElement;
  name_input: HTMLInputElement;
  name_field: HTMLElement;
  cancel_button: HTMLButtonElement;
  propose_again_button: HTMLButtonElement;
  sort_button: HTMLButtonElement;
  state_line: HTMLElement;
}

function never_answered(): Promise<Sort_dialog_proposal_outcome> {
  return new Promise(() => {});
}

function describe_dialog(): Dialog_handle {
  const dialog = required(document.querySelector("dialog"), "the taxonomy dialog");
  const name_input = labelled_control(dialog, "Name", HTMLInputElement);
  return {
    dialog,
    title_input: labelled_control(dialog, "Title", HTMLInputElement),
    summary_input: labelled_control(dialog, "Summary", HTMLTextAreaElement),
    category_select: labelled_control(dialog, "Category", HTMLSelectElement),
    name_input,
    name_field: required(name_input.parentElement, "the field of the name"),
    cancel_button: labelled_button(dialog, "Cancel"),
    propose_again_button: labelled_button(dialog, "Propose again"),
    sort_button: labelled_button(dialog, "Sort conversation"),
    state_line: required(dialog.querySelector("p"), "the state line"),
  };
}

function open_dialog(
  options: Partial<Sort_conversation_dialog_options> = {},
): Dialog_handle & { result: Promise<Sort_conversation_dialog_result> } {
  const result = open_sort_conversation_dialog({
    categories: options.categories ?? [],
    initial_values: options.initial_values ?? null,
    request_proposal: options.request_proposal ?? never_answered,
  });
  return { ...describe_dialog(), result };
}

function choose_new_category(handle: Dialog_handle): void {
  const last_option = required(handle.category_select.options[handle.category_select.options.length - 1], "the last option");
  handle.category_select.value = last_option.value;
  handle.category_select.dispatchEvent(new Event("change", { bubbles: true }));
}

function choose_category(handle: Dialog_handle, category_id: string): void {
  handle.category_select.value = category_id;
  handle.category_select.dispatchEvent(new Event("change", { bubbles: true }));
}

// Longer than the default of one second, because a page or a flow reads the storage several times before it shows anything.
function waiting_for<Result>(check: () => Result | Promise<Result>): Promise<Result> {
  return vi.waitFor(check, { timeout: 4000 });
}

function waiting_for_enabled_fields(handle: Dialog_handle): Promise<void> {
  return waiting_for(() => {
    if (handle.title_input.disabled) throw new Error("The fields are still disabled.");
  });
}

function settle_pending_work(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 50));
}

interface Started_flow {
  finished: Promise<Sort_conversation_flow_result>;
  handle: Dialog_handle;
}

async function start_sort_flow(conversation_id: string): Promise<Started_flow> {
  const finished = run_sort_conversation_flow(conversation_id);
  const handle = await waiting_for(() => describe_dialog());
  return { finished, handle };
}

async function cancel_flow(flow: Started_flow): Promise<void> {
  flow.handle.cancel_button.click();
  await flow.finished;
}

// Without a stored API key no proposal is requested, so the person types the fields in.
async function sort_through_the_flow(
  conversation_id: string,
  typed: { title: string; summary?: string; new_category_name: string },
): Promise<Sort_conversation_flow_result> {
  const flow = await start_sort_flow(conversation_id);
  await waiting_for_enabled_fields(flow.handle);
  flow.handle.title_input.value = typed.title;
  flow.handle.summary_input.value = typed.summary ?? "";
  flow.handle.name_input.value = typed.new_category_name;
  flow.handle.sort_button.click();
  return flow.finished;
}

async function show_conversation_page(conversation_id: string): Promise<{
  mount_point: HTMLElement;
  navigate: Mock<Navigate>;
  sort_button: HTMLButtonElement;
}> {
  set_active_conversation_id(conversation_id);
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_conversation_page(mount_point, navigate);
  const sort_button = await waiting_for(() => {
    const button = [...fixed_action_slot("top_right").querySelectorAll("button")].find(
      (candidate) => candidate.textContent === "Sort conversation",
    );
    if (!button || button.hidden || mount_point.querySelector("h1") === null) {
      throw new Error("The Conversation page is not ready.");
    }
    return button;
  });
  return { mount_point, navigate, sort_button };
}

interface Shelf_category_header_view {
  kind: "category_header";
  name: string;
  count_text: string;
  folded: boolean;
}

interface Shelf_unsorted_heading_view {
  kind: "unsorted_heading";
  text: string;
}

interface Shelf_row_view {
  kind: "row";
  date_text: string;
  title_text: string;
  tooltip: string;
  hidden: boolean;
  ends_in_delete_control: boolean;
}

type Shelf_entry_view = Shelf_category_header_view | Shelf_unsorted_heading_view | Shelf_row_view;

function read_shelf(mount_point: HTMLElement): Shelf_entry_view[] {
  const shelf = required(mount_point.querySelector(".home-shelf"), "the shelf");
  return [...shelf.children].map((child): Shelf_entry_view => {
    if (child.matches(".home-shelf__category-name")) {
      return {
        kind: "category_header",
        name: child.children[1]?.textContent ?? "",
        count_text: child.querySelector(".home-shelf__count")?.textContent ?? "",
        folded: child.hasAttribute("data-folded"),
      };
    }
    if (child.matches(".home-shelf__unsorted-heading")) {
      return { kind: "unsorted_heading", text: child.textContent ?? "" };
    }
    if (child.matches(".home-shelf__row")) {
      return {
        kind: "row",
        date_text: child.querySelector(".home-shelf__date")?.textContent ?? "",
        title_text: child.querySelector(".home-shelf__title")?.textContent ?? "",
        tooltip: child.querySelector<HTMLElement>(".home-shelf__entry")?.title ?? "",
        hidden: Boolean((child as HTMLElement).hidden),
        ends_in_delete_control: child.lastElementChild?.classList.contains("home-shelf__delete") ?? false,
      };
    }
    throw new Error(`Unexpected child of the shelf: ${child.outerHTML}`);
  });
}

function rows_of(entries: Shelf_entry_view[]): Shelf_row_view[] {
  return entries.filter((entry): entry is Shelf_row_view => entry.kind === "row");
}

function headers_of(entries: Shelf_entry_view[]): Shelf_category_header_view[] {
  return entries.filter((entry): entry is Shelf_category_header_view => entry.kind === "category_header");
}

function outline_of(entries: Shelf_entry_view[]): string[] {
  return entries.map((entry) => {
    switch (entry.kind) {
      case "category_header":
        return `category: ${entry.name}`;
      case "unsorted_heading":
        return `heading: ${entry.text}`;
      case "row":
        return `row: ${entry.title_text}`;
    }
  });
}

async function show_home(): Promise<{ mount_point: HTMLElement; navigate: Mock<Navigate> }> {
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_home_page(mount_point, navigate);
  await waiting_for(() => {
    read_shelf(mount_point);
  });
  return { mount_point, navigate };
}

function click_category_header(mount_point: HTMLElement, category_name: string): void {
  const header = required(
    [...mount_point.querySelectorAll<HTMLElement>(".home-shelf__category-name")].find(
      (candidate) => candidate.children[1]?.textContent === category_name,
    ),
    `the header of ${category_name}`,
  );
  header.click();
}

function delete_control_of_row(mount_point: HTMLElement, row_title: string): HTMLButtonElement {
  const row = required(
    [...mount_point.querySelectorAll(".home-shelf__row")].find(
      (candidate) => candidate.querySelector(".home-shelf__title")?.textContent === row_title,
    ),
    `the row ${row_title}`,
  );
  return required(row.querySelector<HTMLButtonElement>(".home-shelf__delete"), `the delete control of ${row_title}`);
}

describe("The data", () => {
  test("A stored conversation carries, beside its turns, the four taxonomy fields: `title`, `summary`, `category_id` and `sorted_at`.", async () => {
    const category = await seed_category({ name: "Physics" });
    const stored = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "Why is the sky blue?", reply: "Scattering." }],
      sorted: { title: "Sky colour", summary: "Rayleigh scattering.", category_id: category.category_id },
    });

    expect({
      turn_count: stored.turns.length,
      title: stored.title,
      summary: stored.summary,
      category_id: stored.category_id,
      sorted_at_is_text: typeof stored.sorted_at === "string",
    }).toEqual({
      turn_count: 1,
      title: "Sky colour",
      summary: "Rayleigh scattering.",
      category_id: category.category_id,
      sorted_at_is_text: true,
    });
  });

  test("`sort_conversation` writes the four taxonomy fields together.", async () => {
    const first_category = await seed_category({ name: "Physics", created_at: local_time(1) });
    const second_category = await seed_category({ name: "Biology", created_at: local_time(2) });
    const conversation = await seed_filed_conversation(first_category, {
      title: "First title",
      day: 3,
      summary: "First summary.",
    });

    await at_time(local_time(10), () =>
      sort_conversation(conversation.conversation_id, {
        title: "Second title",
        summary: "Second summary.",
        category_id: second_category.category_id,
      }),
    );

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the sorted conversation");
    expect({
      title: stored.title,
      summary: stored.summary,
      category_id: stored.category_id,
      sorted_at: stored.sorted_at,
    }).toEqual({
      title: "Second title",
      summary: "Second summary.",
      category_id: second_category.category_id,
      sorted_at: local_time(10),
    });
  });

  test("`summary` may be empty.", async () => {
    const category = await seed_category({ name: "Physics" });
    const stored = await seed_filed_conversation(category, { title: "A title", day: 2, summary: "" });

    expect({ title: stored.title, summary: stored.summary }).toEqual({ title: "A title", summary: "" });
  });

  test("`category_id` is present exactly while the conversation has a category.", async () => {
    const category = await seed_category({ name: "Physics" });
    const unsorted = await seed_conversation({ created_at: local_time(2) });
    const sorted = await seed_filed_conversation(category, { title: "A title", day: 3 });

    expect({
      unsorted_has_category_id: "category_id" in unsorted,
      sorted_has_category_id: "category_id" in sorted,
    }).toEqual({ unsorted_has_category_id: false, sorted_has_category_id: true });
  });

  test("`sorted_at` is the time the conversation was last taxonomized.", async () => {
    const category = await seed_category({ name: "Physics" });
    const conversation = await seed_conversation({ created_at: local_time(2) });
    const fields = { title: "A title", summary: "", category_id: category.category_id };

    await at_time(local_time(10), () => sort_conversation(conversation.conversation_id, fields));
    await at_time(local_time(20), () => sort_conversation(conversation.conversation_id, fields));

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the sorted conversation");
    expect(stored.sorted_at).toBe(local_time(20));
  });

  test("The person's words are stored once, as the `user_prompt` of the turn that carries them.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });
    const prompt = "A distinctive sentence from the person.";

    await run_turn({ conversation_id: conversation.conversation_id, intent_id: "discuss", user_prompt: prompt });

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the conversation");
    // The transcript of a turn is the verbatim wire exchange and carries the prompt as sent, so it is set aside: the question is whether any other field holds a copy.
    const record_without_transcripts = JSON.stringify({
      ...stored,
      turns: stored.turns.map((turn) => ({ ...turn, messages: [] })),
    });
    expect({
      stored_prompt: stored.turns[0]?.user_prompt,
      copies: record_without_transcripts.split(prompt).length - 1,
    }).toEqual({ stored_prompt: prompt, copies: 1 });
  });

  test("Nothing derived from a prompt is stored beside the `user_prompt`.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });

    await run_turn({ conversation_id: conversation.conversation_id, intent_id: "discuss" });

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the conversation");
    expect({
      conversation_keys: Object.keys(stored).sort(),
      turn_keys: Object.keys(required(stored.turns[0], "the stored turn")).sort(),
    }).toEqual({
      conversation_keys: ["conversation_id", "conversation_opening", "created_at", "intent_id", "turns"],
      turn_keys: ["created_at", "intent_id", "message_id", "messages", "turn_id", "turn_status", "user_prompt"],
    });
  });

  test("The first prompt line is computed on demand.", () => {
    const stored = build_conversation({ turns: [build_turn({ user_prompt: "First words" })] });
    const line_before = first_prompt_line_of(stored);
    const line_after = first_prompt_line_of({ ...stored, turns: [build_turn({ user_prompt: "Different words" })] });

    expect([line_before, line_after]).toEqual(["First words", "Different words"]);
  });

  test("The first prompt line is the first non-empty line of the first prompt with its whitespace collapsed.", () => {
    const conversation = build_conversation({
      turns: [build_turn({ user_prompt: "\n  \n   Why   is\tthe sky   blue?  \nA second line." })],
    });

    expect(first_prompt_line_of(conversation)).toBe("Why is the sky blue?");
  });

  test("The first prompt line is capped against a pasted document.", () => {
    const pasted_document_line = "x".repeat(max_first_prompt_line_length * 4);
    const line = first_prompt_line_of(build_conversation({ turns: [build_turn({ user_prompt: pasted_document_line })] }));

    expect({
      keeps_the_cap_length: line.includes("x".repeat(max_first_prompt_line_length)),
      keeps_more: line.includes("x".repeat(max_first_prompt_line_length + 1)),
    }).toEqual({ keeps_the_cap_length: true, keeps_more: false });
  });

  test("A conversation category is `category_id`, `name` and `created_at`: one level, no nesting, no description.", async () => {
    const created = await create_category("Physics");
    const [stored] = await read_all_categories();

    expect({
      created_keys: Object.keys(created).sort(),
      stored_keys: Object.keys(required(stored, "the stored category")).sort(),
    }).toEqual({
      created_keys: ["category_id", "created_at", "name"],
      stored_keys: ["category_id", "created_at", "name"],
    });
  });

  test("Category names are unique under the matching rule.", async () => {
    const other = await seed_category({ name: "Other", created_at: local_time(1) });
    const active = await seed_conversation({ created_at: local_time(20), intent_id: "talked_about" });
    const first = await seed_conversation({ created_at: local_time(2) });
    const second = await seed_conversation({ created_at: local_time(3) });
    const filing_turn = create_turn_write_set();
    const dispatch_filing = create_conversation_history_write_dispatch(active.conversation_id, filing_turn);
    await dispatch_filing(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: first.conversation_id,
        title: "One",
        summary: "",
        category_name: "Black Holes",
      }),
    );
    await dispatch_filing(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: second.conversation_id,
        title: "Two",
        summary: "",
        category_name: "  black   HOLES ",
      }),
    );
    await commit_staged_writes(filing_turn, active.conversation_id);

    const renaming_turn = create_turn_write_set();
    const rename = await create_conversation_history_write_dispatch(
      active.conversation_id,
      renaming_turn,
    )(
      tool_use_of(conversation_history_rename_category_tool_name, {
        category_name: other.name,
        new_name: "BLACK holes",
      }),
    );

    expect({
      category_names: (await read_all_categories()).map((category) => category.name).sort(),
      rename_is_error: rename.is_error,
    }).toEqual({ category_names: ["Black Holes", "Other"], rename_is_error: true });
  });

  test("The matching rule `find_category_by_name` trims a name, collapses its inner whitespace and compares it without regard to case.", () => {
    const categories = [build_category({ name: "Black Holes" }), build_category({ name: "Cooking" })];

    expect(find_category_by_name(categories, "  black   HOLES\t")?.name).toBe("Black Holes");
  });

  test("Every caller that takes a category name applies the matching rule.", async () => {
    const physics = build_category({ category_id: "category_physics", name: "Physics" });
    const variant = "  pHYSICS ";
    const typing = open_dialog({
      categories: [physics],
      initial_values: { title: "A title", summary: "", category_id: physics.category_id },
    });
    choose_new_category(typing);
    typing.name_input.value = variant;
    typing.sort_button.click();
    const typed_result = await typing.result;

    const proposing = open_dialog({
      categories: [physics],
      request_proposal: async () => ({
        status: "proposed",
        proposal: { title: "A title", summary: "", category: variant },
      }),
    });
    await waiting_for_enabled_fields(proposing);

    const snapshot = snapshot_of({
      conversations: [build_conversation({ conversation_id: "previous_conversation" })],
      categories: [physics],
    });
    const evaluate = (name: string, input: Record<string, unknown>) =>
      evaluate_conversation_history_write_tool(snapshot, tool_use_of(name, input));
    const target_kind_of = (effect: Conversation_history_write_effect): string =>
      effect.kind === "sort" || effect.kind === "move" ? effect.category.kind : effect.kind;
    const rename = evaluate(conversation_history_rename_category_tool_name, {
      category_name: variant,
      new_name: "Quantum",
    }).result;

    expect({
      name_field: typed_result.action === "sort" ? typed_result.category.kind : typed_result.action,
      returned_name: selected_option_text(proposing.category_select),
      sort_tool: target_kind_of(
        evaluate(conversation_history_sort_tool_name, {
          conversation_id: "previous_conversation",
          title: "A title",
          summary: "",
          category_name: variant,
        }).effect,
      ),
      move_tool: target_kind_of(
        evaluate(conversation_history_move_tool_name, {
          conversation_ids: ["previous_conversation"],
          category_name: variant,
        }).effect,
      ),
      rename_tool: rename.outcome === "ok" ? rename.record.previous_name : rename.detail,
    }).toEqual({
      name_field: "existing",
      returned_name: "Physics",
      sort_tool: "existing",
      move_tool: "existing",
      rename_tool: "Physics",
    });
  });

  test("The store writes the category name it is given, trimmed and collapsed.", async () => {
    await create_category("  Black   Holes ");
    const other = await create_category("Other");
    await rename_category(other.category_id, "\tDeep    Space ");

    expect((await read_all_categories()).map((category) => category.name).sort()).toEqual(["Black Holes", "Deep Space"]);
  });

  test("`sort_conversation` deletes the categories it emptied in the same transaction.", async () => {
    const kept = await seed_category({ name: "Kept", created_at: local_time(1) });
    const emptied = await seed_category({ name: "Emptied", created_at: local_time(2) });
    const conversation = await seed_filed_conversation(emptied, { title: "A title", day: 3 });

    const transactions = await write_transactions_during(() =>
      sort_conversation(conversation.conversation_id, {
        title: "A title",
        summary: "",
        category_id: kept.category_id,
      }),
    );

    expect({
      transactions,
      remaining_categories: (await read_all_categories()).map((category) => category.name),
    }).toEqual({
      transactions: [
        { store_names: [conversation_categories_store_name, conversations_store_name].sort(), mode: "readwrite" },
      ],
      remaining_categories: ["Kept"],
    });
  });

  test("`move_conversations` deletes the categories it emptied in the same transaction.", async () => {
    const kept = await seed_category({ name: "Kept", created_at: local_time(1) });
    const emptied = await seed_category({ name: "Emptied", created_at: local_time(2) });
    const conversation = await seed_filed_conversation(emptied, { title: "A title", day: 3 });

    const transactions = await write_transactions_during(() =>
      move_conversations([conversation.conversation_id], kept.category_id),
    );

    expect({
      transactions,
      remaining_categories: (await read_all_categories()).map((category) => category.name),
    }).toEqual({
      transactions: [
        { store_names: [conversation_categories_store_name, conversations_store_name].sort(), mode: "readwrite" },
      ],
      remaining_categories: ["Kept"],
    });
  });

  test("`delete_conversation` deletes the categories it emptied in the same transaction.", async () => {
    const emptied = await seed_category({ name: "Emptied", created_at: local_time(1) });
    const kept = await seed_category({ name: "Kept", created_at: local_time(2) });
    const doomed = await seed_filed_conversation(emptied, { title: "Doomed", day: 3 });
    await seed_filed_conversation(kept, { title: "Survivor", day: 4 });

    const transactions = await write_transactions_during(() => delete_conversation(doomed.conversation_id));

    expect({
      transactions,
      remaining_categories: (await read_all_categories()).map((category) => category.name),
    }).toEqual({
      transactions: [
        {
          store_names: [conversation_categories_store_name, conversations_store_name, tool_results_store_name].sort(),
          mode: "readwrite",
        },
      ],
      remaining_categories: ["Kept"],
    });
  });

  test("`delete_conversation` also removes the conversation's `tool_results` rows.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });
    const turn = build_turn({ user_prompt: "A question" });
    await commit_conversation_turn({
      conversation_id: conversation.conversation_id,
      turn,
      tool_results: [
        {
          turn_id: turn.turn_id,
          tool_use_id: "tool_use_one",
          tool_name: conversation_history_sort_tool_name,
          result: { outcome: "error", status: "stub", detail: "A stored result." },
        },
      ],
      staged_steps: [],
    });
    const rows_before = (await read_tool_results_for_turns([turn.turn_id])).get(turn.turn_id)?.length ?? 0;

    await delete_conversation(conversation.conversation_id);

    const rows_after = (await read_tool_results_for_turns([turn.turn_id])).get(turn.turn_id)?.length ?? 0;
    expect({ rows_before, rows_after }).toEqual({ rows_before: 1, rows_after: 0 });
  });

  test("The ids of the categories the person folded shut on Home are stored as a JSON entry, `otis_dio_folded_categories`.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    const cooking = await seed_category({ name: "Cooking", created_at: local_time(2) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_filed_conversation(cooking, { title: "Bread", day: 4 });
    const { mount_point } = await show_home();

    click_category_header(mount_point, "Physics");
    click_category_header(mount_point, "Cooking");

    expect(JSON.parse(localStorage.getItem("otis_dio_folded_categories") ?? "null")).toEqual([
      physics.category_id,
      cooking.category_id,
    ]);
  });

  test("A category is open on a fresh install.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_filed_conversation(physics, { title: "Tides", day: 4 });

    const { mount_point } = await show_home();

    const shelf = read_shelf(mount_point);
    expect({
      header_is_folded: headers_of(shelf).map((header) => header.folded),
      rows_are_hidden: rows_of(shelf).map((row) => row.hidden),
    }).toEqual({ header_is_folded: [false], rows_are_hidden: [false, false] });
  });

  test("Only the exceptions are stored in `otis_dio_folded_categories`.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    const cooking = await seed_category({ name: "Cooking", created_at: local_time(2) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_filed_conversation(cooking, { title: "Bread", day: 4 });
    const { mount_point } = await show_home();

    click_category_header(mount_point, "Physics");
    click_category_header(mount_point, "Cooking");
    click_category_header(mount_point, "Cooking");

    expect(JSON.parse(localStorage.getItem("otis_dio_folded_categories") ?? "null")).toEqual([physics.category_id]);
  });

  test("The entry `otis_dio_folded_categories` goes with the last of the stored ids.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    const { mount_point } = await show_home();

    click_category_header(mount_point, "Physics");
    click_category_header(mount_point, "Physics");

    expect(localStorage.getItem("otis_dio_folded_categories")).toBeNull();
  });
});

describe("The shelf", () => {
  test("The shelf has two regions: the categories region comes first, and the unsorted region is below it.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_conversation({ created_at: local_time(4), exchanges: [{ user_prompt: "Unsorted talk" }] });

    const { mount_point } = await show_home();

    expect(outline_of(read_shelf(mount_point))).toEqual([
      "category: Physics",
      "row: Orbits",
      "heading: Unsorted",
      "row: Unsorted talk",
    ]);
  });

  test("The categories region shows one header per category.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    const cooking = await seed_category({ name: "Cooking", created_at: local_time(2) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_filed_conversation(physics, { title: "Tides", day: 4 });
    await seed_filed_conversation(cooking, { title: "Bread", day: 5 });

    const { mount_point } = await show_home();

    expect(headers_of(read_shelf(mount_point))).toHaveLength(2);
  });

  test("A category header carries the category's name.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    const cooking = await seed_category({ name: "Cooking", created_at: local_time(2) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_filed_conversation(cooking, { title: "Bread", day: 4 });

    const { mount_point } = await show_home();

    expect(headers_of(read_shelf(mount_point)).map((header) => header.name)).toEqual(["Physics", "Cooking"]);
  });

  test("While a category is folded, its header carries its count of conversations.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_filed_conversation(physics, { title: "Tides", day: 4 });
    const { mount_point } = await show_home();

    click_category_header(mount_point, "Physics");

    expect(headers_of(read_shelf(mount_point)).map(({ folded, count_text }) => ({ folded, count_text }))).toEqual([
      { folded: true, count_text: "(2)" },
    ]);
  });

  test("Each category header is followed by the category's conversations, oldest first.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Newest", day: 7, conversation_id: "a_newest" });
    await seed_filed_conversation(physics, { title: "Oldest", day: 3, conversation_id: "z_oldest" });
    await seed_filed_conversation(physics, { title: "Middle", day: 5, conversation_id: "m_middle" });

    const { mount_point } = await show_home();

    expect(outline_of(read_shelf(mount_point))).toEqual([
      "category: Physics",
      "row: Oldest",
      "row: Middle",
      "row: Newest",
    ]);
  });

  test("The unsorted region shows the heading \"Unsorted\" over the unsorted conversations.", async () => {
    await seed_conversation({ created_at: local_time(2), exchanges: [{ user_prompt: "Unsorted talk" }] });

    const { mount_point } = await show_home();

    expect(outline_of(read_shelf(mount_point))).toEqual(["heading: Unsorted", "row: Unsorted talk"]);
  });

  test("The unsorted conversations are shown newest first.", async () => {
    await seed_conversation({ created_at: local_time(2), conversation_id: "z_first", exchanges: [{ user_prompt: "First" }] });
    await seed_conversation({ created_at: local_time(3), conversation_id: "m_second", exchanges: [{ user_prompt: "Second" }] });
    await seed_conversation({ created_at: local_time(4), conversation_id: "a_third", exchanges: [{ user_prompt: "Third" }] });

    const { mount_point } = await show_home();

    expect(outline_of(read_shelf(mount_point))).toEqual(["heading: Unsorted", "row: Third", "row: Second", "row: First"]);
  });

  test("The unsorted region is never folded.", async () => {
    await seed_conversation({ created_at: local_time(2), exchanges: [{ user_prompt: "First" }] });
    await seed_conversation({ created_at: local_time(3), exchanges: [{ user_prompt: "Second" }] });
    const { mount_point } = await show_home();

    required(mount_point.querySelector<HTMLElement>(".home-shelf__unsorted-heading"), "the unsorted heading").click();

    expect({
      hidden_rows: rows_of(read_shelf(mount_point)).filter((row) => row.hidden).length,
      folded_entry: localStorage.getItem("otis_dio_folded_categories"),
    }).toEqual({ hidden_rows: 0, folded_entry: null });
  });

  test("A region is absent when empty.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    const only_categories = outline_of(read_shelf((await show_home()).mount_point));

    reset_storage();
    await seed_conversation({ created_at: local_time(4), exchanges: [{ user_prompt: "Unsorted talk" }] });
    const only_unsorted = outline_of(read_shelf((await show_home()).mount_point));

    expect({ only_categories, only_unsorted }).toEqual({
      only_categories: ["category: Physics", "row: Orbits"],
      only_unsorted: ["heading: Unsorted", "row: Unsorted talk"],
    });
  });

  test("A category without conversations is not shown.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_category({ name: "Empty", created_at: local_time(2) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });

    const { mount_point } = await show_home();

    expect(outline_of(read_shelf(mount_point))).toEqual(["category: Physics", "row: Orbits"]);
  });

  test("A row shows the conversation's date.", async () => {
    await seed_conversation({
      created_at: local_time(5),
      exchanges: [{ user_prompt: "A question", created_at: local_time(9) }],
    });

    const { mount_point } = await show_home();

    const [row] = rows_of(read_shelf(mount_point));
    expect({
      shows_the_creation_day: required(row, "the row").date_text.includes("Jan 5, 2025"),
      shows_the_day_of_the_latest_turn: required(row, "the row").date_text.includes("Jan 9, 2025"),
    }).toEqual({ shows_the_creation_day: true, shows_the_day_of_the_latest_turn: false });
  });

  test("A row shows the conversation's shelf title.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Black holes", day: 3 });

    const { mount_point } = await show_home();

    expect(rows_of(read_shelf(mount_point)).map((row) => row.title_text)).toEqual(["Black holes"]);
  });

  test("The shelf title is the title if the conversation has one.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_conversation({
      created_at: local_time(3),
      exchanges: [{ user_prompt: "A first prompt that is not the title" }],
      sorted: { title: "The stored title", summary: "", category_id: physics.category_id },
    });

    const { mount_point } = await show_home();

    expect(rows_of(read_shelf(mount_point)).map((row) => row.title_text)).toEqual(["The stored title"]);
  });

  test("When the conversation has no title, the shelf title is its first prompt line.", async () => {
    await seed_conversation({
      created_at: local_time(3),
      exchanges: [{ user_prompt: "\n  The first   line\nThe second line" }],
    });

    const { mount_point } = await show_home();

    expect(rows_of(read_shelf(mount_point)).map((row) => row.title_text)).toEqual(["The first line"]);
  });

  test("When the conversation has neither a title nor a first prompt line, the shelf title is the intent's question.", async () => {
    await seed_conversation({ created_at: local_time(3), intent_id: "discuss" });

    const { mount_point } = await show_home();

    expect(rows_of(read_shelf(mount_point)).map((row) => row.title_text)).toEqual([
      current_UI_strings().conversation_start.intent_questions.discuss,
    ]);
  });

  test("When the conversation has no title, no first prompt line and no intent's question, the shelf title is \"Untitled conversation\".", async () => {
    await seed_conversation({ created_at: local_time(3), intent_id: "retired_intent" });

    const { mount_point } = await show_home();

    expect(rows_of(read_shelf(mount_point)).map((row) => row.title_text)).toEqual(["Untitled conversation"]);
  });

  test("The row's tooltip carries the whole title and the summary.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    const long_title = "A long title that a row has to cut ".repeat(8).trim();
    await seed_filed_conversation(physics, { title: long_title, day: 3, summary: "A summary of the talk." });

    const { mount_point } = await show_home();

    const [row] = rows_of(read_shelf(mount_point));
    expect(tokens_by_position(required(row, "the row").tooltip, [long_title, "A summary of the talk."])).toEqual([
      long_title,
      "A summary of the talk.",
    ]);
  });

  test("Positions follow creation order, and nothing reorders by activity.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    const first_filed = await seed_filed_conversation(physics, { title: "First filed", day: 3, conversation_id: "z_first" });
    await seed_filed_conversation(physics, { title: "Second filed", day: 4, conversation_id: "a_second" });
    const early_unsorted = await seed_conversation({
      created_at: local_time(5),
      conversation_id: "z_early",
      exchanges: [{ user_prompt: "Early unsorted" }],
    });
    await seed_conversation({
      created_at: local_time(6),
      conversation_id: "a_late",
      exchanges: [{ user_prompt: "Late unsorted" }],
    });

    await commit_conversation_turn({
      conversation_id: first_filed.conversation_id,
      turn: build_turn({ user_prompt: "More talk", created_at: local_time(20) }),
      tool_results: [],
      staged_steps: [],
    });
    await at_time(local_time(21), () =>
      sort_conversation(first_filed.conversation_id, {
        title: "First filed",
        summary: "",
        category_id: physics.category_id,
      }),
    );
    await commit_conversation_turn({
      conversation_id: early_unsorted.conversation_id,
      turn: build_turn({ user_prompt: "More unsorted talk", created_at: local_time(22) }),
      tool_results: [],
      staged_steps: [],
    });
    const { mount_point } = await show_home();

    expect(outline_of(read_shelf(mount_point))).toEqual([
      "category: Physics",
      "row: First filed",
      "row: Second filed",
      "heading: Unsorted",
      "row: Late unsorted",
      "row: Early unsorted",
    ]);
  });

  test("The grouping is the pure `build_shelf_regions`.", () => {
    const physics = build_category({ category_id: "physics", name: "Physics", created_at: local_time(1) });
    const cooking = build_category({ category_id: "cooking", name: "Cooking", created_at: local_time(2) });
    const conversations = Object.freeze([
      build_conversation({ conversation_id: "u2", created_at: local_time(6) }),
      build_conversation({ conversation_id: "p2", created_at: local_time(5), category_id: "physics" }),
      build_conversation({ conversation_id: "u1", created_at: local_time(3) }),
      build_conversation({ conversation_id: "c1", created_at: local_time(4), category_id: "cooking" }),
      build_conversation({ conversation_id: "p1", created_at: local_time(2), category_id: "physics" }),
    ]);

    const regions = build_shelf_regions(conversations, Object.freeze([cooking, physics]));

    expect({
      categories: regions.categories.map((group) => [
        group.category.category_id,
        group.conversations.map((conversation) => conversation.conversation_id),
      ]),
      unsorted: regions.unsorted.map((conversation) => conversation.conversation_id),
    }).toEqual({
      categories: [
        ["physics", ["p1", "p2"]],
        ["cooking", ["c1"]],
      ],
      unsorted: ["u2", "u1"],
    });
  });

  test("`build_shelf_regions` treats a conversation whose category is unknown as unsorted, so nothing is hidden.", () => {
    const regions = build_shelf_regions(
      [build_conversation({ conversation_id: "orphan", category_id: "no_such_category" })],
      [],
    );

    expect({
      category_groups: regions.categories.length,
      unsorted: regions.unsorted.map((conversation) => conversation.conversation_id),
    }).toEqual({ category_groups: 0, unsorted: ["orphan"] });
  });

  test("Every row ends in a delete control.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Orbits", day: 3 });
    await seed_filed_conversation(physics, { title: "Tides", day: 4 });
    await seed_conversation({ created_at: local_time(5), exchanges: [{ user_prompt: "Unsorted talk" }] });

    const { mount_point } = await show_home();

    expect(rows_of(read_shelf(mount_point)).map((row) => row.ends_in_delete_control)).toEqual([true, true, true]);
  });

  test("The native confirm of a row's delete control names the shelf title.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Black holes", day: 3 });
    const confirm_spy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { mount_point } = await show_home();

    delete_control_of_row(mount_point, "Black holes").click();

    expect(confirm_spy.mock.calls.map(([message]) => message)).toEqual([expect.stringContaining("Black holes")]);
  });

  test("The native confirm of a row's delete control states that deletion cannot be undone.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Black holes", day: 3 });
    const confirm_spy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { mount_point } = await show_home();

    delete_control_of_row(mount_point, "Black holes").click();

    expect(confirm_spy.mock.calls.map(([message]) => message)).toEqual([expect.stringMatching(/cannot be undone/)]);
  });

  test("On confirmation, `delete_conversation` runs.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    const doomed = await seed_filed_conversation(physics, { title: "Doomed", day: 3 });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { mount_point } = await show_home();

    delete_control_of_row(mount_point, "Doomed").click();

    await waiting_for(async () => {
      expect(await read_conversation_by_id(doomed.conversation_id)).toBeNull();
    });
  });

  test("On confirmation, Home re-renders in place.", async () => {
    const physics = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(physics, { title: "Doomed", day: 3 });
    await seed_filed_conversation(physics, { title: "Survivor", day: 4 });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { mount_point, navigate } = await show_home();

    delete_control_of_row(mount_point, "Doomed").click();

    await waiting_for(() => {
      expect(outline_of(read_shelf(mount_point))).toEqual(["category: Physics", "row: Survivor"]);
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  test("Deletion is the person's own act, and Otis has no tool for it.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2), intent_id: "talked_about" });

    const names = await tool_names_of_a_turn({ conversation_id: conversation.conversation_id, intent_id: "talked_about" });

    const tool_names_about_conversations = names.filter((name) => name.includes("conversation")).sort();
    expect(tool_names_about_conversations).toEqual(
      [
        conversation_history_overview_tool_name,
        conversation_history_read_tool_name,
        conversation_history_search_tool_name,
        conversation_history_sort_tool_name,
        conversation_history_move_tool_name,
        conversation_history_rename_category_tool_name,
      ].sort(),
    );
  });
});

describe("Taxonomizing a conversation", () => {
  const physics = build_category({ category_id: "category_physics", name: "Physics" });
  const physics_values = { title: "A title", summary: "A summary.", category_id: physics.category_id };

  test("The fixed action Sort conversation on the Conversation page opens the taxonomy dialog.", async () => {
    const conversation = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "A question", reply: "An answer." }],
    });
    const { sort_button } = await show_conversation_page(conversation.conversation_id);

    sort_button.click();

    const handle = await waiting_for(() => describe_dialog());
    expect({ is_open: handle.dialog.open, heading: handle.dialog.querySelector("h2")?.textContent }).toEqual({
      is_open: true,
      heading: "Sort this conversation",
    });
    handle.cancel_button.click();
  });

  test("The taxonomy dialog is a modal `<dialog>` on the document.", () => {
    const show_modal_spy = vi.spyOn(HTMLDialogElement.prototype, "showModal");

    const handle = open_dialog();

    expect({
      is_in_the_document: handle.dialog.isConnected,
      is_shown_modally: show_modal_spy.mock.contexts[0] === handle.dialog,
      is_open: handle.dialog.open,
    }).toEqual({ is_in_the_document: true, is_shown_modally: true, is_open: true });
  });

  test("The taxonomy dialog has a title field, a summary field and a category select.", () => {
    const handle = open_dialog();

    expect([handle.title_input.tagName, handle.summary_input.tagName, handle.category_select.tagName]).toEqual([
      "INPUT",
      "TEXTAREA",
      "SELECT",
    ]);
  });

  test("The category select lists the existing categories in creation order.", async () => {
    await seed_category({ name: "Created later", created_at: local_time(2), category_id: "a_key_first" });
    await seed_category({ name: "Created earlier", created_at: local_time(1), category_id: "z_key_last" });
    const conversation = await seed_conversation({ created_at: local_time(3) });

    const flow = await start_sort_flow(conversation.conversation_id);

    expect([...flow.handle.category_select.options].slice(0, -1).map((option) => option.textContent)).toEqual([
      "Created earlier",
      "Created later",
    ]);
    await cancel_flow(flow);
  });

  test("The category select has \"New category…\" as its last entry.", () => {
    const handle = open_dialog({ categories: [physics] });

    const last_option = handle.category_select.options[handle.category_select.options.length - 1];
    expect(last_option?.textContent).toBe("New category…");
  });

  test("Choosing \"New category…\" reveals a name field.", () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });
    const hidden_before = handle.name_field.hidden;

    choose_new_category(handle);

    expect({ hidden_before, hidden_after: handle.name_field.hidden }).toEqual({
      hidden_before: true,
      hidden_after: false,
    });
  });

  test("The name field is shown only with \"New category…\".", () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });

    choose_new_category(handle);
    const hidden_with_new_category = handle.name_field.hidden;
    choose_category(handle, physics.category_id);

    expect({ hidden_with_new_category, hidden_with_existing_category: handle.name_field.hidden }).toEqual({
      hidden_with_new_category: false,
      hidden_with_existing_category: true,
    });
  });

  test("The taxonomy dialog is titled \"Sort this conversation\".", () => {
    const handle = open_dialog();

    expect(handle.dialog.querySelector("h2")?.textContent).toBe("Sort this conversation");
  });

  test("The taxonomy dialog labels its fields \"Title\", \"Summary\", \"Category\" and \"Name\".", () => {
    const handle = open_dialog();

    expect([...handle.dialog.querySelectorAll("label")].map((label) => label.textContent)).toEqual([
      "Title",
      "Summary",
      "Category",
      "Name",
    ]);
  });

  test("The taxonomy dialog has the buttons \"Cancel\", \"Propose again\" and \"Sort conversation\".", () => {
    const handle = open_dialog();

    expect([...handle.dialog.querySelectorAll("button")].map((button) => button.textContent)).toEqual([
      "Cancel",
      "Propose again",
      "Sort conversation",
    ]);
  });

  test("On a conversation without a category, the taxonomy dialog opens at once.", () => {
    const handle = open_dialog({ request_proposal: never_answered });

    expect({ is_open: handle.dialog.open, is_in_the_document: handle.dialog.isConnected }).toEqual({
      is_open: true,
      is_in_the_document: true,
    });
  });

  test("On a conversation without a category, the taxonomy dialog opens with a quiet waiting line.", () => {
    const handle = open_dialog({ request_proposal: never_answered });

    expect(handle.state_line.textContent).toBe(current_UI_strings().sort_dialog.waiting_line);
  });

  test("On a conversation without a category, the taxonomy dialog opens with the fields disabled.", () => {
    const handle = open_dialog({ request_proposal: never_answered });

    expect([
      handle.title_input.disabled,
      handle.summary_input.disabled,
      handle.category_select.disabled,
      handle.name_input.disabled,
    ]).toEqual([true, true, true, true]);
  });

  test("On a conversation without a category, the taxonomy dialog opens with Cancel enabled.", () => {
    const handle = open_dialog({ request_proposal: never_answered });

    expect(handle.cancel_button.disabled).toBe(false);
  });

  test("When the taxonomy proposal lands, the taxonomy dialog fills in.", async () => {
    const handle = open_dialog({
      categories: [physics],
      request_proposal: async () => ({
        status: "proposed",
        proposal: { title: "Black holes", summary: "How they form.", category: "Cosmology" },
      }),
    });

    await waiting_for_enabled_fields(handle);

    expect({
      title: handle.title_input.value,
      summary: handle.summary_input.value,
      category: selected_option_text(handle.category_select),
      name: handle.name_input.value,
    }).toEqual({
      title: "Black holes",
      summary: "How they form.",
      category: "New category…",
      name: "Cosmology",
    });
  });

  test("On a conversation without a category, the category select starts on \"New category…\".", () => {
    const handle = open_dialog({ categories: [physics], request_proposal: never_answered });

    expect(selected_option_text(handle.category_select)).toBe("New category…");
  });

  test("A failed taxonomy proposal leaves no category chosen.", async () => {
    const handle = open_dialog({
      categories: [physics],
      request_proposal: async () => ({ status: "failed", detail: "The network is down." }),
    });

    await waiting_for_enabled_fields(handle);

    expect({ selection: selected_option_text(handle.category_select), name: handle.name_input.value }).toEqual({
      selection: "New category…",
      name: "",
    });
  });

  test("A conversation that already has a category opens the taxonomy dialog prefilled from its stored fields.", async () => {
    const category = await seed_category({ name: "Physics", created_at: local_time(1) });
    const conversation = await seed_conversation({
      created_at: local_time(2),
      sorted: { title: "Stored title", summary: "Stored summary.", category_id: category.category_id },
    });

    const flow = await start_sort_flow(conversation.conversation_id);

    expect({
      title: flow.handle.title_input.value,
      summary: flow.handle.summary_input.value,
      category: selected_option_text(flow.handle.category_select),
    }).toEqual({ title: "Stored title", summary: "Stored summary.", category: "Physics" });
    await cancel_flow(flow);
  });

  test("A conversation that already has a category makes no taxonomy proposal call when the taxonomy dialog opens.", async () => {
    write_stored_api_key(test_API_key);
    const category = await seed_category({ name: "Physics", created_at: local_time(1) });
    const conversation = await seed_conversation({
      created_at: local_time(2),
      sorted: { title: "Stored title", summary: "", category_id: category.category_id },
    });

    const flow = await start_sort_flow(conversation.conversation_id);
    await settle_pending_work();

    expect(stubs.create_message).not.toHaveBeenCalled();
    await cancel_flow(flow);
  });

  test("\"Propose again\" runs one taxonomy proposal call in either case.", async () => {
    write_stored_api_key(test_API_key);
    stubs.create_message.mockResolvedValue(
      proposal_message({ title: "Proposed title", summary: "", category: "Physics" }),
    );
    const category = await seed_category({ name: "Physics", created_at: local_time(1) });
    const with_category = await seed_conversation({
      created_at: local_time(2),
      sorted: { title: "Stored title", summary: "", category_id: category.category_id },
    });
    const without_category = await seed_conversation({ created_at: local_time(3) });

    const flow_with_category = await start_sort_flow(with_category.conversation_id);
    const calls_at_open_with_category = stubs.create_message.mock.calls.length;
    flow_with_category.handle.propose_again_button.click();
    await waiting_for_enabled_fields(flow_with_category.handle);
    const calls_after_proposing_again_with_category = stubs.create_message.mock.calls.length;
    await cancel_flow(flow_with_category);

    stubs.create_message.mockClear();
    const flow_without_category = await start_sort_flow(without_category.conversation_id);
    await waiting_for_enabled_fields(flow_without_category.handle);
    const calls_at_open_without_category = stubs.create_message.mock.calls.length;
    flow_without_category.handle.propose_again_button.click();
    await waiting_for_enabled_fields(flow_without_category.handle);
    const calls_after_proposing_again_without_category = stubs.create_message.mock.calls.length;
    await cancel_flow(flow_without_category);

    expect({
      calls_made_by_proposing_again_with_a_category:
        calls_after_proposing_again_with_category - calls_at_open_with_category,
      calls_made_by_proposing_again_without_a_category:
        calls_after_proposing_again_without_category - calls_at_open_without_category,
    }).toEqual({
      calls_made_by_proposing_again_with_a_category: 1,
      calls_made_by_proposing_again_without_a_category: 1,
    });
  });

  test("Taxonomizing requires a title: a missing title shows its validation line.", () => {
    const handle = open_dialog({
      categories: [physics],
      initial_values: { title: "", summary: "", category_id: physics.category_id },
    });

    handle.sort_button.click();

    expect({ state_line: handle.state_line.textContent, is_open: handle.dialog.open }).toEqual({
      state_line: current_UI_strings().sort_dialog.title_required,
      is_open: true,
    });
  });

  test("Taxonomizing requires a category: a missing category shows its validation line.", () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });
    choose_new_category(handle);

    handle.sort_button.click();

    expect({ state_line: handle.state_line.textContent, is_open: handle.dialog.open }).toEqual({
      state_line: current_UI_strings().sort_dialog.category_required,
      is_open: true,
    });
  });

  test("The summary may be empty.", async () => {
    const handle = open_dialog({
      categories: [physics],
      initial_values: { title: "A title", summary: "", category_id: physics.category_id },
    });

    handle.sort_button.click();

    expect(await handle.result).toEqual({
      action: "sort",
      title: "A title",
      summary: "",
      category: { kind: "existing", category_id: physics.category_id },
    });
  });

  test("A new name that matches an existing category by the matching rule selects that category.", async () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });
    choose_new_category(handle);
    handle.name_input.value = "  pHYSICS ";

    handle.sort_button.click();

    expect(await handle.result).toMatchObject({ category: { kind: "existing", category_id: physics.category_id } });
  });

  test("A taxonomy proposal that fails leaves the fields empty and editable, with one quiet line saying so.", async () => {
    write_stored_api_key(test_API_key);
    stubs.create_message.mockRejectedValue(new Error("The network is down."));
    const conversation = await seed_conversation({ created_at: local_time(2) });

    const flow = await start_sort_flow(conversation.conversation_id);
    await waiting_for_enabled_fields(flow.handle);

    expect({
      title: flow.handle.title_input.value,
      summary: flow.handle.summary_input.value,
      name: flow.handle.name_input.value,
      disabled_fields: [
        flow.handle.title_input,
        flow.handle.summary_input,
        flow.handle.category_select,
        flow.handle.name_input,
      ].filter((field) => field.disabled).length,
      state_line: flow.handle.state_line.textContent,
    }).toEqual({
      title: "",
      summary: "",
      name: "",
      disabled_fields: 0,
      state_line: current_UI_strings().sort_dialog.failure_line,
    });
    await cancel_flow(flow);
  });

  test("A taxonomy proposal that is refused leaves the fields empty and editable, with one quiet line saying so.", async () => {
    write_stored_api_key(test_API_key);
    stubs.create_message.mockResolvedValue(build_message({ content: [], stop_reason: "refusal" }));
    const conversation = await seed_conversation({ created_at: local_time(2) });

    const flow = await start_sort_flow(conversation.conversation_id);
    await waiting_for_enabled_fields(flow.handle);

    expect({
      title: flow.handle.title_input.value,
      summary: flow.handle.summary_input.value,
      name: flow.handle.name_input.value,
      disabled_fields: [
        flow.handle.title_input,
        flow.handle.summary_input,
        flow.handle.category_select,
        flow.handle.name_input,
      ].filter((field) => field.disabled).length,
      state_line: flow.handle.state_line.textContent,
    }).toEqual({
      title: "",
      summary: "",
      name: "",
      disabled_fields: 0,
      state_line: current_UI_strings().sort_dialog.failure_line,
    });
    await cancel_flow(flow);
  });

  test("Taxonomizing works without the model.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });

    const flow_result = await sort_through_the_flow(conversation.conversation_id, {
      title: "Typed title",
      new_category_name: "Typed category",
    });

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the sorted conversation");
    expect({
      flow_result,
      model_calls: stubs.create_message.mock.calls.length,
      title: stored.title,
      categories: (await read_all_categories()).map((category) => category.name),
    }).toEqual({
      flow_result: "sorted",
      model_calls: 0,
      title: "Typed title",
      categories: ["Typed category"],
    });
  });

  test("A taxonomy proposal whose request removed the API key closes the taxonomy dialog.", async () => {
    write_stored_api_key(test_API_key);
    stubs.create_message.mockRejectedValue(new Anthropic.APIError(401, undefined, "invalid x-api-key", undefined));
    const conversation = await seed_conversation({ created_at: local_time(2) });

    const flow_result = await run_sort_conversation_flow(conversation.conversation_id);

    expect({
      flow_result,
      dialog_in_document: document.querySelector("dialog") !== null,
      stored_API_key: read_stored_api_key(),
    }).toEqual({ flow_result: "cancelled", dialog_in_document: false, stored_API_key: null });
  });

  test("A taxonomy proposal whose request removed the API key makes the page leave for the technical configuration.", async () => {
    write_stored_api_key(test_API_key);
    stubs.create_message.mockRejectedValue(new Anthropic.APIError(401, undefined, "invalid x-api-key", undefined));
    const conversation = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "A question", reply: "An answer." }],
    });
    const { sort_button, navigate } = await show_conversation_page(conversation.conversation_id);

    sort_button.click();

    await waiting_for(() => {
      expect(navigate).toHaveBeenCalledWith({ name: "technical_config" });
    });
  });

  test("Escape cancels the taxonomy dialog.", async () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });

    // The browser answers Escape on a modal dialog with its cancel event, which jsdom never fires from a key.
    handle.dialog.dispatchEvent(new Event("cancel", { cancelable: true }));

    expect({ result: await handle.result, dialog_in_document: handle.dialog.isConnected }).toEqual({
      result: { action: "cancel" },
      dialog_in_document: false,
    });
  });

  test("A backdrop click cancels the taxonomy dialog.", async () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });

    handle.dialog.click();

    expect({ result: await handle.result, dialog_in_document: handle.dialog.isConnected }).toEqual({
      result: { action: "cancel" },
      dialog_in_document: false,
    });
  });

  test("Enter in a text field submits the taxonomy dialog.", async () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });

    handle.title_input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));

    expect(await handle.result).toEqual({
      action: "sort",
      title: "A title",
      summary: "A summary.",
      category: { kind: "existing", category_id: physics.category_id },
    });
  });

  test("Ctrl+Enter in the summary submits the taxonomy dialog.", async () => {
    const handle = open_dialog({ categories: [physics], initial_values: physics_values });

    handle.summary_input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true }),
    );

    expect(await handle.result).toEqual({
      action: "sort",
      title: "A title",
      summary: "A summary.",
      category: { kind: "existing", category_id: physics.category_id },
    });
  });

  test("On \"Sort conversation\", the flow creates the category if it is new.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });

    await sort_through_the_flow(conversation.conversation_id, { title: "A title", new_category_name: "Cosmology" });

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the sorted conversation");
    const categories = await read_all_categories();
    expect({
      category_names: categories.map((category) => category.name),
      conversation_is_in_it: stored.category_id === categories[0]?.category_id,
    }).toEqual({ category_names: ["Cosmology"], conversation_is_in_it: true });
  });

  test("On \"Sort conversation\", the flow calls `sort_conversation`.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });

    await sort_through_the_flow(conversation.conversation_id, {
      title: "A title",
      summary: "A summary.",
      new_category_name: "Cosmology",
    });

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the sorted conversation");
    expect({
      title: stored.title,
      summary: stored.summary,
      has_category_id: stored.category_id !== undefined,
      has_sorted_at: stored.sorted_at !== undefined,
    }).toEqual({ title: "A title", summary: "A summary.", has_category_id: true, has_sorted_at: true });
  });

  test("On \"Sort conversation\", the flow closes the taxonomy dialog.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });

    const flow_result = await sort_through_the_flow(conversation.conversation_id, {
      title: "A title",
      new_category_name: "Cosmology",
    });

    expect({ flow_result, dialog_in_document: document.querySelector("dialog") !== null }).toEqual({
      flow_result: "sorted",
      dialog_in_document: false,
    });
  });

  test("On \"Sort conversation\", the Conversation page shows the new title and category.", async () => {
    const conversation = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "A question", reply: "An answer." }],
    });
    const { mount_point, sort_button } = await show_conversation_page(conversation.conversation_id);
    sort_button.click();
    const handle = await waiting_for(() => describe_dialog());
    await waiting_for_enabled_fields(handle);
    handle.title_input.value = "Stars and distances";
    handle.name_input.value = "Cosmology";

    handle.sort_button.click();

    await waiting_for(() => {
      expect({
        title: mount_point.querySelector(".conversation-title")?.textContent,
        category: mount_point.querySelector(".conversation-category")?.textContent,
      }).toEqual({ title: "Stars and distances", category: "Cosmology" });
    });
  });

  test("The taxonomy dialog reports its outcome.", async () => {
    const sorting = open_dialog({ categories: [physics], initial_values: physics_values });
    sorting.sort_button.click();
    const sort_outcome = await sorting.result;
    const cancelling = open_dialog({ categories: [physics], initial_values: physics_values });
    cancelling.cancel_button.click();
    const cancel_outcome = await cancelling.result;

    expect([sort_outcome, cancel_outcome]).toEqual([
      {
        action: "sort",
        title: "A title",
        summary: "A summary.",
        category: { kind: "existing", category_id: physics.category_id },
      },
      { action: "cancel" },
    ]);
  });

  test("Persistence stays with the flow.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });
    const handle = open_dialog({
      request_proposal: async () => ({
        status: "proposed",
        proposal: { title: "A title", summary: "", category: "Cosmology" },
      }),
    });
    await waiting_for_enabled_fields(handle);

    handle.sort_button.click();
    await handle.result;

    const stored = required(await read_conversation_by_id(conversation.conversation_id), "the conversation");
    expect({ categories: await read_all_categories(), stored_title: stored.title }).toEqual({
      categories: [],
      stored_title: undefined,
    });
  });

  test("`request_sort_proposal` makes the taxonomy proposal as one structured-output call on the auxiliary model.", async () => {
    const conversation = build_conversation({ turns: [build_turn({ user_prompt: "A question" })] });
    const call = vi.fn<Call_model>().mockResolvedValue({
      status: "message_ready",
      message: proposal_message({ title: "A title", summary: "", category: "Physics" }),
    });

    await request_sort_proposal(test_API_key, conversation, [conversation], [], "English", call);

    const options: Call_model_options = required(call.mock.calls[0], "the call")[1];
    expect({
      calls: call.mock.calls.length,
      model: options.model,
      output_format_type: options.output_format?.type,
    }).toEqual({ calls: 1, model: auxiliary_model, output_format_type: "json_schema" });
  });

  test("The usage purpose of the taxonomy proposal call is `sort_proposal`.", async () => {
    const conversation = build_conversation({ turns: [build_turn({ user_prompt: "A question" })] });
    const call = vi.fn<Call_model>().mockResolvedValue({
      status: "message_ready",
      message: proposal_message({ title: "A title", summary: "", category: "Physics" }),
    });

    await request_sort_proposal(test_API_key, conversation, [conversation], [], "English", call);

    expect(required(call.mock.calls[0], "the call")[2]).toEqual({
      purpose: "sort_proposal",
      conversation_id: conversation.conversation_id,
    });
  });

  test("The taxonomy proposal returns a title, a summary and a category name, all required.", async () => {
    const conversation = build_conversation({ turns: [build_turn({ user_prompt: "A question" })] });
    const complete_call = vi.fn<Call_model>().mockResolvedValue({
      status: "message_ready",
      message: proposal_message({ title: "A title", summary: "A summary.", category: "Physics" }),
    });
    const call_without_summary = vi.fn<Call_model>().mockResolvedValue({
      status: "message_ready",
      message: end_turn_message(JSON.stringify({ title: "A title", category: "Physics" })),
    });

    const complete = await request_sort_proposal(test_API_key, conversation, [conversation], [], "English", complete_call);
    const without_summary = await request_sort_proposal(
      test_API_key,
      conversation,
      [conversation],
      [],
      "English",
      call_without_summary,
    );

    const schema = required(required(complete_call.mock.calls[0], "the call")[1].output_format, "the format").schema as {
      required?: string[];
    };
    expect({
      required_fields: [...(schema.required ?? [])].sort(),
      complete: complete.status === "proposed" ? Object.keys(complete.proposal).sort() : complete.status,
      without_summary: without_summary.status,
    }).toEqual({
      required_fields: ["category", "summary", "title"],
      complete: ["category", "summary", "title"],
      without_summary: "failed",
    });
  });

  test("Every field of the taxonomy proposal is trimmed.", async () => {
    const conversation = build_conversation({ turns: [build_turn({ user_prompt: "A question" })] });
    const call = vi.fn<Call_model>().mockResolvedValue({
      status: "message_ready",
      message: proposal_message({ title: "  A title  ", summary: "\n A summary. \n", category: "  Cosmology  " }),
    });

    const outcome = await request_sort_proposal(test_API_key, conversation, [conversation], [], "English", call);

    expect(outcome).toEqual({
      status: "proposed",
      proposal: { title: "A title", summary: "A summary.", category: "Cosmology" },
    });
  });

  test("The instruction has the interface language as a slot.", () => {
    const filled = build_sort_proposal_instruction("Zzyzx language");

    expect({
      slot_names: [...sort_proposal_instruction_keys],
      carries_the_value: filled.includes("Zzyzx language"),
      leaves_a_placeholder: /\{\{\w+\}\}/.test(filled),
    }).toEqual({ slot_names: ["language"], carries_the_value: true, leaves_a_placeholder: false });
  });

  test("The instruction asks for the title, the summary and a new category name in the interface language.", async () => {
    write_stored_api_key(test_API_key);
    stubs.create_message.mockResolvedValue(proposal_message({ title: "A title", summary: "", category: "Physics" }));
    const conversation = await seed_conversation({ created_at: local_time(2) });
    const requested_texts: string[] = [];
    for (const language of ["deutsch", "espanol"]) {
      write_language(language);
      stubs.create_message.mockClear();
      const finished = run_sort_conversation_flow(conversation.conversation_id);
      await waiting_for(() => {
        expect(stubs.create_message).toHaveBeenCalledTimes(1);
      });
      const request = stubs.create_message.mock.calls[0]?.[0] as Message_create_params;
      requested_texts.push(String(required(request.messages[0], "the request message").content));
      // The labels of the dialog are in the interface language too, so it is dismissed by its cancel event.
      required(document.querySelector("dialog"), "the taxonomy dialog").dispatchEvent(
        new Event("cancel", { cancelable: true }),
      );
      await finished;
    }

    expect(requested_texts.map((text) => [text.includes("German"), text.includes("Spanish (Spain)")])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  test("The context has two labelled sections: the conversation history overview and the abbreviated transcript.", () => {
    const listed = build_conversation({
      conversation_id: "listed",
      created_at: local_time(2),
      category_id: physics.category_id,
      title: "Orbits",
      summary: "How planets move.",
    });
    const sorting = build_conversation({
      conversation_id: "sorting",
      created_at: local_time(3),
      turns: [build_turn({ user_prompt: "Why is the sky blue?", reply: "Scattering." })],
    });

    const context = build_sort_proposal_context(sorting, [listed, sorting], [physics]);

    expect({
      labels: context.split("\n").filter((line) => /^[A-Z][A-Za-z ]+:$/.test(line)),
      order: tokens_by_position(context, ["Conversation history overview:", "Orbits", "Conversation to sort:", "Why is the sky blue?"]),
    }).toEqual({
      labels: ["Conversation history overview:", "Conversation to sort:"],
      order: ["Conversation history overview:", "Orbits", "Conversation to sort:", "Why is the sky blue?"],
    });
  });

  test("The conversation history overview leaves out the conversation being taxonomized.", () => {
    const listed = build_conversation({ conversation_id: "listed", created_at: local_time(2) });
    const sorting = build_conversation({ conversation_id: "sorting", created_at: local_time(3) });

    const context = build_sort_proposal_context(sorting, [listed, sorting], []);

    const overview = context.slice(0, context.indexOf("Conversation to sort:"));
    expect({
      lists_the_other: overview.includes("conversation_id: listed"),
      lists_the_one_being_taxonomized: overview.includes("conversation_id: sorting"),
    }).toEqual({ lists_the_other: true, lists_the_one_being_taxonomized: false });
  });

  test("The conversation history overview lists every category with its conversations and their summaries, then the unsorted conversations.", () => {
    const cooking = build_category({ name: "Cooking", created_at: local_time(2) });
    const orbits = build_conversation({
      created_at: local_time(3),
      category_id: physics.category_id,
      title: "Orbits",
      summary: "Planets circle stars.",
    });
    const bread = build_conversation({
      created_at: local_time(4),
      category_id: cooking.category_id,
      title: "Bread",
      summary: "Flour and water.",
    });
    const alpha = build_conversation({ created_at: local_time(5), turns: [build_turn({ user_prompt: "Alpha talk" })] });
    const beta = build_conversation({ created_at: local_time(6), turns: [build_turn({ user_prompt: "Beta talk" })] });

    const overview = render_conversation_history_overview([beta, bread, orbits, alpha], [cooking, physics]);

    const expected_order = [
      "Physics",
      "Orbits",
      "Planets circle stars.",
      "Cooking",
      "Bread",
      "Flour and water.",
      "Unsorted",
      "Beta talk",
      "Alpha talk",
    ];
    expect(tokens_by_position(overview, expected_order)).toEqual(expected_order);
  });

  test("The abbreviated transcript has every prompt whole.", () => {
    const first_prompt = "A first prompt. ".repeat(300);
    const second_prompt = "A second prompt. ".repeat(300);
    const conversation = build_conversation({
      turns: [
        build_turn({ user_prompt: first_prompt, reply: "§".repeat(proposal_reply_head_length * 2) }),
        build_turn({ user_prompt: second_prompt, reply: "Short." }),
      ],
    });

    const transcript = render_abbreviated_transcript(conversation, proposal_reply_head_length);

    expect([transcript.includes(first_prompt.trim()), transcript.includes(second_prompt.trim())]).toEqual([true, true]);
  });

  test("The abbreviated transcript has every reply cut to its head.", () => {
    const reply = "§".repeat(proposal_reply_head_length + 500);
    const sorting = build_conversation({ turns: [build_turn({ user_prompt: "A question", reply })] });

    const context = build_sort_proposal_context(sorting, [sorting], []);

    const kept = longest_run_of(context, "§");
    expect({ kept_is_the_head_length: kept === proposal_reply_head_length, kept_is_shorter: kept < reply.length }).toEqual({
      kept_is_the_head_length: true,
      kept_is_shorter: true,
    });
  });

  test("The returned category name goes through the matching rule.", async () => {
    const handle = open_dialog({
      categories: [physics],
      request_proposal: async () => ({
        status: "proposed",
        proposal: { title: "A title", summary: "", category: "  pHYSICS " },
      }),
    });

    await waiting_for_enabled_fields(handle);

    expect({ selection: selected_option_text(handle.category_select), name: handle.name_input.value }).toEqual({
      selection: "Physics",
      name: "",
    });
  });

  test("An unmatched returned category name means a new category.", async () => {
    const handle = open_dialog({
      categories: [physics],
      request_proposal: async () => ({
        status: "proposed",
        proposal: { title: "A title", summary: "", category: "  Cosmology " },
      }),
    });
    await waiting_for_enabled_fields(handle);

    handle.sort_button.click();

    expect({
      selection: selected_option_text(handle.category_select),
      result: await handle.result,
    }).toEqual({
      selection: "New category…",
      result: { action: "sort", title: "A title", summary: "", category: { kind: "new", name: "Cosmology" } },
    });
  });
});

describe("Otis reads the history", () => {
  const physics = build_category({ category_id: "physics", name: "Physics", created_at: local_time(1) });
  const cooking = build_category({ category_id: "cooking", name: "Cooking", created_at: local_time(2) });

  test("A read-only tool bundle rides every conversation turn.", async () => {
    const intents_without_the_read_tools: string[] = [];
    for (const intent of available_intents) {
      const conversation = await seed_conversation({ created_at: local_time(2), intent_id: intent.intent_id });
      const names = await tool_names_of_a_turn({
        conversation_id: conversation.conversation_id,
        intent_id: intent.intent_id,
      });
      if (!read_tool_names.every((name) => names.includes(name))) intents_without_the_read_tools.push(intent.intent_id);
    }

    expect(intents_without_the_read_tools).toEqual([]);
  });

  test("The read-only tool bundle rides beside the notebook, person-information, manual, `ruse_generator` and realm bundles.", async () => {
    const conversation = await seed_conversation({ created_at: local_time(2) });

    const names = await tool_names_of_a_turn({ conversation_id: conversation.conversation_id, intent_id: "discuss" });

    const bundles_beside = [
      ...notebook_tools.map((tool) => tool.name),
      person_information_write_tool_name,
      read_otis_manual_tool_name,
      ruse_generator_tool_name,
      read_realm_tool_name,
    ];
    expect({
      read_tools_missing: read_tool_names.filter((name) => !names.includes(name)),
      bundles_beside_missing: bundles_beside.filter((name) => !names.includes(name)),
    }).toEqual({ read_tools_missing: [], bundles_beside_missing: [] });
  });

  test("The read-only tool bundle does not ride the meeting.", async () => {
    write_stored_api_key(test_API_key);
    const mount_point = create_mount_point();
    render_meet_otis_step(mount_point, vi.fn<Navigate>());
    const prompt_input = await waiting_for(() => required(mount_point.querySelector("textarea"), "the prompt input"));
    const composer = required(prompt_input.parentElement, "the composer");
    prompt_input.value = "Hello, I am here.";
    prompt_input.dispatchEvent(new Event("input", { bubbles: true }));

    labelled_button(mount_point, "Send").click();

    await waiting_for(() => {
      expect(captured_requests).toHaveLength(1);
    });
    // The turn is awaited to its commit, so no write of the meeting reaches the next test's storage.
    await waiting_for(() => {
      expect(composer.hidden).toBe(false);
    });
    const names = tool_names_of(last_request());
    expect({
      history_tools: names.filter((name) => name.startsWith("conversation_history_")),
      carries_other_tools: names.length > 0,
    }).toEqual({ history_tools: [], carries_other_tools: true });
  });

  test("The tools evaluate over a snapshot of every stored conversation and category.", async () => {
    const category = await seed_category({ name: "Physics", created_at: local_time(1) });
    const filed = await seed_filed_conversation(category, { title: "Orbits", day: 2 });
    const loose = await seed_conversation({ created_at: local_time(3) });
    const active = await seed_conversation({ created_at: local_time(4) });

    const snapshot = await read_conversation_history_snapshot(active.conversation_id);

    expect({
      conversation_ids: snapshot.conversations.map((conversation) => conversation.conversation_id).sort(),
      category_ids: snapshot.categories.map((stored_category) => stored_category.category_id),
    }).toEqual({
      conversation_ids: [filed, loose, active].map((conversation) => conversation.conversation_id).sort(),
      category_ids: [category.category_id],
    });
  });

  test("The snapshot is read once per call.", async () => {
    const category = await seed_category({ name: "Physics", created_at: local_time(1) });
    await seed_filed_conversation(category, { title: "Orbits needle", day: 2 });
    await seed_filed_conversation(category, { title: "Tides needle", day: 3 });
    await seed_filed_conversation(category, { title: "Comets needle", day: 4 });
    const active = await seed_conversation({ created_at: local_time(5) });
    const write_set = create_turn_write_set();
    const snapshot_spy = vi.spyOn(write_set, "read_history_snapshot");
    const dispatch = create_conversation_history_read_dispatch(active.conversation_id, write_set);

    await dispatch(tool_use_of(conversation_history_search_tool_name, { query: "needle", mode: "phrase", case_sensitive: false, uncapped: false }));
    await dispatch(tool_use_of(conversation_history_overview_tool_name, { uncapped: false }));
    await dispatch(tool_use_of(conversation_history_read_tool_name, { conversation_id: "unknown", uncapped: false }));

    expect(snapshot_spy).toHaveBeenCalledTimes(3);
  });

  test("The active conversation is left out of everything the tools evaluate.", () => {
    const previous = build_conversation({
      conversation_id: "previous",
      created_at: local_time(2),
      title: "Previous talk",
      summary: "A needle in the previous one.",
    });
    const active = build_conversation({
      conversation_id: "active",
      created_at: local_time(3),
      title: "Active talk",
      summary: "A needle in the active one.",
    });
    const snapshot = snapshot_of({ conversations: [previous, active], active_conversation_id: "active" });

    expect({
      overview_lists_previous: overview_of(snapshot).text.includes("conversation_id: previous"),
      overview_lists_active: overview_of(snapshot).text.includes("conversation_id: active"),
      search_finds: conversation_ids_in(search_of(snapshot, { query: "needle" }).text),
      read_of_active_is_error: read_of(snapshot, "active").is_error,
    }).toEqual({
      overview_lists_previous: true,
      overview_lists_active: false,
      search_finds: ["previous"],
      read_of_active_is_error: true,
    });
  });

  test("The results of the tools reach Otis only.", async () => {
    const active = await seed_conversation({ created_at: local_time(2) });
    const dispatch = create_conversation_history_read_dispatch(active.conversation_id, create_turn_write_set());

    const result = await dispatch(tool_use_of(conversation_history_overview_tool_name, { uncapped: false }));

    expect({
      has_a_record_for_the_person: "entry" in result,
      tools_with_a_renderer: Object.keys(tool_entry_registry).filter((name) => read_tool_names.includes(name)),
    }).toEqual({ has_a_record_for_the_person: false, tools_with_a_renderer: [] });
  });

  test("No standing prose layer asks for the tools.", () => {
    const standing_layers = [otis_character_layer, otis_chat_legend_layer, otis_notebook_stance_layer];

    expect(standing_layers.filter((layer) => layer.includes("conversation_history"))).toEqual([]);
  });

  test("Nothing of the tools rides in the recall message.", async () => {
    const category = await seed_category({ name: "Filed category" });
    await seed_filed_conversation(category, { title: "Filed title", day: 2, summary: "Filed summary." });
    await write_person_information("Likes long walks.");
    await write_notebook_page("Walks", "Notes on walks.");

    const recall_message = render_recall_message(await build_recall_context());

    const content = String(required(recall_message, "the recall message").content);
    expect(
      ["conversation_history", "Filed title", "Filed summary.", "Filed category"].filter((fragment) =>
        content.includes(fragment),
      ),
    ).toEqual([]);
  });

  test("Every call of the tools lands in the diagnostics log.", async () => {
    const active = await seed_conversation({ created_at: local_time(2) });
    const write_set = create_turn_write_set();
    const { dispatch } = compose_tool_bundles([
      conversation_history_read_tool_bundle(active.conversation_id, write_set),
      conversation_history_write_tool_bundle(active.conversation_id, write_set),
    ]);
    const names = [...read_tool_names, ...conversation_history_write_tools.map((tool) => tool.name)];

    for (const name of names) await dispatch(tool_use_of(name, {}));

    expect(stubs.log_tool_call.mock.calls.map(([logged]) => logged.tool_name)).toEqual(names);
  });

  test("Every tool of the read-only tool bundle takes `uncapped`, a required boolean.", () => {
    const previous = build_conversation({ conversation_id: "previous", title: "Needle title" });
    const snapshot = snapshot_of({ conversations: [previous] });
    const inputs_without_uncapped: Record<string, Record<string, unknown>> = {
      [conversation_history_overview_tool_name]: {},
      [conversation_history_read_tool_name]: { conversation_id: "previous" },
      [conversation_history_search_tool_name]: { query: "needle", mode: "phrase", case_sensitive: false },
    };

    const report = conversation_history_read_tools.map((tool) => {
      const schema = tool.input_schema as {
        properties?: { uncapped?: { type?: string } };
        required?: string[];
      };
      return {
        tool: tool.name,
        declares_a_boolean: schema.properties?.uncapped?.type === "boolean",
        requires_it: schema.required?.includes("uncapped") ?? false,
        refuses_a_call_without_it: evaluate_conversation_history_read_tool(
          snapshot,
          tool_use_of(tool.name, inputs_without_uncapped[tool.name] ?? {}),
        ).is_error,
      };
    });

    expect(report).toEqual(
      read_tool_names.map((tool) => ({
        tool,
        declares_a_boolean: true,
        requires_it: true,
        refuses_a_call_without_it: true,
      })),
    );
  });

  test("`conversation_history_overview(uncapped)` answers the overview: every category with its conversations, date, title and summary.", () => {
    const orbits = build_conversation({
      conversation_id: "orbits",
      created_at: local_time(3),
      category_id: "physics",
      title: "Orbits",
      summary: "Planets circle stars.",
    });
    const bread = build_conversation({
      conversation_id: "bread",
      created_at: local_time(4),
      category_id: "cooking",
      title: "Bread",
      summary: "Flour and water.",
    });
    const snapshot = snapshot_of({ conversations: [bread, orbits], categories: [cooking, physics] });

    const expected_order = [
      "Physics",
      "2025-01-03",
      "Orbits",
      "Planets circle stars.",
      "Cooking",
      "2025-01-04",
      "Bread",
      "Flour and water.",
    ];
    expect(tokens_by_position(overview_of(snapshot).text, expected_order)).toEqual(expected_order);
  });

  test("`conversation_history_overview(uncapped)` then answers the unsorted conversations by date and first prompt line.", () => {
    const orbits = build_conversation({
      conversation_id: "orbits",
      created_at: local_time(3),
      category_id: "physics",
      title: "Orbits",
    });
    const alpha = build_conversation({
      conversation_id: "alpha",
      created_at: local_time(5),
      turns: [build_turn({ user_prompt: "Alpha talk\nwith a second line" })],
    });
    const beta = build_conversation({
      conversation_id: "beta",
      created_at: local_time(6),
      turns: [build_turn({ user_prompt: "Beta talk" })],
    });
    const snapshot = snapshot_of({ conversations: [alpha, beta, orbits], categories: [physics] });

    const text = overview_of(snapshot).text;

    const expected_order = ["Orbits", "Unsorted", "2025-01-06", "Beta talk", "2025-01-05", "Alpha talk"];
    expect({
      order: tokens_by_position(text, expected_order),
      shows_the_second_line: text.includes("with a second line"),
    }).toEqual({ order: expected_order, shows_the_second_line: false });
  });

  test("`conversation_history_read(conversation_id, uncapped)` answers one previous conversation: date, title, category or \"unsorted\", summary.", () => {
    const sorted = build_conversation({
      conversation_id: "sorted",
      created_at: local_time(3),
      category_id: "physics",
      title: "Orbits",
      summary: "Planets circle stars.",
    });
    const loose = build_conversation({
      conversation_id: "loose",
      created_at: local_time(4),
      turns: [build_turn({ user_prompt: "Alpha talk" })],
    });
    const snapshot = snapshot_of({ conversations: [sorted, loose], categories: [physics] });

    const sorted_text = read_of(snapshot, "sorted").text;
    const loose_text = read_of(snapshot, "loose").text;

    expect({
      sorted_order: tokens_by_position(sorted_text, ["2025-01-03", "Orbits", "Physics", "Planets circle stars."]),
      sorted_says_unsorted: sorted_text.includes("unsorted"),
      loose_order: tokens_by_position(loose_text, ["2025-01-04", "Alpha talk", "unsorted"]),
    }).toEqual({
      sorted_order: ["2025-01-03", "Orbits", "Physics", "Planets circle stars."],
      sorted_says_unsorted: false,
      loose_order: ["2025-01-04", "Alpha talk", "unsorted"],
    });
  });

  test("`conversation_history_read(conversation_id, uncapped)` then answers the transcript as numbered turns.", () => {
    const talk = build_conversation({
      conversation_id: "talk",
      created_at: local_time(3),
      title: "Orbits",
      summary: "A short talk.",
      turns: [
        build_turn({ user_prompt: "First question", reply: "First answer" }),
        build_turn({ user_prompt: "Second question", reply: "Second answer" }),
      ],
    });

    const text = read_of(snapshot_of({ conversations: [talk] }), "talk").text;

    const expected_order = [
      "Orbits",
      "A short talk.",
      "Turn 1",
      "First question",
      "First answer",
      "Turn 2",
      "Second question",
      "Second answer",
    ];
    expect(tokens_by_position(text, expected_order)).toEqual(expected_order);
  });

  test("`conversation_history_read(conversation_id, uncapped)` shows every prompt whole.", () => {
    const long_prompt = "A long pasted prompt. ".repeat(400).trim();
    const talk = build_conversation({
      conversation_id: "talk",
      turns: [build_turn({ user_prompt: long_prompt, reply: "An answer." })],
    });

    const text = read_of(snapshot_of({ conversations: [talk] }), "talk", false).text;

    expect(text.includes(long_prompt)).toBe(true);
  });

  test("`conversation_history_read(conversation_id, uncapped)` answers an error for a missing id.", () => {
    const snapshot = snapshot_of({ conversations: [build_conversation({ conversation_id: "previous" })] });

    const result = evaluate_conversation_history_read_tool(
      snapshot,
      tool_use_of(conversation_history_read_tool_name, { uncapped: false }),
    );

    expect(result.is_error).toBe(true);
  });

  test("`conversation_history_read(conversation_id, uncapped)` answers an error for the active conversation itself.", () => {
    const snapshot = snapshot_of({
      conversations: [build_conversation({ conversation_id: "active" })],
      active_conversation_id: "active",
    });

    expect(read_of(snapshot, "active").is_error).toBe(true);
  });

  test("`conversation_history_read(conversation_id, uncapped)` answers an error for an unknown id.", () => {
    const snapshot = snapshot_of({ conversations: [build_conversation({ conversation_id: "previous" })] });

    expect(read_of(snapshot, "no_such_conversation").is_error).toBe(true);
  });

  test("`conversation_history_search(query, mode, case_sensitive, uncapped)` searches the titles, summaries, prompts and replies of every previous conversation.", () => {
    const snapshot = snapshot_of({
      conversations: [
        build_conversation({ conversation_id: "in_title", created_at: local_time(2), title: "marker_alpha" }),
        build_conversation({ conversation_id: "in_summary", created_at: local_time(3), summary: "marker_beta" }),
        build_conversation({
          conversation_id: "in_prompt",
          created_at: local_time(4),
          turns: [build_turn({ user_prompt: "marker_gamma" })],
        }),
        build_conversation({
          conversation_id: "in_reply",
          created_at: local_time(5),
          turns: [build_turn({ user_prompt: "A question", reply: "marker_delta" })],
        }),
      ],
    });

    const found = ["marker_alpha", "marker_beta", "marker_gamma", "marker_delta"].map((marker) =>
      conversation_ids_in(search_of(snapshot, { query: marker }).text),
    );

    expect(found).toEqual([["in_title"], ["in_summary"], ["in_prompt"], ["in_reply"]]);
  });

  test("`mode` `phrase` reads `query` as one run of characters, a substring match.", () => {
    const snapshot = snapshot_of({
      conversations: [
        build_conversation({ conversation_id: "contains_the_run", created_at: local_time(2), title: "Notes about black holes" }),
        build_conversation({ conversation_id: "has_the_words_apart", created_at: local_time(3), title: "A hole that is black" }),
      ],
    });

    expect(conversation_ids_in(search_of(snapshot, { query: "black hole", mode: "phrase" }).text)).toEqual([
      "contains_the_run",
    ]);
  });

  test("`mode` `any_word` reads `query` split on whitespace.", () => {
    const snapshot = snapshot_of({
      conversations: [
        build_conversation({ conversation_id: "only_alpha", created_at: local_time(2), title: "alpha only" }),
        build_conversation({ conversation_id: "only_beta", created_at: local_time(3), title: "beta only" }),
        build_conversation({ conversation_id: "neither", created_at: local_time(4), title: "gamma only" }),
      ],
    });

    expect(conversation_ids_in(search_of(snapshot, { query: "alpha beta", mode: "any_word" }).text).sort()).toEqual([
      "only_alpha",
      "only_beta",
    ]);
  });

  test("`mode` `all_words` reads `query` split on whitespace.", () => {
    const snapshot = snapshot_of({
      conversations: [
        build_conversation({
          conversation_id: "both_apart",
          created_at: local_time(2),
          title: "alpha",
          summary: "beta",
        }),
        build_conversation({ conversation_id: "only_alpha", created_at: local_time(3), title: "alpha only" }),
      ],
    });

    expect(conversation_ids_in(search_of(snapshot, { query: "alpha beta", mode: "all_words" }).text)).toEqual([
      "both_apart",
    ]);
  });

  test("`mode` `regex` reads `query` as a JavaScript regular expression.", () => {
    const snapshot = snapshot_of({
      conversations: ["bat", "bit", "bot", "brt"].map((title, index) =>
        build_conversation({ conversation_id: title, created_at: local_time(index + 2), title }),
      ),
    });

    expect(conversation_ids_in(search_of(snapshot, { query: "b[aeiou]t", mode: "regex" }).text).sort()).toEqual([
      "bat",
      "bit",
      "bot",
    ]);
  });

  test("An invalid pattern in `mode` `regex` is returned as an error carrying the engine's message.", () => {
    const snapshot = snapshot_of({ conversations: [build_conversation({ title: "anything" })] });
    let engine_message = "";
    try {
      new RegExp("(");
    } catch (error) {
      engine_message = error instanceof Error ? error.message : String(error);
    }
    const engine_reason = engine_message.slice(engine_message.lastIndexOf(": ") + 2);

    const result = search_of(snapshot, { query: "(", mode: "regex" });

    expect({
      engine_gave_a_reason: engine_reason !== "",
      is_error: result.is_error,
      carries_the_reason: result.text.includes(engine_reason),
    }).toEqual({ engine_gave_a_reason: true, is_error: true, carries_the_reason: true });
  });

  test("`case_sensitive` applies to every mode.", () => {
    const snapshot = snapshot_of({
      conversations: [build_conversation({ conversation_id: "target", title: "ALPHA BETA" })],
    });
    const queries: Record<Search_mode, string> = {
      phrase: "alpha beta",
      any_word: "alpha gamma",
      all_words: "alpha beta",
      regex: "alpha\\s+beta",
    };

    const found = Object.fromEntries(
      search_modes.map((mode) => [
        mode,
        {
          case_sensitive: conversation_ids_in(search_of(snapshot, { query: queries[mode], mode, case_sensitive: true }).text),
          case_insensitive: conversation_ids_in(search_of(snapshot, { query: queries[mode], mode, case_sensitive: false }).text),
        },
      ]),
    );

    expect(found).toEqual(
      Object.fromEntries(search_modes.map((mode) => [mode, { case_sensitive: [], case_insensitive: ["target"] }])),
    );
  });

  test("`mode` and `case_sensitive` are both required.", () => {
    const snapshot = snapshot_of({ conversations: [build_conversation({ title: "needle" })] });
    const search_tool = required(
      conversation_history_read_tools.find((tool) => tool.name === conversation_history_search_tool_name),
      "the search tool",
    );
    const schema = search_tool.input_schema as { required?: string[] };
    const without = (omitted: string): boolean =>
      evaluate_conversation_history_read_tool(
        snapshot,
        tool_use_of(
          conversation_history_search_tool_name,
          Object.fromEntries(
            Object.entries({ query: "needle", mode: "phrase", case_sensitive: false, uncapped: false }).filter(
              ([name]) => name !== omitted,
            ),
          ),
        ),
      ).is_error;

    expect({
      declared_required: ["mode", "case_sensitive"].filter((name) => schema.required?.includes(name)),
      refused_without_mode: without("mode"),
      refused_without_case_sensitive: without("case_sensitive"),
    }).toEqual({
      declared_required: ["mode", "case_sensitive"],
      refused_without_mode: true,
      refused_without_case_sensitive: true,
    });
  });

  test("The intro line of a search result names the reading, that is `mode` and `case_sensitive`.", () => {
    const snapshot = snapshot_of({
      conversations: [build_conversation({ conversation_id: "target", title: "alpha beta" })],
    });

    const intros = search_modes.flatMap((mode) =>
      [true, false].map((case_sensitive) => {
        const result = search_of(snapshot, { query: "alpha beta", mode, case_sensitive });
        return result.text.split("\n\n")[1] ?? "";
      }),
    );

    expect({
      distinct_intros: new Set(intros).size,
      intros_without_the_query: intros.filter((intro) => !intro.includes("alpha beta")).length,
    }).toEqual({ distinct_intros: search_modes.length * 2, intros_without_the_query: 0 });
  });

  test("Hits come newest first.", () => {
    const snapshot = snapshot_of({
      conversations: [
        build_conversation({ conversation_id: "middle", created_at: local_time(3), title: "needle" }),
        build_conversation({ conversation_id: "oldest", created_at: local_time(2), title: "needle" }),
        build_conversation({ conversation_id: "newest", created_at: local_time(4), title: "needle" }),
      ],
    });

    expect(conversation_ids_in(search_of(snapshot, { query: "needle" }).text)).toEqual(["newest", "middle", "oldest"]);
  });

  test("Each hit carries its date, shelf title, category, id and match count.", () => {
    const filed = build_conversation({
      conversation_id: "filed",
      created_at: local_time(5),
      category_id: "physics",
      title: "Black holes",
      turns: [build_turn({ user_prompt: "A question", reply: "The needle is here, and the needle is there." })],
    });
    const untitled = build_conversation({
      conversation_id: "untitled",
      created_at: local_time(4),
      turns: [build_turn({ user_prompt: "The first line with a needle\nAnd more", reply: "An answer." })],
    });
    const snapshot = snapshot_of({ conversations: [filed, untitled], categories: [physics] });

    const [filed_head, untitled_head] = hit_heads_of(search_of(snapshot, { query: "needle" }).text);

    expect({
      filed: tokens_by_position(required(filed_head, "the first hit"), [
        "2025-01-05",
        "Black holes",
        "Physics",
        "conversation_id: filed",
        "2 matches",
      ]),
      untitled: tokens_by_position(required(untitled_head, "the second hit"), [
        "2025-01-04",
        "The first line with a needle",
        "unsorted",
        "conversation_id: untitled",
        "1 match",
      ]),
    }).toEqual({
      filed: ["2025-01-05", "Black holes", "Physics", "conversation_id: filed", "2 matches"],
      untitled: ["2025-01-04", "The first line with a needle", "unsorted", "conversation_id: untitled", "1 match"],
    });
  });

  test("Each hit carries excerpts that name their source.", () => {
    const talk = build_conversation({
      conversation_id: "talk",
      title: "A needle in the title",
      summary: "A needle in the summary.",
      turns: [build_turn({ user_prompt: "A needle in the prompt", reply: "No such word here." })],
    });

    const labels = excerpt_labels_of(search_of(snapshot_of({ conversations: [talk] }), { query: "needle" }).text);

    expect(labels).toEqual(["Title", "Summary", "Turn 1, Person"]);
  });

  test("An excerpt from a title names its source `Title`.", () => {
    const talk = build_conversation({ conversation_id: "talk", title: "A needle in the title" });

    expect(excerpt_labels_of(search_of(snapshot_of({ conversations: [talk] }), { query: "needle" }).text)).toEqual([
      "Title",
    ]);
  });

  test("An excerpt from a summary names its source `Summary`.", () => {
    const talk = build_conversation({ conversation_id: "talk", summary: "A needle in the summary." });

    expect(excerpt_labels_of(search_of(snapshot_of({ conversations: [talk] }), { query: "needle" }).text)).toEqual([
      "Summary",
    ]);
  });

  test("An excerpt from a prompt names its source `Turn <n>, Person`.", () => {
    const talk = build_conversation({
      conversation_id: "talk",
      turns: [
        build_turn({ user_prompt: "Nothing to find here", reply: "Nor here." }),
        build_turn({ user_prompt: "The needle is in this prompt", reply: "Nor here." }),
      ],
    });

    expect(excerpt_labels_of(search_of(snapshot_of({ conversations: [talk] }), { query: "needle" }).text)).toEqual([
      "Turn 2, Person",
    ]);
  });

  test("An excerpt from a reply names its source `Turn <n>, Otis`.", () => {
    const talk = build_conversation({
      conversation_id: "talk",
      turns: [
        build_turn({ user_prompt: "One", reply: "Nothing to find here." }),
        build_turn({ user_prompt: "Two", reply: "Nor here." }),
        build_turn({ user_prompt: "Three", reply: "The needle is in this reply." }),
      ],
    });

    expect(excerpt_labels_of(search_of(snapshot_of({ conversations: [talk] }), { query: "needle" }).text)).toEqual([
      "Turn 3, Otis",
    ]);
  });

  test("A cap limits how much of a stored text a read tool shows.", () => {
    const long_prompt = `${"§".repeat(1000)}needle${"§".repeat(1000)}`;
    const talk = build_conversation({
      conversation_id: "talk",
      title: "A short title",
      turns: [build_turn({ user_prompt: long_prompt })],
    });

    const shown = longest_run_of(search_of(snapshot_of({ conversations: [talk] }), { query: "needle" }).text, "§");

    expect({ shown_is_cut: shown < 1000, shown }).toEqual({ shown_is_cut: true, shown: excerpt_radius });
  });

  test("A cap shortens the result, never the stored conversation.", async () => {
    const reply = "§".repeat(read_tool_reply_head_length + 700);
    const previous = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "A question", reply }],
    });
    const active = await seed_conversation({ created_at: local_time(3) });
    const dispatch = create_conversation_history_read_dispatch(active.conversation_id, create_turn_write_set());

    const result = await dispatch(
      tool_use_of(conversation_history_read_tool_name, { conversation_id: previous.conversation_id, uncapped: false }),
    );

    const stored = required(await read_conversation_by_id(previous.conversation_id), "the previous conversation");
    expect({
      shown: longest_run_of(result.text, "§"),
      stored: longest_run_of(JSON.stringify(stored.turns), "§"),
    }).toEqual({ shown: read_tool_reply_head_length, stored: reply.length });
  });

  test("The tool description states the value of each cap.", () => {
    const description_of = (name: string): string =>
      required(
        conversation_history_read_tools.find((tool) => tool.name === name),
        `the tool ${name}`,
      ).description ?? "";
    const states = (description: string, value: number): boolean => new RegExp(`\\b${value}\\b`).test(description);

    expect({
      overview: [states(description_of(conversation_history_overview_tool_name), max_first_prompt_line_length)],
      read: [
        states(description_of(conversation_history_read_tool_name), read_tool_reply_head_length),
        states(description_of(conversation_history_read_tool_name), max_first_prompt_line_length),
      ],
      search: [search_result_cap, excerpts_per_conversation, excerpt_radius, max_first_prompt_line_length].map((value) =>
        states(description_of(conversation_history_search_tool_name), value),
      ),
    }).toEqual({ overview: [true], read: [true, true], search: [true, true, true, true] });
  });

  test("`read_tool_reply_head_length` is the cap for each reply of the read tool.", () => {
    const talk = build_conversation({
      conversation_id: "talk",
      turns: [
        build_turn({ user_prompt: "First", reply: "§".repeat(read_tool_reply_head_length * 2) }),
        build_turn({ user_prompt: "Second", reply: "Ω".repeat(read_tool_reply_head_length * 2) }),
      ],
    });

    const text = read_of(snapshot_of({ conversations: [talk] }), "talk").text;

    expect({ first_reply: longest_run_of(text, "§"), second_reply: longest_run_of(text, "Ω") }).toEqual({
      first_reply: read_tool_reply_head_length,
      second_reply: read_tool_reply_head_length,
    });
  });

  test("`search_result_cap` is the cap for the conversations one search lists.", () => {
    const matching = [...Array(search_result_cap + 5).keys()].map((index) =>
      build_conversation({ conversation_id: `hit_${index + 1}`, created_at: local_time(index + 1), title: "needle" }),
    );

    const heads = hit_heads_of(search_of(snapshot_of({ conversations: matching }), { query: "needle" }).text);

    expect({
      listed: heads.length,
      newest_listed: conversation_ids_in(heads.join("\n"))[0],
      oldest_listed: conversation_ids_in(heads.join("\n"))[heads.length - 1],
    }).toEqual({
      listed: search_result_cap,
      newest_listed: `hit_${search_result_cap + 5}`,
      oldest_listed: "hit_6",
    });
  });

  test("`excerpts_per_conversation` and `excerpt_radius` are the caps for the excerpts of a hit.", () => {
    const needle = "needle";
    const prompts = [...Array(excerpts_per_conversation + 3).keys()].map((index) =>
      build_turn({ user_prompt: `${"a".repeat(200)} ${needle} ${index} ${"b".repeat(200)}` }),
    );
    const talk = build_conversation({ conversation_id: "talk", turns: prompts });

    const text = search_of(snapshot_of({ conversations: [talk] }), { query: needle }).text;

    const excerpt_widths = prompt_excerpts_of(text).map((excerpt) => excerpt.replace(/^…|…$/g, "").length);
    expect(excerpt_widths).toEqual(Array(excerpts_per_conversation).fill(2 * excerpt_radius + needle.length));
  });

  test("`max_first_prompt_line_length` is the cap for the first prompt line that stands in for a missing title.", () => {
    const talk = build_conversation({
      conversation_id: "talk",
      turns: [build_turn({ user_prompt: "§".repeat(max_first_prompt_line_length * 3) })],
    });
    const snapshot = snapshot_of({ conversations: [talk] });

    expect({
      read_title: longest_run_of(title_line_of(read_of(snapshot, "talk")), "§"),
      overview_title: longest_run_of(overview_of(snapshot).text, "§"),
    }).toEqual({ read_title: max_first_prompt_line_length, overview_title: max_first_prompt_line_length });
  });

  test("`max_first_prompt_line_length` is the cap for the first prompt line on the shelf row as well.", async () => {
    await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "§".repeat(max_first_prompt_line_length * 3) }],
    });

    const { mount_point } = await show_home();

    const [row] = rows_of(read_shelf(mount_point));
    expect(longest_run_of(required(row, "the row").title_text, "§")).toBe(max_first_prompt_line_length);
  });

  test("`uncapped: true` lifts every cap.", () => {
    const long_line = "§".repeat(max_first_prompt_line_length * 3);
    const long_reply = "Ω".repeat(read_tool_reply_head_length * 2);
    const untitled = build_conversation({
      conversation_id: "untitled",
      created_at: local_time(2),
      turns: [build_turn({ user_prompt: long_line, reply: long_reply })],
    });
    const long_prompt = `${"a".repeat(excerpt_radius * 3)} needle ${"b".repeat(excerpt_radius * 3)}`;
    const many_excerpts = build_conversation({
      conversation_id: "many_excerpts",
      created_at: local_time(3),
      title: "A short title",
      turns: [...Array(excerpts_per_conversation + 3).keys()].map(() => build_turn({ user_prompt: long_prompt })),
    });
    const matching = [...Array(search_result_cap + 5).keys()].map((index) =>
      build_conversation({ conversation_id: `hit_${index}`, created_at: local_time(index + 4), title: "needle" }),
    );
    const snapshot = snapshot_of({ conversations: [untitled, many_excerpts, ...matching] });

    const read_result = read_of(snapshot, "untitled", true);
    const search_text = search_of(snapshot, { query: "needle", uncapped: true }).text;

    expect({
      read_title_run: longest_run_of(title_line_of(read_result), "§"),
      overview_title_run: longest_run_of(overview_of(snapshot, true).text, "§"),
      reply_run: longest_run_of(read_result.text, "Ω"),
      hits_listed: hit_heads_of(search_text).length,
      prompt_excerpt_lengths: prompt_excerpts_of(search_text).map((excerpt) => excerpt.length),
    }).toEqual({
      read_title_run: long_line.length,
      overview_title_run: long_line.length,
      reply_run: long_reply.length,
      hits_listed: matching.length + 1,
      prompt_excerpt_lengths: Array(excerpts_per_conversation + 3).fill(long_prompt.length),
    });
  });

  test("Every cut a cap makes is stated in the result.", () => {
    const long_line = "§".repeat(1000);
    const long_reply = "Ω".repeat(2345);
    const talk = build_conversation({
      conversation_id: "talk",
      created_at: local_time(2),
      turns: [build_turn({ user_prompt: long_line, reply: long_reply })],
    });
    const many_excerpts = build_conversation({
      conversation_id: "many_excerpts",
      created_at: local_time(3),
      turns: [...Array(excerpts_per_conversation + 3).keys()].map(() => build_turn({ user_prompt: "A needle." })),
    });
    const matching = [...Array(search_result_cap + 5).keys()].map((index) =>
      build_conversation({ conversation_id: `hit_${index}`, created_at: local_time(index + 4), title: "needle" }),
    );
    const snapshot = snapshot_of({ conversations: [talk] });

    const states_the_numbers = (text: string, numbers: number[]): boolean =>
      numbers.every((value) => text.includes(String(value)));
    expect({
      reply_cut: states_the_numbers(read_of(snapshot, "talk").text, [read_tool_reply_head_length, long_reply.length]),
      title_cut: states_the_numbers(overview_of(snapshot).text, [max_first_prompt_line_length, long_line.length]),
      listing_cut: states_the_numbers(
        frame_line_of(search_of(snapshot_of({ conversations: matching }), { query: "needle" })),
        [search_result_cap],
      ),
      excerpts_cut: states_the_numbers(
        hit_heads_of(search_of(snapshot_of({ conversations: [many_excerpts] }), { query: "needle" }).text).join("\n"),
        [excerpts_per_conversation, excerpts_per_conversation + 3],
      ),
    }).toEqual({ reply_cut: true, title_cut: true, listing_cut: true, excerpts_cut: true });
  });

  test("Each result that shows conversation content begins with the frame line.", () => {
    const talk = build_conversation({
      conversation_id: "talk",
      created_at: local_time(2),
      title: "A needle title",
      turns: [build_turn({ user_prompt: "A needle", reply: "An answer." })],
    });
    const snapshot = snapshot_of({ conversations: [talk] });

    const results = [false, true].flatMap((uncapped) => [
      overview_of(snapshot, uncapped),
      read_of(snapshot, "talk", uncapped),
      search_of(snapshot, { query: "needle", uncapped }),
    ]);

    expect(results.filter((result) => !/^(Capped|Uncapped)[^\n]*\n\n/.test(result.text)).length).toBe(0);
  });

  test("The frame line says whether a cap cut anything and how to see everything whole.", () => {
    const cut_talk = build_conversation({
      conversation_id: "cut_talk",
      created_at: local_time(2),
      turns: [build_turn({ user_prompt: "§".repeat(1000), reply: "Ω".repeat(2000) })],
    });
    const short_talk = build_conversation({
      conversation_id: "short_talk",
      created_at: local_time(2),
      title: "A needle",
      turns: [build_turn({ user_prompt: "Short.", reply: "Short." })],
    });
    const matching = [...Array(search_result_cap + 5).keys()].map((index) =>
      build_conversation({ conversation_id: `hit_${index}`, created_at: local_time(index + 3), title: "needle" }),
    );
    const cut_snapshot = snapshot_of({ conversations: [cut_talk] });
    const short_snapshot = snapshot_of({ conversations: [short_talk] });

    const cut_frames = [
      frame_line_of(overview_of(cut_snapshot)),
      frame_line_of(read_of(cut_snapshot, "cut_talk")),
      frame_line_of(search_of(snapshot_of({ conversations: matching }), { query: "needle" })),
    ];
    const uncut_frames = [
      frame_line_of(overview_of(short_snapshot)),
      frame_line_of(read_of(short_snapshot, "short_talk")),
      frame_line_of(search_of(short_snapshot, { query: "needle" })),
    ];

    expect({
      cut_frames_name_a_cut_and_the_way_out: cut_frames.map((line) => /^Capped: .*uncapped: true/.test(line)),
      uncut_frames_report_a_cut: uncut_frames.map((line) => line.startsWith("Capped: ")),
    }).toEqual({
      cut_frames_name_a_cut_and_the_way_out: [true, true, true],
      uncut_frames_report_a_cut: [false, false, false],
    });
  });

  test("When a cap cut anything, the frame line reads \"Capped: <parts>. The stored conversation is complete. …\"", () => {
    const cut_talk = build_conversation({
      conversation_id: "cut_talk",
      created_at: local_time(2),
      turns: [build_turn({ user_prompt: "§".repeat(1000), reply: "Ω".repeat(2000) })],
    });
    const matching = [...Array(search_result_cap + 5).keys()].map((index) =>
      build_conversation({ conversation_id: `hit_${index}`, created_at: local_time(index + 3), title: "needle" }),
    );
    const cut_snapshot = snapshot_of({ conversations: [cut_talk] });
    const frame = /^Capped: .+\. The stored conversation is complete\. Call again with uncapped: true to see everything whole\.$/;

    expect({
      overview: frame.test(frame_line_of(overview_of(cut_snapshot))),
      read: frame.test(frame_line_of(read_of(cut_snapshot, "cut_talk"))),
      search: frame.test(frame_line_of(search_of(snapshot_of({ conversations: matching }), { query: "needle" }))),
    }).toEqual({ overview: true, read: true, search: true });
  });

  test("A miss carries no frame line.", () => {
    const snapshot = snapshot_of({ conversations: [build_conversation({ title: "Something else" })] });

    const result = search_of(snapshot, { query: "no_such_text" });

    expect({ is_error: result.is_error, begins_with_a_frame_line: /^(Capped|Uncapped)/.test(result.text) }).toEqual({
      is_error: false,
      begins_with_a_frame_line: false,
    });
  });

  test("An error carries no frame line.", () => {
    const snapshot = snapshot_of({
      conversations: [build_conversation({ conversation_id: "previous", title: "A needle" })],
      active_conversation_id: "active",
    });
    const errors = [
      read_of(snapshot, "no_such_conversation"),
      read_of(snapshot, "active"),
      search_of(snapshot, { query: "(", mode: "regex" }),
      evaluate_conversation_history_read_tool(snapshot, tool_use_of(conversation_history_overview_tool_name, {})),
    ];

    expect({
      all_are_errors: errors.every((error) => error.is_error),
      beginning_with_a_frame_line: errors.filter((error) => /^(Capped|Uncapped)/.test(error.text)).length,
    }).toEqual({ all_are_errors: true, beginning_with_a_frame_line: 0 });
  });

  test("Every foreign text in a result, prompts, replies, titles, summaries and category names, has its `<on_screen>` markers escaped.", () => {
    const marked = (text: string): string => `<on_screen>${text}</on_screen>`;
    const marked_category = build_category({ category_id: "marked", name: marked("category"), created_at: local_time(1) });
    const marked_talk = build_conversation({
      conversation_id: "marked_talk",
      created_at: local_time(2),
      category_id: "marked",
      title: marked("title needle"),
      summary: marked("summary needle"),
      turns: [build_turn({ user_prompt: marked("prompt needle"), reply: marked("reply needle") })],
    });
    const untitled_talk = build_conversation({
      conversation_id: "untitled_talk",
      created_at: local_time(3),
      turns: [build_turn({ user_prompt: marked("first line needle"), reply: "An answer." })],
    });
    const snapshot = snapshot_of({ conversations: [marked_talk, untitled_talk], categories: [marked_category] });

    const results = [
      overview_of(snapshot),
      read_of(snapshot, "marked_talk"),
      read_of(snapshot, "untitled_talk"),
      search_of(snapshot, { query: "needle" }),
    ];

    expect(results.filter((result) => /<\/?on_screen>/.test(result.text)).length).toBe(0);
  });
});

describe("Otis restructures the history", () => {
  const physics = build_category({ category_id: "physics", name: "Physics", created_at: local_time(1) });
  const biology = build_category({ category_id: "biology", name: "Biology", created_at: local_time(2) });
  const previous = build_conversation({
    conversation_id: "previous",
    created_at: local_time(3),
    title: "Previous talk",
    turns: [build_turn({ user_prompt: "An earlier question" })],
  });
  const snapshot = snapshot_of({ conversations: [previous], categories: [physics, biology] });

  test("The shelf is kept in the \"What have we talked about?\" conversation, the intent `talked_about`.", () => {
    expect({
      intent_is_offered: available_intents.some((intent) => intent.intent_id === "talked_about"),
      question: current_UI_strings().conversation_start.intent_questions.talked_about,
    }).toEqual({ intent_is_offered: true, question: "What have we talked about?" });
  });

  test("A write bundle rides the turn of the `talked_about` conversation alone.", async () => {
    const write_tools_by_intent: Record<string, number> = {};
    for (const intent of available_intents) {
      const conversation = await seed_conversation({ created_at: local_time(2), intent_id: intent.intent_id });
      const names = await tool_names_of_a_turn({
        conversation_id: conversation.conversation_id,
        intent_id: intent.intent_id,
      });
      write_tools_by_intent[intent.intent_id] = write_tool_names.filter((name) => names.includes(name)).length;
    }

    expect(write_tools_by_intent).toEqual(
      Object.fromEntries(
        available_intents.map((intent) => [intent.intent_id, intent.intent_id === "talked_about" ? write_tool_names.length : 0]),
      ),
    );
  });

  test("Categories are addressed by name through the matching rule.", () => {
    const sorting = evaluate_write(snapshot, conversation_history_sort_tool_name, {
      conversation_id: "previous",
      title: "A title",
      summary: "",
      category_name: "  pHYSICS ",
    });
    const renaming = evaluate_write(snapshot, conversation_history_rename_category_tool_name, {
      category_name: " BIOLOGY ",
      new_name: "Life sciences",
    });

    expect({
      sort_target: sorting.effect.kind === "sort" ? sorting.effect.category : null,
      rename_target: renaming.effect.kind === "rename_category" ? renaming.effect.category_id : null,
    }).toEqual({
      sort_target: { kind: "existing", category_id: "physics", name: "Physics" },
      rename_target: "biology",
    });
  });

  test("Conversations are addressed by id.", () => {
    const by_id = evaluate_write(snapshot, conversation_history_sort_tool_name, {
      conversation_id: "previous",
      title: "A title",
      summary: "",
      category_name: "Physics",
    });
    const by_title = evaluate_write(snapshot, conversation_history_sort_tool_name, {
      conversation_id: "Previous talk",
      title: "A title",
      summary: "",
      category_name: "Physics",
    });

    expect({ by_id: by_id.result.outcome, by_title: by_title.result.outcome }).toEqual({
      by_id: "ok",
      by_title: "error",
    });
  });

  test("Each write call resolves to a result and an effect.", () => {
    const accepted = evaluate_write(snapshot, conversation_history_sort_tool_name, {
      conversation_id: "previous",
      title: "A title",
      summary: "",
      category_name: "Physics",
    });
    const refused = evaluate_write(snapshot, conversation_history_sort_tool_name, {
      conversation_id: "previous",
      title: "",
      summary: "",
      category_name: "Physics",
    });

    expect({
      accepted: { outcome: accepted.result.outcome, effect: accepted.effect.kind },
      refused: { outcome: refused.result.outcome, effect: refused.effect.kind },
    }).toEqual({
      accepted: { outcome: "ok", effect: "sort" },
      refused: { outcome: "error", effect: "none" },
    });
  });

  test("The effect is staged in the turn's `Turn_write_set`.", async () => {
    const category = await seed_category({ name: "Physics", created_at: local_time(1) });
    const earlier = await seed_conversation({ created_at: local_time(2) });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const write_set = create_turn_write_set();

    await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: earlier.conversation_id,
        title: "Staged title",
        summary: "",
        category_name: category.name,
      }),
    );

    const stored = required(await read_conversation_by_id(earlier.conversation_id), "the earlier conversation");
    expect({ staged_steps: write_set.staged_steps().length, stored_title: stored.title }).toEqual({
      staged_steps: 1,
      stored_title: undefined,
    });
  });

  test("A new category becomes a record when it is staged.", async () => {
    const earlier = await seed_conversation({ created_at: local_time(2) });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const write_set = create_turn_write_set();

    await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: earlier.conversation_id,
        title: "Staged title",
        summary: "",
        category_name: "Cosmology",
      }),
    );

    const [staged_category] = (await write_set.read_history_snapshot(active.conversation_id)).categories;
    expect({
      staged_steps: write_set.staged_steps().length,
      staged_category: {
        name: staged_category?.name,
        has_an_id: Boolean(staged_category?.category_id),
        has_a_creation_time: Boolean(staged_category?.created_at),
      },
      stored_categories: (await read_all_categories()).length,
    }).toEqual({
      staged_steps: 2,
      staged_category: { name: "Cosmology", has_an_id: true, has_a_creation_time: true },
      stored_categories: 0,
    });
  });

  test("A later call in the same turn finds a new category staged earlier by name.", async () => {
    const first = await seed_conversation({ created_at: local_time(2) });
    const second = await seed_conversation({ created_at: local_time(3) });
    const active = await seed_conversation({ created_at: local_time(4), intent_id: "talked_about" });
    const write_set = create_turn_write_set();
    const dispatch = create_conversation_history_write_dispatch(active.conversation_id, write_set);
    await dispatch(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: first.conversation_id,
        title: "First title",
        summary: "",
        category_name: "Cosmology",
      }),
    );

    const later_call = await dispatch(
      tool_use_of(conversation_history_move_tool_name, {
        conversation_ids: [second.conversation_id],
        category_name: "  COSMOLOGY ",
      }),
    );
    await commit_staged_writes(write_set, active.conversation_id);

    expect({
      later_call_created_a_category:
        "entry" in later_call && later_call.entry.outcome === "ok" ? later_call.entry.record.category_created : null,
      stored_categories: (await read_all_categories()).map((category) => category.name),
    }).toEqual({ later_call_created_a_category: false, stored_categories: ["Cosmology"] });
  });

  test("The read tools see every staged write through the overlay `apply_staged_history_writes`.", async () => {
    const earlier = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "An earlier question" }],
    });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const write_set = create_turn_write_set();
    await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: earlier.conversation_id,
        title: "Staged title",
        summary: "",
        category_name: "Cosmology",
      }),
    );

    const overview = await create_conversation_history_read_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_overview_tool_name, { uncapped: false }),
    );

    const stored = required(await read_conversation_by_id(earlier.conversation_id), "the earlier conversation");
    expect({
      overview_order: tokens_by_position(overview.text, ["Cosmology", "Staged title"]),
      stored_title: stored.title,
    }).toEqual({ overview_order: ["Cosmology", "Staged title"], stored_title: undefined });
  });

  test("The staged writes commit together with the turn when it ends in a reply.", async () => {
    const replied_earlier = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "Old talk", reply: "Old reply." }],
    });
    const replied_to = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const sort_call = (target: Stored_conversation): Tool_use_block =>
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: target.conversation_id,
        title: "Filed by Otis",
        summary: "",
        category_name: "Cosmology",
      });
    stub_tool_turn((call) => scripted_tool_turn(call, [sort_call(replied_earlier)], "Filed it."));
    const transactions = await write_transactions_during(() =>
      run_turn({ conversation_id: replied_to.conversation_id, intent_id: "talked_about" }),
    );
    const after_the_reply = {
      sorted_title: (await read_conversation_by_id(replied_earlier.conversation_id))?.title,
      turns_stored: (await read_conversation_by_id(replied_to.conversation_id))?.turns.length,
      write_transactions: transactions.filter((transaction) => transaction.mode === "readwrite").length,
    };

    const abandoned_earlier = await seed_conversation({
      created_at: local_time(4),
      exchanges: [{ user_prompt: "Other talk", reply: "Other reply." }],
    });
    const abandoned = await seed_conversation({ created_at: local_time(5), intent_id: "talked_about" });
    stub_tool_turn(async ({ dispatch }) => {
      await dispatch(sort_call(abandoned_earlier));
      return { status: "reply_truncated" };
    });
    await run_turn({ conversation_id: abandoned.conversation_id, intent_id: "talked_about" });
    const after_no_reply = {
      sorted_title: (await read_conversation_by_id(abandoned_earlier.conversation_id))?.title,
      turns_stored: (await read_conversation_by_id(abandoned.conversation_id))?.turns.length,
    };

    expect({ after_the_reply, after_no_reply }).toEqual({
      after_the_reply: { sorted_title: "Filed by Otis", turns_stored: 1, write_transactions: 1 },
      after_no_reply: { sorted_title: undefined, turns_stored: 0 },
    });
  });

  test("`conversation_history_sort(conversation_id, title, summary, category_name)` has the same effect as the taxonomy dialog.", async () => {
    const through_the_dialog = await seed_conversation({ created_at: local_time(2) });
    const through_the_tool = await seed_conversation({ created_at: local_time(3) });
    const active = await seed_conversation({ created_at: local_time(4), intent_id: "talked_about" });
    await sort_through_the_flow(through_the_dialog.conversation_id, {
      title: "Same title",
      summary: "Same summary.",
      new_category_name: "Cosmology",
    });
    const write_set = create_turn_write_set();
    await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: through_the_tool.conversation_id,
        title: "Same title",
        summary: "Same summary.",
        category_name: "cosmology",
      }),
    );
    await commit_staged_writes(write_set, active.conversation_id);

    const written_by = async (conversation: Stored_conversation) => {
      const stored = required(await read_conversation_by_id(conversation.conversation_id), "the sorted conversation");
      return {
        title: stored.title,
        summary: stored.summary,
        category_id: stored.category_id,
        has_sorted_at: stored.sorted_at !== undefined,
      };
    };
    const categories = await read_all_categories();
    expect({ tool: await written_by(through_the_tool), categories: categories.map((category) => category.name) }).toEqual({
      tool: {
        ...(await written_by(through_the_dialog)),
        title: "Same title",
        summary: "Same summary.",
        category_id: required(categories[0], "the category").category_id,
        has_sorted_at: true,
      },
      categories: ["Cosmology"],
    });
  });

  test("An unmatched `category_name` in `conversation_history_sort` creates the category.", async () => {
    const earlier = await seed_conversation({ created_at: local_time(2) });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const write_set = create_turn_write_set();
    await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: earlier.conversation_id,
        title: "A title",
        summary: "",
        category_name: "Cosmology",
      }),
    );

    await commit_staged_writes(write_set, active.conversation_id);

    const categories = await read_all_categories();
    const stored = required(await read_conversation_by_id(earlier.conversation_id), "the sorted conversation");
    expect({
      category_names: categories.map((category) => category.name),
      conversation_is_in_it: stored.category_id === categories[0]?.category_id,
    }).toEqual({ category_names: ["Cosmology"], conversation_is_in_it: true });
  });

  test("The list `conversation_ids` of `conversation_history_move(conversation_ids, category_name)` is deduplicated.", () => {
    const other = build_conversation({ conversation_id: "other", created_at: local_time(4) });
    const with_two_previous = snapshot_of({ conversations: [previous, other], categories: [physics] });

    const evaluation = evaluate_write(with_two_previous, conversation_history_move_tool_name, {
      conversation_ids: ["previous", "previous", "other", "previous"],
      category_name: "Physics",
    });

    expect({
      moved_ids: evaluation.effect.kind === "move" ? evaluation.effect.conversation_ids : null,
      reported_count: evaluation.result.outcome === "ok" ? evaluation.result.record.conversation_count : null,
    }).toEqual({ moved_ids: ["previous", "other"], reported_count: 2 });
  });

  test("A category that `conversation_history_move` empties vanishes.", async () => {
    const emptied = await seed_category({ name: "Emptied", created_at: local_time(1) });
    await seed_category({ name: "Target", created_at: local_time(2) });
    const filed = await seed_filed_conversation(emptied, { title: "Filed", day: 3 });
    const active = await seed_conversation({ created_at: local_time(4), intent_id: "talked_about" });
    const write_set = create_turn_write_set();
    await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_move_tool_name, {
        conversation_ids: [filed.conversation_id],
        category_name: "Target",
      }),
    );

    const names_during_the_turn = (await write_set.read_history_snapshot(active.conversation_id)).categories.map(
      (category) => category.name,
    );
    await commit_staged_writes(write_set, active.conversation_id);

    expect({
      names_during_the_turn,
      names_after_the_commit: (await read_all_categories()).map((category) => category.name),
    }).toEqual({ names_during_the_turn: ["Target"], names_after_the_commit: ["Target"] });
  });

  test("An unmatched `category_name` in `conversation_history_move` creates a category.", async () => {
    const loose = await seed_conversation({ created_at: local_time(2) });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const write_set = create_turn_write_set();
    await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_move_tool_name, {
        conversation_ids: [loose.conversation_id],
        category_name: "Cosmology",
      }),
    );

    await commit_staged_writes(write_set, active.conversation_id);

    const categories = await read_all_categories();
    const stored = required(await read_conversation_by_id(loose.conversation_id), "the moved conversation");
    expect({
      category_names: categories.map((category) => category.name),
      conversation_is_in_it: stored.category_id === categories[0]?.category_id,
    }).toEqual({ category_names: ["Cosmology"], conversation_is_in_it: true });
  });

  test("`conversation_history_rename_category(category_name, new_name)` refuses an unknown category, listing the existing ones.", () => {
    const evaluation = evaluate_write(snapshot, conversation_history_rename_category_tool_name, {
      category_name: "No such category",
      new_name: "Anything",
    });

    const detail = evaluation.result.outcome === "error" ? evaluation.result.detail : "";
    expect({
      outcome: evaluation.result.outcome,
      listed_categories: tokens_by_position(detail, ["Physics", "Biology"]),
    }).toEqual({ outcome: "error", listed_categories: ["Physics", "Biology"] });
  });

  test("`conversation_history_rename_category(category_name, new_name)` refuses an unchanged name.", () => {
    const evaluation = evaluate_write(snapshot, conversation_history_rename_category_tool_name, {
      category_name: "Physics",
      new_name: "  Physics ",
    });

    expect({ outcome: evaluation.result.outcome, effect: evaluation.effect.kind }).toEqual({
      outcome: "error",
      effect: "none",
    });
  });

  test("`conversation_history_rename_category(category_name, new_name)` refuses a name another category holds.", () => {
    const evaluation = evaluate_write(snapshot, conversation_history_rename_category_tool_name, {
      category_name: "Physics",
      new_name: "BIOLOGY",
    });

    expect({ outcome: evaluation.result.outcome, effect: evaluation.effect.kind }).toEqual({
      outcome: "error",
      effect: "none",
    });
  });

  test("`conversation_history_rename_category(category_name, new_name)` allows a change of case.", async () => {
    await seed_category({ name: "Physics", created_at: local_time(1) });
    const active = await seed_conversation({ created_at: local_time(2), intent_id: "talked_about" });
    const write_set = create_turn_write_set();

    const renamed = await create_conversation_history_write_dispatch(active.conversation_id, write_set)(
      tool_use_of(conversation_history_rename_category_tool_name, { category_name: "Physics", new_name: "PHYSICS" }),
    );
    await commit_staged_writes(write_set, active.conversation_id);

    expect({
      outcome: "entry" in renamed ? renamed.entry.outcome : "no entry",
      stored_names: (await read_all_categories()).map((category) => category.name),
    }).toEqual({ outcome: "ok", stored_names: ["PHYSICS"] });
  });

  test("Every write shows in chat as one statement ahead of Otis's reply.", async () => {
    const earlier = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "Old talk", reply: "Old reply." }],
    });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    stub_tool_turn((call) =>
      scripted_tool_turn(
        call,
        [
          tool_use_of(conversation_history_sort_tool_name, {
            conversation_id: earlier.conversation_id,
            title: "Filed by Otis",
            summary: "",
            category_name: "Cosmology",
          }),
        ],
        "The closing words of the reply.",
      ),
    );
    await run_turn({ conversation_id: active.conversation_id, intent_id: "talked_about" });
    const stored_turn = required((await read_conversation_by_id(active.conversation_id))?.turns[0], "the stored turn");
    await mark_turn_revealed(active.conversation_id, stored_turn.turn_id);

    const { mount_point } = await show_conversation_page(active.conversation_id);

    const reply_view = required(mount_point.querySelector(".otis-reply"), "the reply view");
    const statement = current_UI_strings().conversation_history.sorted_into_new_category("Filed by Otis", "Cosmology");
    expect({
      statements: reply_view.querySelectorAll(".tool-statement").length,
      order: tokens_by_position(reply_view.textContent ?? "", [statement, "The closing words of the reply."]),
    }).toEqual({ statements: 1, order: [statement, "The closing words of the reply."] });
  });

  test("The dispatch of a write returns an entry.", async () => {
    const earlier = await seed_conversation({ created_at: local_time(2) });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const dispatch = create_conversation_history_write_dispatch(active.conversation_id, create_turn_write_set());

    const accepted = await dispatch(
      tool_use_of(conversation_history_sort_tool_name, {
        conversation_id: earlier.conversation_id,
        title: "A title",
        summary: "",
        category_name: "Cosmology",
      }),
    );
    const refused = await dispatch(tool_use_of(conversation_history_sort_tool_name, {}));

    expect({
      accepted: "entry" in accepted ? accepted.entry.outcome : "no entry",
      refused: "entry" in refused ? refused.entry.outcome : "no entry",
    }).toEqual({ accepted: "ok", refused: "error" });
  });

  test("The record of the entry lands in `tool_results` when the turn commits.", async () => {
    const earlier = await seed_conversation({
      created_at: local_time(2),
      exchanges: [{ user_prompt: "Old talk", reply: "Old reply." }],
    });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    let rows_before_the_commit = -1;
    stub_tool_turn(async (call) => {
      const outcome = await scripted_tool_turn(
        call,
        [
          tool_use_of(conversation_history_sort_tool_name, {
            conversation_id: earlier.conversation_id,
            title: "Filed by Otis",
            summary: "",
            category_name: "Cosmology",
          }),
        ],
        "Filed it.",
      );
      rows_before_the_commit = await count_records({ store_name: tool_results_store_name });
      return outcome;
    });

    await run_turn({ conversation_id: active.conversation_id, intent_id: "talked_about" });

    const stored_turn = required((await read_conversation_by_id(active.conversation_id))?.turns[0], "the stored turn");
    const rows = (await read_tool_results_for_turns([stored_turn.turn_id])).get(stored_turn.turn_id) ?? [];
    expect({
      rows_before_the_commit,
      rows: rows.map((row) => ({ tool_name: row.tool_name, outcome: row.result.outcome })),
    }).toEqual({
      rows_before_the_commit: 0,
      rows: [{ tool_name: conversation_history_sort_tool_name, outcome: "ok" }],
    });
  });

  test("The renderer registered in the tool entry registry turns the entry into one sentence for the person, a UI string.", () => {
    const stored: Stored_tool_result = {
      turn_id: "turn",
      tool_use_id: "tool_use",
      tool_name: conversation_history_sort_tool_name,
      result: { outcome: "ok", record: { title: "A title", category_name: "A category", category_created: false } },
    };
    const renderer = required(tool_entry_registry[conversation_history_sort_tool_name], "the sort renderer");
    const english = renderer.to_person(stored);
    write_language("deutsch");
    const german = renderer.to_person(stored);

    expect({
      english,
      german,
      write_tools_registered: write_tool_names.filter((name) => tool_entry_registry[name] !== undefined),
    }).toEqual({
      english: UI_strings_for_locale("english").conversation_history.sorted_into("A title", "A category"),
      german: UI_strings_for_locale("deutsch").conversation_history.sorted_into("A title", "A category"),
      write_tools_registered: write_tool_names,
    });
    expect(english).not.toBe(german);
  });

  test("The text to Otis wraps the same sentence in `<on_screen>`.", () => {
    const record = { title: "A title", category_name: "A category", category_created: true };
    const renderer = required(tool_entry_registry[conversation_history_sort_tool_name], "the sort renderer");
    const entry: Tool_call_entry = {
      tool_name: conversation_history_sort_tool_name,
      tool_use_id: "tool_use",
      call_input: {},
      result: { outcome: "ok", record },
    };
    const sentence = renderer.to_person({
      turn_id: "turn",
      tool_use_id: "tool_use",
      tool_name: conversation_history_sort_tool_name,
      result: { outcome: "ok", record },
    });

    const to_otis = renderer.to_otis(entry);

    expect({
      starts_with_the_opening_marker: to_otis.startsWith("<on_screen>"),
      ends_with_the_closing_marker: to_otis.endsWith("</on_screen>"),
      carries_the_sentence: sentence !== null && to_otis.includes(sentence),
    }).toEqual({
      starts_with_the_opening_marker: true,
      ends_with_the_closing_marker: true,
      carries_the_sentence: true,
    });
  });

  test("An error's detail goes to Otis alone.", () => {
    const renderer = required(tool_entry_registry[conversation_history_sort_tool_name], "the sort renderer");
    const detail = "A detail only Otis needs.";
    const to_otis = renderer.to_otis({
      tool_name: conversation_history_sort_tool_name,
      tool_use_id: "tool_use",
      call_input: {},
      result: { outcome: "error", status: "stub", detail },
    });
    const stored_error: Stored_tool_result = {
      turn_id: "turn",
      tool_use_id: "tool_use",
      tool_name: conversation_history_sort_tool_name,
      result: { outcome: "error", status: "stub", detail },
    };

    expect({
      to_otis,
      to_person: renderer.to_person(stored_error),
      statements: render_entries_to_person([stored_error]),
    }).toEqual({ to_otis: detail, to_person: null, statements: [] });
  });

  test("Deletion stays the person's act on Home.", async () => {
    const earlier = await seed_conversation({ created_at: local_time(2) });
    const active = await seed_conversation({ created_at: local_time(3), intent_id: "talked_about" });
    const write_set = create_turn_write_set();
    const { dispatch } = compose_tool_bundles([
      conversation_history_read_tool_bundle(active.conversation_id, write_set),
      conversation_history_write_tool_bundle(active.conversation_id, write_set),
    ]);

    const attempts = await Promise.all(
      ["conversation_history_delete", "conversation_history_remove"].map((name) =>
        dispatch(tool_use_of(name, { conversation_id: earlier.conversation_id })),
      ),
    );
    await commit_staged_writes(write_set, active.conversation_id);

    expect({
      attempts_refused: attempts.map((attempt) => attempt.is_error),
      staged_steps: write_set.staged_steps().length,
      conversation_still_stored: (await read_conversation_by_id(earlier.conversation_id)) !== null,
    }).toEqual({ attempts_refused: [true, true], staged_steps: 0, conversation_still_stored: true });
  });
});
