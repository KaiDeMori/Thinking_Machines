import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import Anthropic from "@anthropic-ai/sdk";
import type { Mock } from "vitest";

import {
  drive_tool_loop,
  type Text_tool_result,
  type Tool_dispatch,
  type Tool_entry_result,
  type Tool_result_payload,
} from "@src/anthropic/anthropic_client_seam";
import { auxiliary_model } from "@src/anthropic/anthropic_models";
import type { Message, Message_create_params, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Navigate } from "@src/app_router";
import {
  conversation_history_overview_tool_name,
  conversation_history_read_tool_bundle,
  conversation_history_read_tool_name,
  conversation_history_read_tools,
  conversation_history_search_tool_name,
  excerpt_radius,
  excerpts_per_conversation,
  read_tool_reply_head_length,
  search_result_cap,
  type Search_mode,
} from "@src/conversation_history/conversation_history_read_tools";
import {
  conversation_history_move_tool_name,
  conversation_history_rename_category_tool_name,
  conversation_history_sort_tool_name,
  conversation_history_write_tool_bundle,
  evaluate_conversation_history_write_tool,
} from "@src/conversation_history/conversation_history_write_tools";
import { read_conversation_history_snapshot } from "@src/conversation_history/conversation_history_snapshot";
import { build_shelf_regions, max_first_prompt_line_length } from "@src/conversation_history/shelf";
import { run_sort_conversation_flow, type Sort_conversation_flow_result } from "@src/conversation_history/sort_conversation_flow";
import { open_sort_conversation_dialog } from "@src/conversation_history/sort_conversation_dialog";
import {
  build_sort_proposal_context,
  build_sort_proposal_instruction,
  request_sort_proposal,
} from "@src/conversation_history/sort_proposal";
import { install_submit_shortcuts } from "@src/input_shortcuts";
import { UI_strings_for_locale, current_UI_strings } from "@src/localisation/current_UI_strings";
import { language_hint_for_locale } from "@src/localisation/language_hint";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import {
  registered_conversation_turn,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { notebook_tools } from "@src/otis/notebook_tools";
import { read_otis_manual_tool_name } from "@src/otis/otis_manual_tool";
import { available_intents, find_intent_by_id, type Intent_id } from "@src/otis/otis_prose_layers";
import { person_information_write_tool_name } from "@src/otis/person_information_tool";
import { read_realm_tool_name } from "@src/otis/realm_tools";
import { ruse_generator_tool_name } from "@src/otis/ruse_generator_tool";
import { render_entries_to_person } from "@src/otis/tool_entry_registry";
import { compose_tool_bundles } from "@src/otis/tool_composition";
import { create_turn_write_set, type Turn_write_set } from "@src/otis/turn_write_set";
import { render_conversation_page } from "@src/pages/conversation_page";
import { render_home_page } from "@src/pages/home_page";
import { render_meet_otis_step } from "@src/pages/onboarding/meet_otis_step";
import {
  create_category,
  find_category_by_name,
  read_all_categories,
  rename_category,
  type Stored_conversation_category,
} from "@src/storage/conversation_category_store";
import {
  create_conversation,
  delete_conversation,
  mark_turn_revealed,
  move_conversations,
  read_all_conversations,
  read_conversation_by_id,
  sort_conversation,
  type Stored_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { read_meeting } from "@src/storage/meeting_store";
import { write_language } from "@src/storage/preference_store";
import { read_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";
import {
  read_tool_results_for_turns,
  to_stored_tool_results,
  type Stored_tool_result,
} from "@src/storage/tool_result_store";
import { read_usage_records } from "@src/storage/usage_records_store";
import { fixed_action_slot } from "@src/ui/fixed_actions";

const model_fakes = vi.hoisted(() => ({
  create_message: vi.fn(),
  run_tool_turn: vi.fn(),
  log_tool_call: vi.fn(),
}));

// The seam is replaced so that no request leaves the process; what the stubbed model answers is each test's own data.
vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return {
    ...original,
    create_anthropic_client: () => ({ beta: { messages: { create: model_fakes.create_message } } }),
    run_otis_tool_turn: model_fakes.run_tool_turn,
  };
});

vi.mock("@src/diagnostics/file_log", async (import_original) => {
  const original = await import_original<typeof import("@src/diagnostics/file_log")>();
  return { ...original, log_tool_call: model_fakes.log_tool_call };
});

vi.mock("@src/dev/artificial_thinking_delay", () => ({ apply_artificial_thinking_delay: async () => {} }));


const test_API_key = "sk-ant-test-key";
const new_category_option_text = "New category…";
const fixed_action_positions = ["top_left", "top_right", "bottom_left", "bottom_centre", "bottom_right"] as const;

// The polling below can outlast the default limit when the machine is busy.
vi.setConfig({ testTimeout: 30_000 });

let mount_point: HTMLElement;
const turn_requests: Message_create_params[] = [];
const open_flows: Promise<unknown>[] = [];

function set_clock(iso: string): void {
  vi.setSystemTime(new Date(iso));
}

// Measured on the performance clock, which the fake Date leaves alone.
async function wait_until(condition: () => boolean | Promise<boolean>, description: string): Promise<void> {
  const started_at = performance.now();
  while (performance.now() - started_at < 15_000) {
    if (await condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

function must_find<Found>(found: Found | null | undefined, description: string): Found {
  if (found === null || found === undefined) throw new Error(`Expected to find ${description}.`);
  return found;
}

beforeAll(() => {
  install_submit_shortcuts();
});

beforeEach(() => {
  // Only Date is faked: stored timestamps become exact and ordered by the test, while fake-indexeddb and the polling keep running on real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  set_clock("2026-01-01T00:00:00.000Z");
  vi.stubGlobal("indexedDB", new IDBFactory());
  localStorage.clear();
  vi.spyOn(console, "log").mockImplementation(() => {});
  model_fakes.create_message.mockReset();
  model_fakes.run_tool_turn.mockReset();
  model_fakes.log_tool_call.mockReset();
  turn_requests.length = 0;
  mount_point = document.createElement("div");
  document.body.append(mount_point);
  // The fixed-action layer outlives every page, so each test starts with empty slots.
  for (const position of fixed_action_positions) fixed_action_slot(position).replaceChildren();
});

afterEach(async () => {
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
  }
  await Promise.allSettled(open_flows.splice(0));
  mount_point.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

interface Seeded_turn {
  user_prompt: string;
  reply: string;
}

interface Seed_parts {
  created_at: string;
  intent_id?: string;
  turns?: Seeded_turn[];
  sorted?: { title: string; summary: string; category: Stored_conversation_category; at?: string };
}

function stored_turn_of(seeded: Seeded_turn, created_at: string, intent_id: string): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id,
    user_prompt: seeded.user_prompt,
    turn_status: "complete",
    created_at,
    messages: [
      { role: "user", content: seeded.user_prompt },
      { role: "assistant", content: [{ type: "text", text: seeded.reply }] },
    ],
    message_id: `msg_${crypto.randomUUID()}`,
  };
}

async function read_stored(conversation_id: string): Promise<Stored_conversation> {
  return must_find(await read_conversation_by_id(conversation_id), `the stored conversation ${conversation_id}`);
}

async function append_seeded_turn(conversation_id: string, seeded: Seeded_turn, created_at: string): Promise<void> {
  const conversation = await read_stored(conversation_id);
  await commit_conversation_turn({
    conversation_id,
    turn: stored_turn_of(seeded, created_at, conversation.intent_id),
    tool_results: [],
    staged_steps: [],
  });
}

async function seed_category(name: string, created_at: string): Promise<Stored_conversation_category> {
  set_clock(created_at);
  return create_category(name);
}

async function seed_conversation(parts: Seed_parts): Promise<Stored_conversation> {
  set_clock(parts.created_at);
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: parts.intent_id ?? "discuss",
    conversation_opening: render_conversation_opening(),
  });
  for (const seeded of parts.turns ?? []) {
    await append_seeded_turn(conversation_id, seeded, parts.created_at);
  }
  if (parts.sorted) {
    set_clock(parts.sorted.at ?? parts.created_at);
    await sort_conversation(conversation_id, {
      title: parts.sorted.title,
      summary: parts.sorted.summary,
      category_id: parts.sorted.category.category_id,
    });
  }
  return read_stored(conversation_id);
}

async function category_names(): Promise<string[]> {
  return (await read_all_categories()).map((category) => category.name);
}

function local_date_of(created_at: string): string {
  const date = new Date(created_at);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

// Distinct tokens of equal width, so any cut of the text shows exactly where it fell.
function numbered_text(prefix: string, token_count: number): string {
  return Array.from(Array(token_count).keys(), (index) => `${prefix}${String(index).padStart(4, "0")}`).join(" ");
}

function model_message(parts: { content: unknown[]; stop_reason: string; stop_details?: unknown }): Message {
  return {
    id: `msg_${crypto.randomUUID()}`,
    type: "message",
    role: "assistant",
    model: "claude-haiku-4-5-20251001",
    content: parts.content,
    stop_reason: parts.stop_reason,
    stop_sequence: null,
    ...(parts.stop_details === undefined ? {} : { stop_details: parts.stop_details }),
    usage: { input_tokens: 10, output_tokens: 5 },
  } as unknown as Message;
}

interface Proposal_fields {
  title: string;
  summary: string;
  category: string;
}

function proposal_message(proposal: Proposal_fields): Message {
  return model_message({ content: [{ type: "text", text: JSON.stringify(proposal) }], stop_reason: "end_turn" });
}

function refusal_message(): Message {
  return model_message({
    content: [],
    stop_reason: "refusal",
    stop_details: { type: "refusal", category: null, explanation: null },
  });
}

function unauthorized_error(): Error {
  return new Anthropic.APIError(
    401,
    { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } },
    "401 invalid x-api-key",
    new Headers(),
  );
}

interface Deferred<Value> {
  promise: Promise<Value>;
  resolve: (value: Value) => void;
}

function deferred<Value>(): Deferred<Value> {
  let resolve_promise: (value: Value) => void = () => {};
  const promise = new Promise<Value>((resolve) => {
    resolve_promise = resolve;
  });
  return { promise, resolve: resolve_promise };
}

function answer_proposals_with(proposal: Proposal_fields): void {
  model_fakes.create_message.mockResolvedValue(proposal_message(proposal));
}

function fail_proposals(): void {
  model_fakes.create_message.mockRejectedValue(new Error("The network is down."));
}

function refuse_proposals(): void {
  model_fakes.create_message.mockResolvedValue(refusal_message());
}

function reject_proposals_as_unauthorized(): void {
  model_fakes.create_message.mockRejectedValue(unauthorized_error());
}

function hold_proposals(): Deferred<Message> {
  const held = deferred<Message>();
  model_fakes.create_message.mockReturnValue(held.promise);
  return held;
}

function proposal_request_content(call_index = 0): string {
  const request = model_fakes.create_message.mock.calls[call_index]?.[0] as Message_create_params | undefined;
  const content = request?.messages[0]?.content;
  if (typeof content !== "string") throw new Error("The proposal request carries no text.");
  return content;
}

interface Scripted_tool_call {
  name: string;
  input: Record<string, unknown>;
}

type Scripted_model_step =
  | { kind: "tool_calls"; calls: Scripted_tool_call[]; observe?: () => Promise<void> }
  | { kind: "reply"; text: string; observe?: () => Promise<void> };

type Tool_turn_arguments = [API_key: string, request: Message_create_params, dispatch: Tool_dispatch];

function tool_round(...calls: Scripted_tool_call[]): Scripted_model_step {
  return { kind: "tool_calls", calls };
}

function reply_step(text: string, observe?: () => Promise<void>): Scripted_model_step {
  return observe ? { kind: "reply", text, observe } : { kind: "reply", text };
}

function scripted_message(step: Scripted_model_step, step_number: number): Message {
  if (step.kind === "reply") {
    return model_message({ content: [{ type: "text", text: step.text }], stop_reason: "end_turn" });
  }
  return model_message({
    content: step.calls.map((call, call_index) => ({
      type: "tool_use",
      id: `toolu_${step_number}_${call_index}`,
      name: call.name,
      input: call.input,
    })),
    stop_reason: "tool_use",
  });
}

function script_model(steps: readonly Scripted_model_step[]): void {
  model_fakes.run_tool_turn.mockImplementation(async (...[, request, dispatch]: Tool_turn_arguments) => {
    turn_requests.push(request);
    let next_step = 0;
    return drive_tool_loop(
      async () => {
        const step = steps[next_step];
        next_step += 1;
        if (!step) throw new Error("The script has no further model step.");
        await step.observe?.();
        return scripted_message(step, next_step);
      },
      request.messages,
      dispatch,
    );
  });
}

async function run_turn(parts: {
  conversation_id: string;
  intent_id: Intent_id;
  user_prompt?: string;
}): Promise<void> {
  const intent = must_find(find_intent_by_id(parts.intent_id), `the intent ${parts.intent_id}`);
  start_conversation_turn({
    api_key: test_API_key,
    conversation_id: parts.conversation_id,
    intent,
    user_prompt: parts.user_prompt ?? "Please go on.",
    documents: [],
  });
  const result: Conversation_turn_result = await must_find(
    registered_conversation_turn(parts.conversation_id),
    "the registered turn",
  ).result;
  if (result.kind !== "reply_ready") throw new Error(`The turn did not end in a reply: ${JSON.stringify(result)}`);
}

async function last_turn_of(conversation_id: string): Promise<Stored_turn> {
  const stored = await read_stored(conversation_id);
  return must_find(stored.turns[stored.turns.length - 1], "the last turn");
}

function tool_names_of(request: Message_create_params | undefined): string[] {
  return (request?.tools ?? []).map((tool) => ("name" in tool ? tool.name : ""));
}

function tool_result_texts_of(turn: Stored_turn): string[] {
  return turn.messages.flatMap((message) =>
    typeof message.content === "string"
      ? []
      : message.content.flatMap((block) =>
          block.type === "tool_result" && typeof block.content === "string" ? [block.content] : [],
        ),
  );
}

async function stored_tool_results_of(turn: Stored_turn): Promise<Stored_tool_result[]> {
  return (await read_tool_results_for_turns([turn.turn_id])).get(turn.turn_id) ?? [];
}

interface History_turn {
  active_conversation_id: string;
  turn: Stored_turn;
  tool_results: Stored_tool_result[];
}

// The write tools ride only the talked_about intent, so every test of a write runs its turn on a conversation of that intent.
async function run_history_turn(steps: readonly Scripted_model_step[], at = "2026-06-01T01:00:00.000Z"): Promise<History_turn> {
  const active = await seed_conversation({ created_at: "2026-06-01T00:00:00.000Z", intent_id: "talked_about" });
  script_model(steps);
  set_clock(at);
  await run_turn({ conversation_id: active.conversation_id, intent_id: "talked_about" });
  const turn = await last_turn_of(active.conversation_id);
  return { active_conversation_id: active.conversation_id, turn, tool_results: await stored_tool_results_of(turn) };
}

function tool_use_block(tool_name: string, input: Record<string, unknown>, id = "toolu_direct"): Tool_use_block {
  return { type: "tool_use", id, name: tool_name, input } as unknown as Tool_use_block;
}

interface History_tools {
  active_conversation_id: string;
  write_set: Turn_write_set;
  call: (tool_name: string, input: Record<string, unknown>) => Promise<Tool_result_payload>;
}

async function open_history_tools(
  active_content: Omit<Seed_parts, "created_at" | "intent_id"> = {},
): Promise<History_tools> {
  const active = await seed_conversation({
    ...active_content,
    created_at: "2026-06-01T00:00:00.000Z",
    intent_id: "talked_about",
  });
  const write_set = create_turn_write_set();
  const { dispatch } = compose_tool_bundles([
    conversation_history_read_tool_bundle(active.conversation_id, write_set),
    conversation_history_write_tool_bundle(active.conversation_id, write_set),
  ]);
  let call_number = 0;
  return {
    active_conversation_id: active.conversation_id,
    write_set,
    call: async (tool_name, input) => {
      call_number += 1;
      return dispatch(tool_use_block(tool_name, input, `toolu_direct_${call_number}`));
    },
  };
}

function search_input(
  query: string,
  options: { mode?: Search_mode; case_sensitive?: boolean; uncapped?: boolean } = {},
): Record<string, unknown> {
  return {
    query,
    mode: options.mode ?? "phrase",
    case_sensitive: options.case_sensitive ?? false,
    uncapped: options.uncapped ?? false,
  };
}

async function search_history(
  tools: History_tools,
  query: string,
  options: { mode?: Search_mode; case_sensitive?: boolean; uncapped?: boolean } = {},
): Promise<Text_tool_result> {
  return tools.call(conversation_history_search_tool_name, search_input(query, options));
}

function entry_of(result: Tool_result_payload): Tool_entry_result {
  if (!("entry" in result)) throw new Error("The dispatch returned no entry.");
  return result.entry;
}

function ok_record_of(result: Tool_result_payload): Record<string, unknown> {
  const entry = entry_of(result);
  if (entry.outcome !== "ok") throw new Error(`The call did not succeed: ${entry.detail}`);
  return entry.record;
}

function hit_ids_of(result_text: string): string[] {
  return [...result_text.matchAll(/conversation_id: ([0-9a-f-]{36})/g)].map((matched) => matched[1] ?? "");
}

function excerpt_labels_of(result_text: string): string[] {
  return result_text.split("\n").flatMap((line) => {
    const matched = /^ {2}(Title|Summary|Turn \d+, (?:Person|Otis))\b/.exec(line);
    return matched ? [matched[1] ?? ""] : [];
  });
}

function first_line_of(text: string): string {
  return text.split("\n")[0] ?? "";
}

function first_marker_out_of_order(text: string, markers: readonly string[]): string | null {
  let search_from = 0;
  for (const marker of markers) {
    const found_at = text.indexOf(marker, search_from);
    if (found_at === -1) return marker;
    search_from = found_at + marker.length;
  }
  return null;
}

function longest_run_of(character: string, text: string): number {
  return Math.max(0, ...(text.match(new RegExp(`${character}+`, "g")) ?? []).map((run) => run.length));
}

type Shelf_entry =
  | { kind: "category_header"; name: string; count_text: string; folded: boolean; element: HTMLButtonElement }
  | { kind: "unsorted_heading"; text: string; element: HTMLElement }
  | {
      kind: "row";
      title: string;
      date: string;
      tooltip: string;
      hidden: boolean;
      element: HTMLElement;
      entry_button: HTMLButtonElement;
      delete_button: HTMLButtonElement;
    };

type Shelf_row = Extract<Shelf_entry, { kind: "row" }>;
type Shelf_category_header = Extract<Shelf_entry, { kind: "category_header" }>;

async function show_home(): Promise<Mock<Navigate>> {
  const navigate = vi.fn<Navigate>();
  render_home_page(mount_point, navigate);
  await wait_until(() => mount_point.querySelector(".home-shelf") !== null, "the shelf on Home");
  return navigate;
}

function read_shelf(): Shelf_entry[] {
  const shelf = must_find(mount_point.querySelector<HTMLElement>(".home-shelf"), "the shelf");
  return Array.from(shelf.children, (child): Shelf_entry => {
    if (child instanceof HTMLButtonElement && child.classList.contains("home-shelf__category-name")) {
      return {
        kind: "category_header",
        name: must_find(child.querySelector("span:not([class])"), "the category name").textContent ?? "",
        count_text: must_find(child.querySelector(".home-shelf__count"), "the count").textContent ?? "",
        folded: child.hasAttribute("data-folded"),
        element: child,
      };
    }
    if (child instanceof HTMLElement && child.classList.contains("home-shelf__unsorted-heading")) {
      return { kind: "unsorted_heading", text: child.textContent ?? "", element: child };
    }
    if (child instanceof HTMLElement && child.classList.contains("home-shelf__row")) {
      const entry_button = must_find(child.querySelector<HTMLButtonElement>(".home-shelf__entry"), "the entry button");
      return {
        kind: "row",
        title: must_find(child.querySelector(".home-shelf__title"), "the row title").textContent ?? "",
        date: must_find(child.querySelector(".home-shelf__date"), "the row date").textContent ?? "",
        tooltip: entry_button.title,
        hidden: child.hasAttribute("hidden"),
        element: child,
        entry_button,
        delete_button: must_find(child.querySelector<HTMLButtonElement>(".home-shelf__delete"), "the delete control"),
      };
    }
    throw new Error(`Unexpected shelf child: ${child.outerHTML}`);
  });
}

function shelf_rows(): Shelf_row[] {
  return read_shelf().filter((entry): entry is Shelf_row => entry.kind === "row");
}

function shelf_headers(): Shelf_category_header[] {
  return read_shelf().filter((entry): entry is Shelf_category_header => entry.kind === "category_header");
}

function shelf_titles(): string[] {
  return shelf_rows().map((row) => row.title);
}

function answer_confirm(answer: boolean) {
  return vi.spyOn(window, "confirm").mockReturnValue(answer);
}

async function show_conversation_page(conversation_id: string): Promise<Mock<Navigate>> {
  set_active_conversation_id(conversation_id);
  const navigate = vi.fn<Navigate>();
  render_conversation_page(mount_point, navigate);
  await wait_until(
    () => mount_point.querySelector(".conversation-title-and-category") !== null,
    "the Conversation page",
  );
  return navigate;
}

function sort_action(): HTMLButtonElement {
  return must_find(
    Array.from(fixed_action_slot("top_right").querySelectorAll("button")).find(
      (button) => button.textContent === "Sort conversation",
    ),
    "the Sort conversation action",
  );
}

function page_title_text(): string {
  return mount_point.querySelector(".conversation-title")?.textContent ?? "";
}

function page_category_text(): string {
  return mount_point.querySelector(".conversation-category")?.textContent ?? "";
}

interface Sort_dialog_view {
  dialog: HTMLDialogElement;
  title: HTMLInputElement;
  summary: HTMLTextAreaElement;
  category: HTMLSelectElement;
  name: HTMLInputElement;
  name_field: HTMLElement;
  state_line: HTMLElement;
  cancel: HTMLButtonElement;
  propose_again: HTMLButtonElement;
  sort: HTMLButtonElement;
}

function read_sort_dialog(): Sort_dialog_view {
  const dialog = must_find(document.querySelector("dialog"), "the taxonomy dialog");
  const control_labelled = <Control extends HTMLElement>(label_text: string): Control => {
    const label = must_find(
      Array.from(dialog.querySelectorAll("label")).find((candidate) => candidate.textContent === label_text),
      `the label ${label_text}`,
    );
    return must_find(dialog.querySelector<Control>(`#${label.htmlFor}`), `the control labelled ${label_text}`);
  };
  const button_labelled = (button_text: string): HTMLButtonElement =>
    must_find(
      Array.from(dialog.querySelectorAll("button")).find((candidate) => candidate.textContent === button_text),
      `the button ${button_text}`,
    );
  const name = control_labelled<HTMLInputElement>("Name");
  return {
    dialog,
    title: control_labelled<HTMLInputElement>("Title"),
    summary: control_labelled<HTMLTextAreaElement>("Summary"),
    category: control_labelled<HTMLSelectElement>("Category"),
    name,
    name_field: must_find(name.parentElement, "the field of the name"),
    state_line: must_find(dialog.querySelector<HTMLElement>("p"), "the state line"),
    cancel: button_labelled("Cancel"),
    propose_again: button_labelled("Propose again"),
    sort: button_labelled("Sort conversation"),
  };
}

function option_texts_of(select: HTMLSelectElement): string[] {
  return Array.from(select.options, (option) => option.textContent ?? "");
}

function selected_option_text_of(select: HTMLSelectElement): string {
  return select.selectedOptions[0]?.textContent ?? "";
}

function choose_option(select: HTMLSelectElement, option_text: string): void {
  const option = must_find(
    Array.from(select.options).find((candidate) => candidate.textContent === option_text),
    `the option ${option_text}`,
  );
  select.value = option.value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

function enter_text(control: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  control.value = text;
  control.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_key(target: HTMLElement, event_options: KeyboardEventInit): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...event_options }));
}

interface Open_sort_flow {
  flow: Promise<Sort_conversation_flow_result>;
  view: Sort_dialog_view;
}

async function open_sort_flow(conversation_id: string): Promise<Open_sort_flow> {
  const flow = run_sort_conversation_flow(conversation_id);
  open_flows.push(flow);
  await wait_until(() => document.querySelector("dialog") !== null, "the taxonomy dialog");
  return { flow, view: read_sort_dialog() };
}

async function wait_for_proposal_to_settle(view: Sort_dialog_view): Promise<void> {
  await wait_until(() => !view.title.disabled, "the proposal to settle");
}

async function wait_for_proposal_requests(count: number): Promise<void> {
  await wait_until(() => model_fakes.create_message.mock.calls.length >= count, "the proposal request");
}

interface Subject_with_category {
  books: Stored_conversation_category;
  music: Stored_conversation_category;
  conversation: Stored_conversation;
}

async function seed_conversation_with_category(): Promise<Subject_with_category> {
  write_stored_api_key(test_API_key);
  const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
  const music = await seed_category("Music", "2026-03-01T09:30:00.000Z");
  const conversation = await seed_conversation({
    created_at: "2026-03-01T10:00:00.000Z",
    turns: [{ user_prompt: "Tell me about Dune", reply: "It is a novel about the planet Arrakis." }],
    sorted: { title: "Dune notes", summary: "About Dune", category: books },
  });
  return { books, music, conversation };
}

interface Subject_without_category {
  books: Stored_conversation_category;
  conversation: Stored_conversation;
}

async function seed_conversation_without_category(): Promise<Subject_without_category> {
  write_stored_api_key(test_API_key);
  const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
  const conversation = await seed_conversation({
    created_at: "2026-03-01T10:00:00.000Z",
    turns: [{ user_prompt: "Tell me about Dune", reply: "It is a novel about the planet Arrakis." }],
  });
  return { books, conversation };
}


// A single readwrite transaction over both stores is what "in the same transaction" comes to for a caller.
function spy_on_transactions() {
  return vi.spyOn(IDBDatabase.prototype, "transaction");
}

type Transaction_spy = ReturnType<typeof spy_on_transactions>;

function readwrite_scopes_of(transaction_spy: Transaction_spy): string[][] {
  return transaction_spy.mock.calls
    .filter(([, mode]) => mode === "readwrite")
    .map(([store_names]) => Array.from(typeof store_names === "string" ? [store_names] : store_names).sort());
}

const folded_categories_key = "otis_dio_folded_categories";

function stored_folded_category_ids(): unknown {
  const raw = localStorage.getItem(folded_categories_key);
  return raw === null ? null : JSON.parse(raw);
}

describe("The data", () => {
  test("A stored conversation carries, beside its turns, the four taxonomy fields `title`, `summary`, `category_id` and `sorted_at`.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");

    const conversation = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      turns: [{ user_prompt: "An opening question", reply: "A first answer" }],
      sorted: { title: "Opening", summary: "A short summary", category: books, at: "2026-03-01T12:00:00.000Z" },
    });

    expect(Object.keys(conversation).sort()).toEqual([
      "category_id",
      "conversation_id",
      "conversation_opening",
      "created_at",
      "intent_id",
      "sorted_at",
      "summary",
      "title",
      "turns",
    ]);
  });

  test("`sort_conversation` writes the four taxonomy fields `title`, `summary`, `category_id` and `sorted_at` together.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const unsorted = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    const taxonomy_fields = ["title", "summary", "category_id", "sorted_at"];

    set_clock("2026-03-01T12:00:00.000Z");
    await sort_conversation(unsorted.conversation_id, {
      title: "Opening",
      summary: "A short summary",
      category_id: books.category_id,
    });
    const sorted = await read_stored(unsorted.conversation_id);

    expect({
      fields_before: taxonomy_fields.filter((field) => field in unsorted),
      fields_after: taxonomy_fields.filter((field) => field in sorted),
    }).toEqual({ fields_before: [], fields_after: taxonomy_fields });
  });

  test("The `summary` of a stored conversation may be empty.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });

    await sort_conversation(conversation.conversation_id, {
      title: "Opening",
      summary: "",
      category_id: books.category_id,
    });

    expect((await read_stored(conversation.conversation_id)).summary).toBe("");
  });

  test("The `category_id` of a stored conversation is present exactly while the conversation has a category.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const unsorted = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });

    await sort_conversation(unsorted.conversation_id, {
      title: "Opening",
      summary: "A short summary",
      category_id: books.category_id,
    });
    const sorted = await read_stored(unsorted.conversation_id);

    expect({ without_category: "category_id" in unsorted, with_category: "category_id" in sorted }).toEqual({
      without_category: false,
      with_category: true,
    });
  });

  test("The `sorted_at` of a stored conversation is the time it was last taxonomized.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    set_clock("2026-03-01T12:00:00.000Z");
    await sort_conversation(conversation.conversation_id, { title: "First", summary: "", category_id: books.category_id });

    set_clock("2026-03-05T08:30:00.000Z");
    await sort_conversation(conversation.conversation_id, { title: "Second", summary: "", category_id: books.category_id });

    expect((await read_stored(conversation.conversation_id)).sorted_at).toBe("2026-03-05T08:30:00.000Z");
  });

  test("The person's words are stored once, as the `user_prompt` of the turn that carries them.", async () => {
    const prompt = "ZEBRAQUARTZ opening line\nand a second line";
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    script_model([reply_step("A reply")]);

    await run_turn({ conversation_id: conversation.conversation_id, intent_id: "discuss", user_prompt: prompt });
    const stored = await read_stored(conversation.conversation_id);
    const turn = await last_turn_of(conversation.conversation_id);

    expect({
      user_prompt: turn.user_prompt,
      turn_fields_holding_the_words: Object.entries(turn)
        .filter(([field, value]) => field !== "messages" && JSON.stringify(value).includes("ZEBRAQUARTZ"))
        .map(([field]) => field),
      conversation_fields_holding_the_words: Object.entries(stored)
        .filter(([field, value]) => field !== "turns" && JSON.stringify(value).includes("ZEBRAQUARTZ"))
        .map(([field]) => field),
    }).toEqual({
      user_prompt: prompt,
      turn_fields_holding_the_words: ["user_prompt"],
      conversation_fields_holding_the_words: [],
    });
  });

  test("Nothing derived from a prompt is stored beside the prompt.", async () => {
    const conversation = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      turns: [{ user_prompt: "ZEBRAQUARTZ opening line\nand a second line", reply: "A reply" }],
    });
    await show_home();

    const stored = await read_stored(conversation.conversation_id);
    const beside_the_prompt = {
      ...stored,
      turns: stored.turns.map((turn) =>
        Object.fromEntries(Object.entries(turn).filter(([field]) => field !== "user_prompt" && field !== "messages")),
      ),
    };

    expect(JSON.stringify(beside_the_prompt)).not.toContain("ZEBRAQUARTZ");
  });

  test("The first prompt line is the first non-empty line of the first prompt", async () => {
    await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      turns: [{ user_prompt: "\n  \n  First \t  line   here \nsecond line", reply: "Noted" }],
    });
    await seed_conversation({
      created_at: "2026-03-01T11:00:00.000Z",
      turns: [{ user_prompt: "x".repeat(max_first_prompt_line_length + 100), reply: "Noted" }],
    });

    await show_home();

    expect(shelf_titles()).toEqual(["x".repeat(max_first_prompt_line_length) + "…", "First line here"]);
  });

  test("The first prompt line is computed on demand.", async () => {
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z", intent_id: "learn_about" });
    await show_home();
    const before_the_first_prompt = shelf_titles();

    await append_seeded_turn(
      conversation.conversation_id,
      { user_prompt: "A line computed on demand", reply: "Noted" },
      "2026-03-01T10:05:00.000Z",
    );
    await show_home();

    expect({ before_the_first_prompt, after_the_first_prompt: shelf_titles() }).toEqual({
      before_the_first_prompt: [current_UI_strings().conversation_start.intent_questions.learn_about],
      after_the_first_prompt: ["A line computed on demand"],
    });
  });

  test("A conversation category is `category_id`, `name` and `created_at`: one level, no nesting, no description.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");

    expect(await read_all_categories()).toEqual([
      { category_id: expect.any(String), name: "Books", created_at: "2026-03-01T09:00:00.000Z" },
    ]);
  });

  test("Category names are unique under one matching rule, `find_category_by_name`.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const previous = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });

    await run_history_turn([
      tool_round({
        name: conversation_history_sort_tool_name,
        input: {
          conversation_id: previous.conversation_id,
          title: "Opening",
          summary: "",
          category_name: "  bOOKS ",
        },
      }),
      reply_step("Filed."),
    ]);

    expect({
      category_names: await category_names(),
      filed_under: (await read_stored(previous.conversation_id)).category_id,
    }).toEqual({ category_names: ["Books"], filed_under: books.category_id });
  });

  test("The matching rule `find_category_by_name` trims a name, collapses its inner whitespace and compares it without regard to case.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_category("Science   Fiction", "2026-03-01T09:30:00.000Z");
    const categories = await read_all_categories();

    const found = ["  bOOKS ", "BOOKS", "science \t fiction", "Science Fiction", "   ", "Book"].map(
      (name) => find_category_by_name(categories, name)?.name ?? null,
    );

    expect(found).toEqual(["Books", "Books", "Science Fiction", "Science Fiction", null, null]);
  });

  test("Every caller that takes a name applies the matching rule `find_category_by_name`.", async () => {
    write_stored_api_key(test_API_key);
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_category("Alpha", "2026-03-01T09:30:00.000Z");
    const for_dialog = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    const for_sort_tool = await seed_conversation({ created_at: "2026-03-01T11:00:00.000Z" });
    const for_move_tool = await seed_conversation({ created_at: "2026-03-01T12:00:00.000Z" });
    fail_proposals();
    const { flow, view } = await open_sort_flow(for_dialog.conversation_id);
    await wait_for_proposal_to_settle(view);
    choose_option(view.category, new_category_option_text);
    enter_text(view.name, "  bOOks  ");
    enter_text(view.title, "A title");
    view.sort.click();
    await flow;

    const { tool_results } = await run_history_turn([
      tool_round(
        {
          name: conversation_history_sort_tool_name,
          input: { conversation_id: for_sort_tool.conversation_id, title: "T", summary: "S", category_name: " BOOKS " },
        },
        {
          name: conversation_history_move_tool_name,
          input: { conversation_ids: [for_move_tool.conversation_id], category_name: "boOks" },
        },
        {
          name: conversation_history_rename_category_tool_name,
          input: { category_name: "Alpha", new_name: "bOOKS" },
        },
      ),
      reply_step("Done."),
    ]);

    const books = (await read_all_categories())[0];
    expect({
      category_names: await category_names(),
      filed_under_books: await Promise.all(
        [for_dialog, for_sort_tool, for_move_tool].map(
          async (conversation) => (await read_stored(conversation.conversation_id)).category_id === books?.category_id,
        ),
      ),
      rename_outcome: tool_results.find((row) => row.tool_name === conversation_history_rename_category_tool_name)?.result
        .outcome,
    }).toEqual({ category_names: ["Books", "Alpha"], filed_under_books: [true, true, true], rename_outcome: "error" });
  });

  test("The store writes the category name it is given, trimmed and collapsed.", async () => {
    set_clock("2026-03-01T09:00:00.000Z");
    const created = await create_category("  Deep \t  Thinking  ");

    await rename_category(created.category_id, "  New   Name ");

    expect({ created: created.name, renamed: await category_names() }).toEqual({
      created: "Deep Thinking",
      renamed: ["New Name"],
    });
  });

  test("`sort_conversation` deletes the categories it emptied in the same transaction.", async () => {
    const old_shelf = await seed_category("Old", "2026-03-01T09:00:00.000Z");
    const target = await seed_category("Target", "2026-03-01T09:30:00.000Z");
    const mover = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      sorted: { title: "Mover", summary: "", category: old_shelf },
    });
    await seed_conversation({
      created_at: "2026-03-01T11:00:00.000Z",
      sorted: { title: "Stayer", summary: "", category: target },
    });
    const transaction_spy = spy_on_transactions();

    await sort_conversation(mover.conversation_id, { title: "Mover", summary: "", category_id: target.category_id });

    expect({
      category_names: await category_names(),
      readwrite_scopes: readwrite_scopes_of(transaction_spy),
    }).toEqual({ category_names: ["Target"], readwrite_scopes: [["conversation_categories", "conversations"]] });
  });

  test("`move_conversations` deletes the categories it emptied in the same transaction.", async () => {
    const old_shelf = await seed_category("Old", "2026-03-01T09:00:00.000Z");
    const target = await seed_category("Target", "2026-03-01T09:30:00.000Z");
    const mover = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      sorted: { title: "Mover", summary: "", category: old_shelf },
    });
    await seed_conversation({
      created_at: "2026-03-01T11:00:00.000Z",
      sorted: { title: "Stayer", summary: "", category: target },
    });
    const transaction_spy = spy_on_transactions();

    await move_conversations([mover.conversation_id], target.category_id);

    expect({
      category_names: await category_names(),
      readwrite_scopes: readwrite_scopes_of(transaction_spy),
    }).toEqual({ category_names: ["Target"], readwrite_scopes: [["conversation_categories", "conversations"]] });
  });

  test("`delete_conversation` deletes the categories it emptied in the same transaction.", async () => {
    const old_shelf = await seed_category("Old", "2026-03-01T09:00:00.000Z");
    const target = await seed_category("Target", "2026-03-01T09:30:00.000Z");
    const doomed = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      sorted: { title: "Doomed", summary: "", category: old_shelf },
    });
    await seed_conversation({
      created_at: "2026-03-01T11:00:00.000Z",
      sorted: { title: "Stayer", summary: "", category: target },
    });
    const transaction_spy = spy_on_transactions();

    await delete_conversation(doomed.conversation_id);

    expect({
      category_names: await category_names(),
      readwrite_scopes: readwrite_scopes_of(transaction_spy),
    }).toEqual({
      category_names: ["Target"],
      readwrite_scopes: [["conversation_categories", "conversations", "tool_results"]],
    });
  });

  test("`delete_conversation` also removes the conversation's `tool_results` rows.", async () => {
    const doomed = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    const survivor = await seed_conversation({ created_at: "2026-03-01T11:00:00.000Z" });
    const doomed_turn = stored_turn_of({ user_prompt: "A prompt", reply: "A reply" }, "2026-03-01T12:00:00.000Z", "discuss");
    const survivor_turn = stored_turn_of({ user_prompt: "A prompt", reply: "A reply" }, "2026-03-01T12:00:00.000Z", "discuss");
    for (const [conversation, turn] of [
      [doomed, doomed_turn],
      [survivor, survivor_turn],
    ] as const) {
      await commit_conversation_turn({
        conversation_id: conversation.conversation_id,
        turn,
        tool_results: to_stored_tool_results(turn.turn_id, [
          { tool_use_id: `toolu_${turn.turn_id}`, tool_name: "conversation_history_sort", result: { outcome: "ok", record: {} } },
        ]),
        staged_steps: [],
      });
    }

    await delete_conversation(doomed.conversation_id);

    const remaining = await read_tool_results_for_turns([doomed_turn.turn_id, survivor_turn.turn_id]);
    expect([...remaining.keys()]).toEqual([survivor_turn.turn_id]);
  });

  test("The ids of the categories the person folded shut on Home are stored as a JSON entry", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      sorted: { title: "Dune notes", summary: "", category: books },
    });
    await show_home();

    shelf_headers()[0]?.element.click();

    expect(stored_folded_category_ids()).toEqual([books.category_id]);
  });

  test("A category is open on a fresh install.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      sorted: { title: "Dune notes", summary: "", category: books },
    });

    await show_home();

    expect({
      stored_entry: stored_folded_category_ids(),
      header_folded: shelf_headers()[0]?.folded,
      row_hidden: shelf_rows()[0]?.hidden,
    }).toEqual({ stored_entry: null, header_folded: false, row_hidden: false });
  });

  test("Only the exceptions, the categories the person folded shut, are stored in `otis_dio_folded_categories`.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const music = await seed_category("Music", "2026-03-01T09:30:00.000Z");
    await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      sorted: { title: "Dune notes", summary: "", category: books },
    });
    await seed_conversation({
      created_at: "2026-03-01T11:00:00.000Z",
      sorted: { title: "Blue train", summary: "", category: music },
    });
    await show_home();

    shelf_headers()[1]?.element.click();

    expect(stored_folded_category_ids()).toEqual([music.category_id]);
  });

  test("The entry `otis_dio_folded_categories` goes with the last of the folded categories.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      sorted: { title: "Dune notes", summary: "", category: books },
    });
    await show_home();
    shelf_headers()[0]?.element.click();
    const after_folding = stored_folded_category_ids();

    shelf_headers()[0]?.element.click();

    expect({ after_folding, after_unfolding: stored_folded_category_ids() }).toEqual({
      after_folding: [books.category_id],
      after_unfolding: null,
    });
  });
});


async function seed_sorted_row(parts: {
  created_at: string;
  title: string;
  category: Stored_conversation_category;
  summary?: string;
}): Promise<Stored_conversation> {
  return seed_conversation({
    created_at: parts.created_at,
    sorted: { title: parts.title, summary: parts.summary ?? "", category: parts.category },
  });
}

async function seed_unsorted_row(created_at: string, first_prompt: string): Promise<Stored_conversation> {
  return seed_conversation({ created_at, turns: [{ user_prompt: first_prompt, reply: "Noted" }] });
}

function shelf_shows_title(title: string): boolean {
  return mount_point.querySelector(".home-shelf") !== null && shelf_titles().includes(title);
}

describe("The shelf", () => {
  test("The shelf has two regions: the categories region comes first, and below it the unsorted region.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    await seed_unsorted_row("2026-03-01T11:00:00.000Z", "A loose thought");

    await show_home();

    expect(read_shelf().map((entry) => entry.kind)).toEqual(["category_header", "row", "unsorted_heading", "row"]);
  });

  test("The categories region has one header per category.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const music = await seed_category("Music", "2026-03-01T09:30:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Foundation", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T12:00:00.000Z", title: "Blue train", category: music });

    await show_home();

    expect(shelf_headers().map((header) => header.name)).toEqual(["Books", "Music"]);
  });

  test("A category header carries the category's name.", async () => {
    const category = await seed_category("Sci-Fi & Fantasy", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category });

    await show_home();

    expect(shelf_headers()[0]?.element.textContent).toContain("Sci-Fi & Fantasy");
  });

  test("While the category is folded, its header carries its count.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Foundation", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T12:00:00.000Z", title: "Hyperion", category: books });
    await show_home();

    shelf_headers()[0]?.element.click();

    expect({ folded: shelf_headers()[0]?.folded, count: shelf_headers()[0]?.count_text }).toEqual({
      folded: true,
      count: "(3)",
    });
  });

  test("The conversations of a category follow its header, oldest first.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Gamma", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Alpha", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T12:00:00.000Z", title: "Beta", category: books });

    await show_home();

    expect(read_shelf().map((entry) => (entry.kind === "row" ? entry.title : entry.kind))).toEqual([
      "category_header",
      "Gamma",
      "Alpha",
      "Beta",
    ]);
  });

  test('The unsorted region has the heading "Unsorted" over the unsorted conversations.', async () => {
    await seed_unsorted_row("2026-03-01T10:00:00.000Z", "A loose thought");
    await seed_unsorted_row("2026-03-01T11:00:00.000Z", "Another loose thought");

    await show_home();

    expect(read_shelf().map((entry) => (entry.kind === "unsorted_heading" ? entry.text : entry.kind))).toEqual([
      "Unsorted",
      "row",
      "row",
    ]);
  });

  test("The unsorted conversations are listed newest first.", async () => {
    await seed_unsorted_row("2026-03-01T10:00:00.000Z", "first");
    await seed_unsorted_row("2026-03-01T11:00:00.000Z", "second");
    await seed_unsorted_row("2026-03-01T12:00:00.000Z", "third");

    await show_home();

    expect(shelf_titles()).toEqual(["third", "second", "first"]);
  });

  test("The unsorted region is never folded.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    await seed_unsorted_row("2026-03-01T11:00:00.000Z", "A loose thought");
    await seed_unsorted_row("2026-03-01T12:00:00.000Z", "Another loose thought");
    await show_home();
    shelf_headers()[0]?.element.click();

    read_shelf()
      .find((entry) => entry.kind === "unsorted_heading")
      ?.element.click();

    expect({
      unsorted_rows_hidden: shelf_rows()
        .filter((row) => row.title !== "Dune notes")
        .map((row) => row.hidden),
      folded_category_ids: stored_folded_category_ids(),
    }).toEqual({ unsorted_rows_hidden: [false, false], folded_category_ids: [books.category_id] });
  });

  test("A region is absent when empty.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const conversation = await seed_unsorted_row("2026-03-01T10:00:00.000Z", "A loose thought");
    await show_home();
    const with_only_unsorted = read_shelf().map((entry) => entry.kind);

    set_clock("2026-03-01T11:00:00.000Z");
    await sort_conversation(conversation.conversation_id, {
      title: "Dune notes",
      summary: "",
      category_id: books.category_id,
    });
    await show_home();

    expect({ with_only_unsorted, with_only_categories: read_shelf().map((entry) => entry.kind) }).toEqual({
      with_only_unsorted: ["unsorted_heading", "row"],
      with_only_categories: ["category_header", "row"],
    });
  });

  test("A category without conversations is not shown.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_category("Empty", "2026-03-01T09:30:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });

    await show_home();

    expect(shelf_headers().map((header) => header.name)).toEqual(["Books"]);
  });

  test("A row shows the conversation's date.", async () => {
    const conversation = await seed_unsorted_row("2026-03-01T10:15:00.000Z", "A loose thought");

    await show_home();

    expect(shelf_rows()[0]?.date).toBe(current_UI_strings().home.shelf_date(new Date(conversation.created_at)));
  });

  test("A row shows the conversation's shelf title.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });

    await show_home();

    expect(shelf_titles()).toEqual(["Dune notes"]);
  });

  test("When the conversation has a title, the shelf title is the title.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      turns: [{ user_prompt: "Tell me about Dune", reply: "A novel." }],
      sorted: { title: "Dune notes", summary: "", category: books },
    });

    await show_home();

    expect(shelf_titles()).toEqual(["Dune notes"]);
  });

  test("When the conversation has no title, the shelf title is its first prompt line.", async () => {
    await seed_unsorted_row("2026-03-01T10:00:00.000Z", "Tell me about Dune\nand about Arrakis");

    await show_home();

    expect(shelf_titles()).toEqual(["Tell me about Dune"]);
  });

  test("When the conversation has neither a title nor a first prompt line, the shelf title is the intent's question.", async () => {
    await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z", intent_id: "discuss" });

    await show_home();

    expect(shelf_titles()).toEqual([current_UI_strings().conversation_start.intent_questions.discuss]);
  });

  test('When the conversation has no title, no first prompt line and no intent question, the shelf title is "Untitled conversation".', async () => {
    await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z", intent_id: "an_intent_no_longer_offered" });

    await show_home();

    expect(shelf_titles()).toEqual(["Untitled conversation"]);
  });

  test("The row's tooltip carries the whole title and the summary.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const long_title = `A title far too long for one row: ${numbered_text("word", 40)}`;
    await seed_sorted_row({
      created_at: "2026-03-01T10:00:00.000Z",
      title: long_title,
      category: books,
      summary: "A summary of the conversation",
    });

    await show_home();

    expect(shelf_rows()[0]?.tooltip).toBe(`${long_title}\nA summary of the conversation`);
  });

  test("Positions follow creation order, and nothing reorders by activity.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const older_sorted = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      turns: [{ user_prompt: "An old question", reply: "An old answer" }],
      sorted: { title: "Older sorted", summary: "", category: books },
    });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Newer sorted", category: books });
    const older_unsorted = await seed_unsorted_row("2026-03-01T12:00:00.000Z", "Older unsorted");
    await seed_unsorted_row("2026-03-01T13:00:00.000Z", "Newer unsorted");

    await append_seeded_turn(
      older_sorted.conversation_id,
      { user_prompt: "A late question", reply: "A late answer" },
      "2026-03-09T10:00:00.000Z",
    );
    await append_seeded_turn(
      older_unsorted.conversation_id,
      { user_prompt: "A late question", reply: "A late answer" },
      "2026-03-09T10:05:00.000Z",
    );
    set_clock("2026-03-09T10:10:00.000Z");
    await sort_conversation(older_sorted.conversation_id, {
      title: "Older sorted",
      summary: "",
      category_id: books.category_id,
    });
    await show_home();

    expect(shelf_titles()).toEqual(["Older sorted", "Newer sorted", "Newer unsorted", "Older unsorted"]);
  });

  test("The grouping is the pure `build_shelf_regions`.", async () => {
    const alpha = await seed_category("Alpha", "2026-03-01T09:00:00.000Z");
    const beta = await seed_category("Beta", "2026-03-01T09:30:00.000Z");
    const in_beta_old = await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "b1", category: beta });
    const in_alpha = await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "a1", category: alpha });
    const in_beta_new = await seed_sorted_row({ created_at: "2026-03-01T12:00:00.000Z", title: "b2", category: beta });
    const loose_old = await seed_unsorted_row("2026-03-01T13:00:00.000Z", "loose one");
    const loose_new = await seed_unsorted_row("2026-03-01T14:00:00.000Z", "loose two");
    // Frozen inputs make any mutation by the grouping throw, so the test shows it is pure.
    const scrambled_conversations = Object.freeze(
      [loose_old, in_beta_new, loose_new, in_alpha, in_beta_old].map((conversation) => Object.freeze(conversation)),
    );
    const scrambled_categories = Object.freeze([beta, alpha].map((category) => Object.freeze(category)));

    const regions = build_shelf_regions(scrambled_conversations, scrambled_categories);

    expect({
      categories: regions.categories.map((group) => [
        group.category.name,
        group.conversations.map((conversation) => conversation.conversation_id),
      ]),
      unsorted: regions.unsorted.map((conversation) => conversation.conversation_id),
    }).toEqual({
      categories: [
        ["Alpha", [in_alpha.conversation_id]],
        ["Beta", [in_beta_old.conversation_id, in_beta_new.conversation_id]],
      ],
      unsorted: [loose_new.conversation_id, loose_old.conversation_id],
    });
  });

  test("`build_shelf_regions` treats a conversation whose category is unknown as unsorted, so nothing is hidden.", async () => {
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    set_clock("2026-03-01T11:00:00.000Z");
    await sort_conversation(conversation.conversation_id, {
      title: "Orphan",
      summary: "",
      category_id: crypto.randomUUID(),
    });

    const regions = build_shelf_regions(await read_all_conversations(), await read_all_categories());

    expect({
      categories: regions.categories.length,
      unsorted: regions.unsorted.map((unsorted) => unsorted.conversation_id),
    }).toEqual({ categories: 0, unsorted: [conversation.conversation_id] });
  });

  test("Every row ends in a delete control.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Foundation", category: books });
    await seed_unsorted_row("2026-03-01T12:00:00.000Z", "A loose thought");

    await show_home();

    expect({
      row_count: shelf_rows().length,
      rows_ending_in_a_delete_control: shelf_rows().filter(
        (row) =>
          row.element.lastElementChild === row.delete_button &&
          row.delete_button.title === current_UI_strings().home.delete_conversation,
      ).length,
    }).toEqual({ row_count: 3, rows_ending_in_a_delete_control: 3 });
  });

  test("Using a row's delete control shows a native confirm that names the shelf title.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    await show_home();
    const confirm_spy = answer_confirm(false);

    shelf_rows()[0]?.delete_button.click();

    expect({
      confirms_asked: confirm_spy.mock.calls.length,
      question_names_the_title: String(confirm_spy.mock.calls[0]?.[0]).includes("Dune notes"),
    }).toEqual({ confirms_asked: 1, question_names_the_title: true });
  });

  test("The native confirm states that deletion cannot be undone.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    await show_home();
    const confirm_spy = answer_confirm(false);

    shelf_rows()[0]?.delete_button.click();

    expect(confirm_spy.mock.calls[0]?.[0]).toMatch(/cannot be undone/);
  });

  test("On confirmation, `delete_conversation` runs.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const doomed = await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Doomed", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Keeper", category: books });
    await show_home();
    answer_confirm(true);

    shelf_rows()[0]?.delete_button.click();
    await wait_until(async () => (await read_conversation_by_id(doomed.conversation_id)) === null, "the deletion");
    await wait_until(() => mount_point.querySelector(".home-shelf") !== null && !shelf_shows_title("Doomed"), "Home");

    expect((await read_all_conversations()).map((conversation) => conversation.title)).toEqual(["Keeper"]);
  });

  test("On confirmation, Home re-renders in place.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Doomed", category: books });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Keeper", category: books });
    const navigate = await show_home();
    answer_confirm(true);

    shelf_rows()[0]?.delete_button.click();
    await wait_until(() => mount_point.querySelector(".home-shelf") !== null && !shelf_shows_title("Doomed"), "Home");

    expect({ navigations: navigate.mock.calls.length, titles: shelf_titles() }).toEqual({
      navigations: 0,
      titles: ["Keeper"],
    });
  });
});


// The cancel event is what a browser fires for Escape on a modal dialog.
function press_escape_on(dialog: HTMLDialogElement): void {
  dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
}

// A negative assertion needs a window long enough for the unwanted request to have been made.
async function wait_for_quiet(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50));
}

interface Labelled_section {
  label: string;
  body: string;
}

function split_into_labelled_sections(context: string): Labelled_section[] {
  const sections: { label: string; lines: string[] }[] = [];
  for (const line of context.split("\n")) {
    const label = /^([A-Z][A-Za-z ]*):$/.exec(line)?.[1];
    if (label !== undefined) {
      sections.push({ label, lines: [] });
    } else {
      sections[sections.length - 1]?.lines.push(line);
    }
  }
  return sections.map(({ label, lines }) => ({ label, body: lines.join("\n") }));
}

async function proposal_context_for(subject: Stored_conversation): Promise<Labelled_section[]> {
  return split_into_labelled_sections(
    build_sort_proposal_context(subject, await read_all_conversations(), await read_all_categories()),
  );
}

describe("Taxonomizing a conversation", () => {
  test("The fixed action Sort conversation on the Conversation page opens the taxonomy dialog.", async () => {
    const { conversation } = await seed_conversation_with_category();
    await show_conversation_page(conversation.conversation_id);

    sort_action().click();
    await wait_until(() => document.querySelector("dialog") !== null, "the taxonomy dialog");

    expect(document.querySelectorAll("dialog[open]")).toHaveLength(1);
  });

  test("The taxonomy dialog is a modal `<dialog>` on the document.", async () => {
    const { conversation } = await seed_conversation_with_category();
    const show_modal_spy = vi.spyOn(HTMLDialogElement.prototype, "showModal");

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect({
      is_a_dialog_element: view.dialog instanceof HTMLDialogElement,
      sits_on_the_document: view.dialog.parentElement === document.body,
      opened_as_modal: show_modal_spy.mock.contexts[0] === view.dialog,
    }).toEqual({ is_a_dialog_element: true, sits_on_the_document: true, opened_as_modal: true });
  });

  test('The taxonomy dialog is titled "Sort this conversation".', async () => {
    const { conversation } = await seed_conversation_with_category();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(view.dialog.querySelector("h2")?.textContent).toBe("Sort this conversation");
  });

  test("The taxonomy dialog has a title field.", async () => {
    const { conversation } = await seed_conversation_with_category();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect({ tag: view.title.tagName, type: view.title.type }).toEqual({ tag: "INPUT", type: "text" });
  });

  test("The taxonomy dialog has a summary field.", async () => {
    const { conversation } = await seed_conversation_with_category();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(view.summary.tagName).toBe("TEXTAREA");
  });

  test("The taxonomy dialog has a category select.", async () => {
    const { conversation } = await seed_conversation_with_category();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(view.category.tagName).toBe("SELECT");
  });

  test("The category select lists the existing categories in creation order.", async () => {
    write_stored_api_key(test_API_key);
    await seed_category("Zeta", "2026-03-01T09:00:00.000Z");
    const alpha = await seed_category("Alpha", "2026-03-01T09:30:00.000Z");
    await seed_category("Mid", "2026-03-01T10:00:00.000Z");
    const conversation = await seed_conversation({
      created_at: "2026-03-01T11:00:00.000Z",
      sorted: { title: "Opening", summary: "", category: alpha },
    });

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(option_texts_of(view.category).slice(0, -1)).toEqual(["Zeta", "Alpha", "Mid"]);
  });

  test('The category select has "New category…" as its last entry.', async () => {
    const { conversation } = await seed_conversation_with_category();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(option_texts_of(view.category).slice(-1)).toEqual([new_category_option_text]);
  });

  test('Choosing "New category…" reveals a name field.', async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view } = await open_sort_flow(conversation.conversation_id);
    const hidden_before = view.name_field.hidden;

    choose_option(view.category, new_category_option_text);

    expect({ hidden_before, hidden_after: view.name_field.hidden }).toEqual({
      hidden_before: true,
      hidden_after: false,
    });
  });

  test('The name field is shown only with "New category…".', async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view } = await open_sort_flow(conversation.conversation_id);
    choose_option(view.category, new_category_option_text);
    const shown_with_new_category = !view.name_field.hidden;

    choose_option(view.category, "Books");

    expect({ shown_with_new_category, shown_with_existing_category: !view.name_field.hidden }).toEqual({
      shown_with_new_category: true,
      shown_with_existing_category: false,
    });
  });

  test("The taxonomy dialog labels its fields Title, Summary, Category and Name, in this order.", async () => {
    const { conversation } = await seed_conversation_with_category();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(Array.from(view.dialog.querySelectorAll("label"), (label) => label.textContent)).toEqual([
      "Title",
      "Summary",
      "Category",
      "Name",
    ]);
  });

  test("The taxonomy dialog has the buttons Cancel, Propose again and Sort conversation, in this order.", async () => {
    const { conversation } = await seed_conversation_with_category();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(Array.from(view.dialog.querySelectorAll("button"), (button) => button.textContent)).toEqual([
      "Cancel",
      "Propose again",
      "Sort conversation",
    ]);
  });

  test("On a conversation without a category, the taxonomy dialog opens at once.", async () => {
    const { conversation } = await seed_conversation_without_category();
    hold_proposals();

    const { view } = await open_sort_flow(conversation.conversation_id);
    await wait_for_proposal_requests(1);

    expect({
      dialog_open: view.dialog.hasAttribute("open"),
      proposal_requests: model_fakes.create_message.mock.calls.length,
    }).toEqual({ dialog_open: true, proposal_requests: 1 });
  });

  test("On a conversation without a category, the taxonomy dialog opens with a quiet waiting line.", async () => {
    const { conversation } = await seed_conversation_without_category();
    hold_proposals();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(view.state_line.textContent).toBe(current_UI_strings().sort_dialog.waiting_line);
  });

  test("On a conversation without a category, the taxonomy dialog opens with the fields disabled.", async () => {
    const { conversation } = await seed_conversation_without_category();
    hold_proposals();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect([view.title, view.summary, view.category, view.name].map((control) => control.disabled)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  test("On a conversation without a category, the taxonomy dialog opens with Cancel enabled.", async () => {
    const { conversation } = await seed_conversation_without_category();
    hold_proposals();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(view.cancel.disabled).toBe(false);
  });

  test("On a conversation without a category, the taxonomy dialog fills in when the proposal lands.", async () => {
    const { conversation } = await seed_conversation_without_category();
    const held = hold_proposals();
    const { view } = await open_sort_flow(conversation.conversation_id);

    held.resolve(proposal_message({ title: "Dune notes", summary: "About Dune", category: "Books" }));
    await wait_for_proposal_to_settle(view);

    expect({
      title: view.title.value,
      summary: view.summary.value,
      category: selected_option_text_of(view.category),
      editable: !view.title.disabled,
    }).toEqual({ title: "Dune notes", summary: "About Dune", category: "Books", editable: true });
  });

  test('On a conversation without a category, the category select starts on "New category…".', async () => {
    const { conversation } = await seed_conversation_without_category();
    hold_proposals();

    const { view } = await open_sort_flow(conversation.conversation_id);

    expect(selected_option_text_of(view.category)).toBe(new_category_option_text);
  });

  test("When the proposal fails, no category is chosen.", async () => {
    const { conversation } = await seed_conversation_without_category();
    fail_proposals();
    const { view } = await open_sort_flow(conversation.conversation_id);

    await wait_for_proposal_to_settle(view);

    expect({ selected_category: selected_option_text_of(view.category), new_category_name: view.name.value }).toEqual({
      selected_category: new_category_option_text,
      new_category_name: "",
    });
  });

  test("A conversation that already has a category opens the taxonomy dialog prefilled from its stored fields", async () => {
    const { conversation } = await seed_conversation_with_category();
    answer_proposals_with({ title: "Another title", summary: "Another summary", category: "Music" });

    const { view } = await open_sort_flow(conversation.conversation_id);
    await wait_for_quiet();

    expect({
      title: view.title.value,
      summary: view.summary.value,
      category: selected_option_text_of(view.category),
      proposal_requests: model_fakes.create_message.mock.calls.length,
    }).toEqual({ title: "Dune notes", summary: "About Dune", category: "Books", proposal_requests: 0 });
  });

  test('"Propose again" runs a proposal call, whether or not the conversation already has a category.', async () => {
    const with_category = await seed_conversation_with_category();
    const without_category = await seed_conversation({
      created_at: "2026-03-02T10:00:00.000Z",
      turns: [{ user_prompt: "Tell me about Foundation", reply: "A series about psychohistory." }],
    });
    answer_proposals_with({ title: "Proposed", summary: "A proposal", category: "Books" });

    const first = await open_sort_flow(with_category.conversation.conversation_id);
    first.view.propose_again.click();
    await wait_for_proposal_requests(1);
    await wait_for_proposal_to_settle(first.view);
    const requests_with_category = model_fakes.create_message.mock.calls.length;
    first.view.cancel.click();
    await first.flow;

    const second = await open_sort_flow(without_category.conversation_id);
    await wait_for_proposal_to_settle(second.view);
    const requests_before_proposing_again = model_fakes.create_message.mock.calls.length;
    second.view.propose_again.click();
    await wait_for_proposal_requests(requests_before_proposing_again + 1);
    await wait_for_proposal_to_settle(second.view);

    expect({
      requests_with_category,
      requests_without_category: model_fakes.create_message.mock.calls.length - requests_before_proposing_again,
    }).toEqual({ requests_with_category: 1, requests_without_category: 1 });
  });

  test("Taxonomizing requires a title: when the title is missing, its validation line is shown.", async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view } = await open_sort_flow(conversation.conversation_id);
    enter_text(view.title, "   ");

    view.sort.click();

    expect({ line: view.state_line.textContent, dialog_still_open: view.dialog.isConnected }).toEqual({
      line: current_UI_strings().sort_dialog.title_required,
      dialog_still_open: true,
    });
  });

  test("Taxonomizing requires a category: when the category is missing, its validation line is shown.", async () => {
    const { conversation } = await seed_conversation_without_category();
    fail_proposals();
    const { view } = await open_sort_flow(conversation.conversation_id);
    await wait_for_proposal_to_settle(view);
    enter_text(view.title, "A title");

    view.sort.click();

    expect({ line: view.state_line.textContent, dialog_still_open: view.dialog.isConnected }).toEqual({
      line: current_UI_strings().sort_dialog.category_required,
      dialog_still_open: true,
    });
  });

  test("In the taxonomy dialog, the summary may be empty.", async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);
    enter_text(view.summary, "");

    view.sort.click();

    expect({ result: await flow, stored_summary: (await read_stored(conversation.conversation_id)).summary }).toEqual({
      result: "sorted",
      stored_summary: "",
    });
  });

  test("A new name that matches an existing category by the matching rule selects that category.", async () => {
    const { books, conversation } = await seed_conversation_without_category();
    fail_proposals();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);
    await wait_for_proposal_to_settle(view);
    enter_text(view.title, "A title");
    enter_text(view.name, "  bOOks ");

    view.sort.click();
    await flow;

    expect({
      category_names: await category_names(),
      filed_under: (await read_stored(conversation.conversation_id)).category_id,
    }).toEqual({ category_names: ["Books"], filed_under: books.category_id });
  });

  test("A proposal that fails leaves the fields empty and editable, with one quiet line saying so.", async () => {
    const { conversation } = await seed_conversation_without_category();
    fail_proposals();
    const { view } = await open_sort_flow(conversation.conversation_id);

    await wait_for_proposal_to_settle(view);

    expect({
      values: [view.title.value, view.summary.value, view.name.value],
      disabled_controls: [view.title, view.summary, view.category, view.name].filter((control) => control.disabled)
        .length,
      state_line: view.state_line.textContent,
    }).toEqual({ values: ["", "", ""], disabled_controls: 0, state_line: current_UI_strings().sort_dialog.failure_line });
  });

  test("A proposal that is refused leaves the fields empty and editable, with one quiet line saying so.", async () => {
    const { conversation } = await seed_conversation_without_category();
    refuse_proposals();
    const { view } = await open_sort_flow(conversation.conversation_id);

    await wait_for_proposal_to_settle(view);

    expect({
      values: [view.title.value, view.summary.value, view.name.value],
      disabled_controls: [view.title, view.summary, view.category, view.name].filter((control) => control.disabled)
        .length,
      state_line: view.state_line.textContent,
    }).toEqual({ values: ["", "", ""], disabled_controls: 0, state_line: current_UI_strings().sort_dialog.failure_line });
  });

  test("A proposal whose request removed the API key closes the taxonomy dialog.", async () => {
    const { conversation } = await seed_conversation_without_category();
    reject_proposals_as_unauthorized();
    const show_modal_spy = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const flow = run_sort_conversation_flow(conversation.conversation_id);
    open_flows.push(flow);

    const result = await flow;

    expect({
      flow_result: result,
      dialog_was_opened: show_modal_spy.mock.calls.length,
      dialog_in_the_document: document.querySelector("dialog") !== null,
      stored_API_key: read_stored_api_key(),
    }).toEqual({ flow_result: "cancelled", dialog_was_opened: 1, dialog_in_the_document: false, stored_API_key: null });
  });

  test("A proposal whose request removed the API key makes the page leave for the technical configuration.", async () => {
    const { conversation } = await seed_conversation_without_category();
    reject_proposals_as_unauthorized();
    const navigate = await show_conversation_page(conversation.conversation_id);

    sort_action().click();
    await wait_until(() => navigate.mock.calls.length > 0, "the page to leave");

    expect(navigate).toHaveBeenCalledWith({ name: "technical_config" });
  });

  test("Escape cancels the taxonomy dialog.", async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);

    press_escape_on(view.dialog);

    expect({ flow_result: await flow, dialog_in_the_document: document.querySelector("dialog") !== null }).toEqual({
      flow_result: "cancelled",
      dialog_in_the_document: false,
    });
  });

  test("A backdrop click cancels the taxonomy dialog.", async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);

    view.dialog.click();

    expect({ flow_result: await flow, dialog_in_the_document: document.querySelector("dialog") !== null }).toEqual({
      flow_result: "cancelled",
      dialog_in_the_document: false,
    });
  });

  test("Enter in a text field submits the taxonomy dialog.", async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);

    press_key(view.title, { key: "Enter" });

    expect(await flow).toBe("sorted");
  });

  test("Ctrl+Enter in the summary submits the taxonomy dialog.", async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);

    press_key(view.summary, { key: "Enter", ctrlKey: true });

    expect(await flow).toBe("sorted");
  });

  test('On "Sort conversation", the flow creates the category if it is new.', async () => {
    const { conversation } = await seed_conversation_without_category();
    fail_proposals();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);
    await wait_for_proposal_to_settle(view);
    enter_text(view.title, "A title");
    enter_text(view.name, "Fresh Shelf");

    view.sort.click();
    await flow;

    expect(await category_names()).toEqual(["Books", "Fresh Shelf"]);
  });

  test('On "Sort conversation", the flow calls `sort_conversation`.', async () => {
    const { books, conversation } = await seed_conversation_without_category();
    fail_proposals();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);
    await wait_for_proposal_to_settle(view);
    enter_text(view.title, "A title");
    enter_text(view.summary, "A summary");
    choose_option(view.category, "Books");
    set_clock("2026-04-01T09:00:00.000Z");

    view.sort.click();
    await flow;

    const stored = await read_stored(conversation.conversation_id);
    expect({
      title: stored.title,
      summary: stored.summary,
      category_id: stored.category_id,
      sorted_at: stored.sorted_at,
    }).toEqual({
      title: "A title",
      summary: "A summary",
      category_id: books.category_id,
      sorted_at: "2026-04-01T09:00:00.000Z",
    });
  });

  test('On "Sort conversation", the flow closes the taxonomy dialog.', async () => {
    const { conversation } = await seed_conversation_with_category();
    const { view, flow } = await open_sort_flow(conversation.conversation_id);

    view.sort.click();
    await flow;

    expect(document.querySelector("dialog")).toBeNull();
  });

  test('After "Sort conversation", the Conversation page shows the new title and category.', async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "Fresh title", summary: "A summary", category: "Brand New Shelf" });
    await show_conversation_page(conversation.conversation_id);
    sort_action().click();
    await wait_until(() => document.querySelector("dialog") !== null, "the taxonomy dialog");
    const view = read_sort_dialog();
    await wait_for_proposal_to_settle(view);

    view.sort.click();
    await wait_until(() => page_title_text() === "Fresh title", "the page to show the new title");

    expect({ title: page_title_text(), category: page_category_text() }).toEqual({
      title: "Fresh title",
      category: "Brand New Shelf",
    });
  });

  test("The taxonomy dialog reports its outcome.", async () => {
    const categories = [await seed_category("Books", "2026-03-01T09:00:00.000Z")];
    const open_dialog = async () => {
      const outcome = open_sort_conversation_dialog({
        categories,
        initial_values: null,
        request_proposal: async () => ({ status: "failed", detail: "The network is down." }),
      });
      open_flows.push(outcome);
      const view = read_sort_dialog();
      await wait_for_proposal_to_settle(view);
      return { outcome, view };
    };
    const sorting = await open_dialog();
    choose_option(sorting.view.category, new_category_option_text);
    enter_text(sorting.view.name, "Fresh Shelf");
    enter_text(sorting.view.title, "A title");
    enter_text(sorting.view.summary, "A summary");
    sorting.view.sort.click();
    const sorted_outcome = await sorting.outcome;
    const cancelling = await open_dialog();

    cancelling.view.cancel.click();

    expect([sorted_outcome, await cancelling.outcome]).toEqual([
      { action: "sort", title: "A title", summary: "A summary", category: { kind: "new", name: "Fresh Shelf" } },
      { action: "cancel" },
    ]);
  });

  test("Persistence stays with the flow, not with the taxonomy dialog.", async () => {
    const { conversation } = await seed_conversation_without_category();
    const stored_before = {
      category_names: await category_names(),
      conversation: await read_stored(conversation.conversation_id),
    };
    const outcome = open_sort_conversation_dialog({
      categories: await read_all_categories(),
      initial_values: null,
      request_proposal: async () => ({ status: "failed", detail: "The network is down." }),
    });
    open_flows.push(outcome);
    const view = read_sort_dialog();
    await wait_for_proposal_to_settle(view);
    enter_text(view.name, "Fresh Shelf");
    enter_text(view.title, "A title");

    view.sort.click();
    await outcome;

    expect({
      category_names: await category_names(),
      conversation: await read_stored(conversation.conversation_id),
    }).toEqual(stored_before);
  });

  test("`request_sort_proposal` makes the taxonomy proposal as one structured-output call on the auxiliary model.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "A title", summary: "A summary", category: "Books" });

    await request_sort_proposal(test_API_key, conversation, [conversation], [], "English");

    const request = model_fakes.create_message.mock.calls[0]?.[0] as Message_create_params | undefined;
    expect({
      calls: model_fakes.create_message.mock.calls.length,
      model: request?.model,
      format: request?.output_config?.format?.type,
    }).toEqual({ calls: 1, model: auxiliary_model, format: "json_schema" });
  });

  test("The usage purpose of the taxonomy proposal call is `sort_proposal`.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "A title", summary: "A summary", category: "Books" });

    await request_sort_proposal(test_API_key, conversation, [conversation], [], "English");

    expect(read_usage_records().map((record) => record.purpose)).toEqual(["sort_proposal"]);
  });

  test("The taxonomy proposal returns a title, a summary and a category name, all required.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "A title", summary: "A summary", category: "Books" });

    await request_sort_proposal(test_API_key, conversation, [conversation], [], "English");

    const request = model_fakes.create_message.mock.calls[0]?.[0] as Message_create_params | undefined;
    const schema = request?.output_config?.format?.schema as
      | { required?: string[]; properties?: Record<string, unknown> }
      | undefined;
    expect({
      required: [...(schema?.required ?? [])].sort(),
      properties: Object.keys(schema?.properties ?? {}).sort(),
    }).toEqual({ required: ["category", "summary", "title"], properties: ["category", "summary", "title"] });
  });

  test("Every field of the taxonomy proposal is trimmed.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "  A title \n", summary: "\tA summary  ", category: "  Books " });

    const outcome = await request_sort_proposal(test_API_key, conversation, [conversation], [], "English");

    expect(outcome).toEqual({
      status: "proposed",
      proposal: { title: "A title", summary: "A summary", category: "Books" },
    });
  });

  test("The instruction of the taxonomy proposal has the interface language as a slot.", () => {
    const instruction = build_sort_proposal_instruction("Klingon-in-Latin-script");

    expect({
      names_the_language: instruction.includes("Klingon-in-Latin-script"),
      slots_left_unfilled: instruction.includes("{{"),
    }).toEqual({ names_the_language: true, slots_left_unfilled: false });
  });

  test("The instruction asks for the title, the summary and a new category name in the interface language.", async () => {
    const { conversation } = await seed_conversation_without_category();
    write_language("deutsch");
    answer_proposals_with({ title: "A title", summary: "A summary", category: "Books" });
    open_flows.push(run_sort_conversation_flow(conversation.conversation_id));

    await wait_for_proposal_requests(1);

    expect(proposal_request_content()).toContain(language_hint_for_locale("deutsch"));
  });

  test("The context of the taxonomy proposal has two labelled sections", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books });
    const subject = await seed_conversation({
      created_at: "2026-03-01T11:00:00.000Z",
      turns: [{ user_prompt: "Why is the sky blue?", reply: "Because of Rayleigh scattering." }],
    });

    const sections = await proposal_context_for(subject);

    expect({
      labels_in_all: sections.length,
      first_label: sections[0]?.label,
      overview_lists_the_other_conversation: sections[0]?.body.includes("Dune notes"),
      transcript_holds_the_subject: sections[1]?.body.includes("Why is the sky blue?"),
    }).toEqual({
      labels_in_all: 2,
      first_label: "Conversation history overview",
      overview_lists_the_other_conversation: true,
      transcript_holds_the_subject: true,
    });
  });

  test("The conversation history overview leaves out the conversation being taxonomized.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Other title", category: books });
    const subject = await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Self title", category: books });

    const sections = await proposal_context_for(subject);

    expect({
      lists_the_other: sections[0]?.body.includes("Other title"),
      lists_the_subject_by_title: sections[0]?.body.includes("Self title"),
      lists_the_subject_by_id: sections[0]?.body.includes(subject.conversation_id),
    }).toEqual({ lists_the_other: true, lists_the_subject_by_title: false, lists_the_subject_by_id: false });
  });

  test("The conversation history overview lists every category with its conversations and their summaries", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const music = await seed_category("Music", "2026-03-01T09:30:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Dune notes", category: books, summary: "About Dune" });
    await seed_sorted_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Foundation", category: books, summary: "Psychohistory" });
    await seed_sorted_row({ created_at: "2026-03-01T12:00:00.000Z", title: "Blue train", category: music, summary: "Coltrane" });
    await seed_unsorted_row("2026-03-01T13:00:00.000Z", "Why is the sky blue?");
    const subject = await seed_unsorted_row("2026-03-01T14:00:00.000Z", "Tell me about Arrakis");

    const sections = await proposal_context_for(subject);

    expect(
      first_marker_out_of_order(sections[0]?.body ?? "", [
        "Books",
        "Dune notes",
        "About Dune",
        "Foundation",
        "Psychohistory",
        "Music",
        "Blue train",
        "Coltrane",
        "Why is the sky blue?",
      ]),
    ).toBeNull();
  });

  test("In the abbreviated transcript, every prompt is whole.", async () => {
    const long_prompt = `A pasted document:\n${numbered_text("line", 400)}`;
    const subject = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      turns: [{ user_prompt: long_prompt, reply: "Noted." }],
    });

    const sections = await proposal_context_for(subject);

    expect(sections[1]?.body.includes(long_prompt)).toBe(true);
  });

  test("In the abbreviated transcript, every reply is cut to its head.", async () => {
    const long_reply = numbered_text("reply", 600);
    const subject = await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      turns: [{ user_prompt: "Tell me everything.", reply: long_reply }],
    });

    const sections = await proposal_context_for(subject);

    expect({
      holds_the_head: sections[1]?.body.includes(long_reply.slice(0, 60)),
      holds_the_tail: sections[1]?.body.includes(long_reply.slice(-60)),
    }).toEqual({ holds_the_head: true, holds_the_tail: false });
  });

  test("The returned category name goes through the matching rule.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "A title", summary: "A summary", category: "  bOOKS " });
    const { view } = await open_sort_flow(conversation.conversation_id);

    await wait_for_proposal_to_settle(view);

    expect(selected_option_text_of(view.category)).toBe("Books");
  });

  test("When the returned category name matches no existing category by the matching rule, it means a new category.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "A title", summary: "A summary", category: "Brand New Shelf" });
    const { view } = await open_sort_flow(conversation.conversation_id);

    await wait_for_proposal_to_settle(view);

    expect({
      selected_category: selected_option_text_of(view.category),
      new_category_name: view.name.value,
      name_field_shown: !view.name_field.hidden,
    }).toEqual({ selected_category: new_category_option_text, new_category_name: "Brand New Shelf", name_field_shown: true });
  });
});


const history_read_tool_names = [
  conversation_history_overview_tool_name,
  conversation_history_read_tool_name,
  conversation_history_search_tool_name,
];

function minutes_after(base: string, minutes: number): string {
  return new Date(Date.parse(base) + minutes * 60_000).toISOString();
}

function tool_definition_named(tool_name: string) {
  return must_find(
    conversation_history_read_tools.find((tool) => tool.name === tool_name),
    `the tool definition ${tool_name}`,
  );
}

function schema_properties_of(tool_name: string): Record<string, { type?: string; enum?: string[] }> {
  return (tool_definition_named(tool_name).input_schema.properties ?? {}) as Record<
    string,
    { type?: string; enum?: string[] }
  >;
}

function overview_of(tools: History_tools, uncapped: boolean): Promise<Tool_result_payload> {
  return tools.call(conversation_history_overview_tool_name, { uncapped });
}

function read_of(tools: History_tools, conversation_id: string, uncapped: boolean): Promise<Tool_result_payload> {
  return tools.call(conversation_history_read_tool_name, { conversation_id, uncapped });
}

function parts_missing_from(text: string, parts: readonly string[]): string[] {
  return parts.filter((part) => !text.includes(part));
}

describe("Otis reads the history", () => {
  test("A read-only tool bundle, whose tools are the read tools, rides every conversation turn", async () => {
    const beside_the_read_tools = [
      ...notebook_tools.map((tool) => tool.name),
      person_information_write_tool_name,
      read_otis_manual_tool_name,
      ruse_generator_tool_name,
      read_realm_tool_name,
    ];
    const missing_by_intent: Record<string, string[]> = {};
    for (const [index, intent] of available_intents.entries()) {
      const conversation = await seed_conversation({
        created_at: minutes_after("2026-03-01T10:00:00.000Z", index),
        intent_id: intent.intent_id,
      });
      script_model([reply_step("Noted.")]);
      await run_turn({ conversation_id: conversation.conversation_id, intent_id: intent.intent_id });
      const carried = tool_names_of(turn_requests[turn_requests.length - 1]);
      missing_by_intent[intent.intent_id] = [...history_read_tool_names, ...beside_the_read_tools].filter(
        (name) => !carried.includes(name),
      );
    }

    expect({
      bundle_tools: conversation_history_read_tool_bundle("any_conversation", create_turn_write_set()).tools.map(
        (tool) => tool.name,
      ),
      missing_by_intent,
    }).toEqual({
      bundle_tools: history_read_tool_names,
      missing_by_intent: Object.fromEntries(available_intents.map((intent) => [intent.intent_id, []])),
    });
  });

  test("The read-only tool bundle does not ride the meeting.", async () => {
    write_stored_api_key(test_API_key);
    script_model([reply_step("Hello.")]);
    render_meet_otis_step(mount_point, vi.fn<Navigate>());
    await wait_until(() => mount_point.querySelector("textarea") !== null, "the meeting");
    enter_text(must_find(mount_point.querySelector("textarea"), "the text area of the meeting"), "Hello Otis");
    must_find(
      Array.from(mount_point.querySelectorAll("button")).find((button) => button.textContent === "Send"),
      "the Send button of the meeting",
    ).click();
    await wait_until(async () => (await read_meeting("meet_otis"))?.turns.length === 1, "the meeting turn");

    const carried = tool_names_of(turn_requests[0]);

    expect({
      carries_the_notebook: carried.includes(notebook_tools[0]?.name ?? ""),
      history_read_tools_carried: carried.filter((name) => history_read_tool_names.includes(name)),
    }).toEqual({ carries_the_notebook: true, history_read_tools_carried: [] });
  });

  test("The read tools evaluate over a snapshot of every stored conversation and category.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const music = await seed_category("Music", "2026-03-01T09:30:00.000Z");
    const in_books = await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "Dune notes", category: books });
    const in_music = await seed_sorted_row({ created_at: "2026-03-03T12:00:00.000Z", title: "Blue train", category: music });
    const loose = await seed_unsorted_row("2026-03-04T12:00:00.000Z", "Why is the sky blue?");
    const tools = await open_history_tools();

    const overview = await overview_of(tools, true);

    expect(
      parts_missing_from(overview.text, [
        "Books",
        "Music",
        "Dune notes",
        "Blue train",
        "Why is the sky blue?",
        in_books.conversation_id,
        in_music.conversation_id,
        loose.conversation_id,
      ]),
    ).toEqual([]);
  });

  test("The snapshot is read once per call.", async () => {
    const tools = await open_history_tools();
    const snapshot_spy = vi.spyOn(tools.write_set, "read_history_snapshot");

    await overview_of(tools, false);
    const reads_after_the_first_call = snapshot_spy.mock.calls.length;
    await search_history(tools, "anything");

    expect({ reads_after_the_first_call, reads_after_the_second_call: snapshot_spy.mock.calls.length }).toEqual({
      reads_after_the_first_call: 1,
      reads_after_the_second_call: 2,
    });
  });

  test("The read tools leave the active conversation out of everything.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "Dune notes", category: books });
    const tools = await open_history_tools({
      turns: [{ user_prompt: "Quokka facts please", reply: "Quokkas are small marsupials." }],
      sorted: { title: "Active quokka title", summary: "Active summary", category: books },
    });

    const overview = await overview_of(tools, true);
    const search = await search_history(tools, "quokka");

    expect({
      overview_lists_the_previous_conversation: overview.text.includes("Dune notes"),
      overview_mentions_the_active_title: overview.text.includes("Active quokka title"),
      overview_mentions_the_active_id: overview.text.includes(tools.active_conversation_id),
      search_hits: hit_ids_of(search.text),
    }).toEqual({
      overview_lists_the_previous_conversation: true,
      overview_mentions_the_active_title: false,
      overview_mentions_the_active_id: false,
      search_hits: [],
    });
  });

  test("The results of the read tools reach Otis only.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "Dune notes", category: books });
    const active = await seed_conversation({ created_at: "2026-06-01T00:00:00.000Z" });
    script_model([
      tool_round({ name: conversation_history_overview_tool_name, input: { uncapped: false } }),
      reply_step("Here is what I see."),
    ]);
    await run_turn({ conversation_id: active.conversation_id, intent_id: "discuss" });

    const turn = await last_turn_of(active.conversation_id);

    expect({
      results_in_the_transcript: tool_result_texts_of(turn).length,
      stored_tool_result_rows: (await stored_tool_results_of(turn)).length,
    }).toEqual({ results_in_the_transcript: 1, stored_tool_result_rows: 0 });
  });

  test("Every call of a read tool lands in the diagnostics log.", async () => {
    const tools = await open_history_tools();

    await overview_of(tools, false);
    await read_of(tools, "no-such-conversation", false);
    await search_history(tools, "anything");

    expect(model_fakes.log_tool_call.mock.calls.map(([logged]) => logged.tool_name)).toEqual(history_read_tool_names);
  });

  test("Every read tool takes `uncapped`, a required boolean.", async () => {
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const tools = await open_history_tools();

    const rejected_when_not_a_boolean = [
      await tools.call(conversation_history_overview_tool_name, { uncapped: "yes" }),
      await tools.call(conversation_history_read_tool_name, { conversation_id: previous.conversation_id, uncapped: "yes" }),
      await tools.call(conversation_history_search_tool_name, { ...search_input("thought"), uncapped: "yes" }),
    ].map((result) => result.is_error);

    expect({
      declared: history_read_tool_names.map((tool_name) => ({
        tool_name,
        type: schema_properties_of(tool_name)["uncapped"]?.type,
        required: (tool_definition_named(tool_name).input_schema.required ?? []).includes("uncapped"),
      })),
      rejected_when_not_a_boolean,
    }).toEqual({
      declared: history_read_tool_names.map((tool_name) => ({ tool_name, type: "boolean", required: true })),
      rejected_when_not_a_boolean: [true, true, true],
    });
  });

  test("`conversation_history_overview(uncapped)` answers every category with its conversations", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const music = await seed_category("Music", "2026-03-01T09:30:00.000Z");
    const dune = await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "Dune notes", category: books, summary: "About Dune" });
    const foundation = await seed_sorted_row({ created_at: "2026-03-05T12:00:00.000Z", title: "Foundation", category: books, summary: "Psychohistory" });
    const train = await seed_sorted_row({ created_at: "2026-03-09T12:00:00.000Z", title: "Blue train", category: music, summary: "Coltrane" });
    const tools = await open_history_tools();

    const overview = await overview_of(tools, true);

    expect(
      first_marker_out_of_order(overview.text, [
        "Books",
        local_date_of(dune.created_at),
        "Dune notes",
        "About Dune",
        local_date_of(foundation.created_at),
        "Foundation",
        "Psychohistory",
        "Music",
        local_date_of(train.created_at),
        "Blue train",
        "Coltrane",
      ]),
    ).toBeNull();
  });

  test("`conversation_history_overview(uncapped)` then answers the unsorted conversations by date and first prompt line.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const dune = await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "Dune notes", category: books });
    const loose = await seed_unsorted_row("2026-03-09T12:00:00.000Z", "Why is the sky blue?\nI keep wondering about it.");
    const tools = await open_history_tools();

    const overview = await overview_of(tools, true);

    expect({
      out_of_order: first_marker_out_of_order(overview.text, [
        "Books",
        local_date_of(dune.created_at),
        "Dune notes",
        local_date_of(loose.created_at),
        "Why is the sky blue?",
      ]),
      shows_the_second_line: overview.text.includes("I keep wondering"),
    }).toEqual({ out_of_order: null, shows_the_second_line: false });
  });

  test('`conversation_history_read(conversation_id, uncapped)` answers one previous conversation', async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const sorted = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [
        { user_prompt: "Tell me about Dune", reply: "A novel about Arrakis." },
        { user_prompt: "And its sequels?", reply: "Messiah follows." },
      ],
      sorted: { title: "Dune notes", summary: "About Dune", category: books },
    });
    const loose = await seed_conversation({
      created_at: "2026-03-05T12:00:00.000Z",
      turns: [{ user_prompt: "Why is the sky blue?", reply: "Rayleigh scattering." }],
    });
    const tools = await open_history_tools();

    const sorted_text = (await read_of(tools, sorted.conversation_id, false)).text;
    const loose_text = (await read_of(tools, loose.conversation_id, false)).text;

    expect({
      sorted_out_of_order: first_marker_out_of_order(sorted_text, [
        local_date_of(sorted.created_at),
        "Dune notes",
        "Books",
        "About Dune",
        "Turn 1",
        "Tell me about Dune",
        "A novel about Arrakis.",
        "Turn 2",
        "And its sequels?",
        "Messiah follows.",
      ]),
      unsorted_out_of_order: first_marker_out_of_order(loose_text, [
        local_date_of(loose.created_at),
        "Why is the sky blue?",
        "unsorted",
        "Turn 1",
        "Why is the sky blue?",
        "Rayleigh scattering.",
      ]),
    }).toEqual({ sorted_out_of_order: null, unsorted_out_of_order: null });
  });

  test("In the transcript of `conversation_history_read`, every prompt is whole.", async () => {
    const long_prompt = numbered_text("prompt", 800);
    const previous = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: long_prompt, reply: "Noted." }],
    });
    const tools = await open_history_tools();

    const result = await read_of(tools, previous.conversation_id, false);

    expect(result.text.includes(long_prompt)).toBe(true);
  });

  test("`conversation_history_read` answers an error for a missing id.", async () => {
    const tools = await open_history_tools();

    const result = await tools.call(conversation_history_read_tool_name, { uncapped: false });

    expect(result.is_error).toBe(true);
  });

  test("`conversation_history_read` answers an error for the active conversation itself.", async () => {
    const tools = await open_history_tools();

    const result = await read_of(tools, tools.active_conversation_id, false);

    expect(result.is_error).toBe(true);
  });

  test("`conversation_history_read` answers an error for an unknown id.", async () => {
    const tools = await open_history_tools();

    const result = await read_of(tools, crypto.randomUUID(), false);

    expect(result.is_error).toBe(true);
  });

  test("`conversation_history_search(query, mode, case_sensitive, uncapped)` searches the titles, summaries, prompts and replies of every previous conversation.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const by_title = await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "A title with titlemark inside", category: books });
    const by_summary = await seed_sorted_row({ created_at: "2026-03-03T12:00:00.000Z", title: "Plain", category: books, summary: "A summary with summarymark inside" });
    const by_prompt = await seed_unsorted_row("2026-03-04T12:00:00.000Z", "A prompt with promptmark inside");
    const by_reply = await seed_conversation({
      created_at: "2026-03-05T12:00:00.000Z",
      turns: [{ user_prompt: "A plain question", reply: "A reply with replymark inside" }],
    });
    const tools = await open_history_tools();

    const found: string[][] = [];
    for (const marker of ["titlemark", "summarymark", "promptmark", "replymark"]) {
      found.push(hit_ids_of((await search_history(tools, marker)).text));
    }

    expect(found).toEqual([
      [by_title.conversation_id],
      [by_summary.conversation_id],
      [by_prompt.conversation_id],
      [by_reply.conversation_id],
    ]);
  });

  test("`mode` reads `query` one of four ways: `phrase`, `any_word`, `all_words` or `regex`.", async () => {
    const tools = await open_history_tools();

    const unknown_mode = await tools.call(conversation_history_search_tool_name, {
      ...search_input("anything"),
      mode: "fuzzy",
    });

    expect({
      declared_modes: schema_properties_of(conversation_history_search_tool_name)["mode"]?.enum,
      unknown_mode_is_an_error: unknown_mode.is_error,
    }).toEqual({ declared_modes: ["phrase", "any_word", "all_words", "regex"], unknown_mode_is_an_error: true });
  });

  test("With `mode` `phrase`, `query` is read as one run of characters, a substring match.", async () => {
    const black_holes = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "Tell me about black holes");
    await seed_unsorted_row("2026-03-03T12:00:00.000Z", "A black cat fell into a hole");
    const shouted = await seed_unsorted_row("2026-03-04T12:00:00.000Z", "BLACK HOLE physics");
    const tools = await open_history_tools();

    const result = await search_history(tools, "black hole", { mode: "phrase" });

    expect(hit_ids_of(result.text).sort()).toEqual([black_holes.conversation_id, shouted.conversation_id].sort());
  });

  test("With `mode` `any_word`, `query` is split on whitespace.", async () => {
    const with_apple = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "An apple a day");
    const with_banana = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Banana bread");
    await seed_unsorted_row("2026-03-04T12:00:00.000Z", "Cherry pie");
    const tools = await open_history_tools();

    const result = await search_history(tools, "apple \t banana", { mode: "any_word" });

    expect(hit_ids_of(result.text).sort()).toEqual([with_apple.conversation_id, with_banana.conversation_id].sort());
  });

  test("With `mode` `all_words`, `query` is split on whitespace.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const with_both = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: "A plain question", reply: "A banana is mentioned here" }],
      sorted: { title: "Apple notes", summary: "", category: books },
    });
    await seed_unsorted_row("2026-03-03T12:00:00.000Z", "An apple a day");
    await seed_unsorted_row("2026-03-04T12:00:00.000Z", "Banana bread");
    const tools = await open_history_tools();

    const result = await search_history(tools, "apple \t banana", { mode: "all_words" });

    expect(hit_ids_of(result.text)).toEqual([with_both.conversation_id]);
  });

  test("With `mode` `regex`, `query` is read as a JavaScript regular expression.", async () => {
    const grey = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A grey sky");
    const gray = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "A gray day");
    await seed_unsorted_row("2026-03-04T12:00:00.000Z", "A green field");
    const tools = await open_history_tools();

    const result = await search_history(tools, "gr[ae]y", { mode: "regex" });

    expect(hit_ids_of(result.text).sort()).toEqual([grey.conversation_id, gray.conversation_id].sort());
  });

  test("With `mode` `regex`, an invalid pattern is returned as an error carrying the engine's message.", async () => {
    const tools = await open_history_tools();
    const invalid_pattern = "(unclosed";
    const engine_reason = (() => {
      try {
        new RegExp(invalid_pattern);
        return "";
      } catch (error) {
        return String(error instanceof Error ? error.message : error).split(": ").pop() ?? "";
      }
    })();

    const result = await search_history(tools, invalid_pattern, { mode: "regex" });

    expect({ is_error: result.is_error, carries_the_engine_reason: engine_reason !== "" && result.text.includes(engine_reason) }).toEqual({
      is_error: true,
      carries_the_engine_reason: true,
    });
  });

  test("`case_sensitive` applies to every mode.", async () => {
    await seed_unsorted_row("2026-03-02T12:00:00.000Z", "An apple pie");
    const tools = await open_history_tools();
    const hits_by_mode: Record<string, number[]> = {};

    for (const mode of ["phrase", "any_word", "all_words", "regex"] as const) {
      hits_by_mode[mode] = [
        hit_ids_of((await search_history(tools, "Apple", { mode, case_sensitive: true })).text).length,
        hit_ids_of((await search_history(tools, "Apple", { mode, case_sensitive: false })).text).length,
      ];
    }

    expect(hits_by_mode).toEqual({ phrase: [0, 1], any_word: [0, 1], all_words: [0, 1], regex: [0, 1] });
  });

  test("`mode` and `case_sensitive` are both required.", async () => {
    const tools = await open_history_tools();
    const without_mode = { query: "anything", case_sensitive: false, uncapped: false };
    const without_case_sensitive = { query: "anything", mode: "phrase", uncapped: false };

    const results = [
      await tools.call(conversation_history_search_tool_name, without_mode),
      await tools.call(conversation_history_search_tool_name, without_case_sensitive),
    ];

    expect({
      declared_required: (tool_definition_named(conversation_history_search_tool_name).input_schema.required ?? []).filter(
        (name) => name === "mode" || name === "case_sensitive",
      ),
      calls_without_either_are_errors: results.map((result) => result.is_error),
    }).toEqual({ declared_required: ["mode", "case_sensitive"], calls_without_either_are_errors: [true, true] });
  });

  test("The intro line of the result of `conversation_history_search` names the reading", async () => {
    await seed_unsorted_row("2026-03-02T12:00:00.000Z", "An apple a day");
    const tools = await open_history_tools();
    const intros: string[] = [];

    for (const mode of ["phrase", "any_word", "all_words", "regex"] as const) {
      for (const case_sensitive of [true, false]) {
        const result = await search_history(tools, "apple", { mode, case_sensitive });
        intros.push(result.text.split("\n").filter((line) => line.trim() !== "")[1] ?? "");
      }
    }

    expect({ readings: intros.length, distinct_intro_lines: new Set(intros).size }).toEqual({
      readings: 8,
      distinct_intro_lines: 8,
    });
  });

  test("The hits of `conversation_history_search` come newest first.", async () => {
    const oldest = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A needle in a haystack");
    const middle = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Another needle");
    const newest = await seed_unsorted_row("2026-03-04T12:00:00.000Z", "One more needle");
    const tools = await open_history_tools();

    const result = await search_history(tools, "needle");

    expect(hit_ids_of(result.text)).toEqual([newest.conversation_id, middle.conversation_id, oldest.conversation_id]);
  });

  test("Each hit has its date, shelf title, category, id and match count.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const sorted_hit = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: "spice spice spice", reply: "Noted" }],
      sorted: { title: "Dune notes", summary: "", category: books },
    });
    const unsorted_hit = await seed_unsorted_row("2026-03-05T12:00:00.000Z", "Spice trade routes");
    const tools = await open_history_tools();

    const result = await search_history(tools, "spice");

    const hit_line_of = (conversation: Stored_conversation): string =>
      result.text.split("\n").find((line) => line.includes(`conversation_id: ${conversation.conversation_id}`)) ?? "";
    expect({
      sorted_hit_misses: parts_missing_from(hit_line_of(sorted_hit), [
        local_date_of(sorted_hit.created_at),
        "Dune notes",
        "Books",
        sorted_hit.conversation_id,
        "3 match",
      ]),
      unsorted_hit_misses: parts_missing_from(hit_line_of(unsorted_hit), [
        local_date_of(unsorted_hit.created_at),
        "Spice trade routes",
        unsorted_hit.conversation_id,
        "1 match",
      ]),
    }).toEqual({ sorted_hit_misses: [], unsorted_hit_misses: [] });
  });

  test("An excerpt taken from a title names its source `Title`.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "A title with titlemark inside", category: books });
    const tools = await open_history_tools();

    const result = await search_history(tools, "titlemark");

    expect(excerpt_labels_of(result.text)).toEqual(["Title"]);
  });

  test("An excerpt taken from a summary names its source `Summary`.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "Plain", category: books, summary: "A summary with summarymark inside" });
    const tools = await open_history_tools();

    const result = await search_history(tools, "summarymark");

    expect(excerpt_labels_of(result.text)).toEqual(["Summary"]);
  });

  test("An excerpt taken from a prompt names its source `Turn <n>, Person`.", async () => {
    await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [
        { user_prompt: "A plain first question", reply: "A plain first answer" },
        { user_prompt: "A second question with promptmark inside", reply: "A plain second answer" },
      ],
    });
    const tools = await open_history_tools();

    const result = await search_history(tools, "promptmark");

    expect(excerpt_labels_of(result.text)).toEqual(["Turn 2, Person"]);
  });

  test("An excerpt taken from a reply names its source `Turn <n>, Otis`.", async () => {
    await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [
        { user_prompt: "A plain first question", reply: "A plain first answer" },
        { user_prompt: "A plain second question", reply: "A second answer with replymark inside" },
      ],
    });
    const tools = await open_history_tools();

    const result = await search_history(tools, "replymark");

    expect(excerpt_labels_of(result.text)).toEqual(["Turn 2, Otis"]);
  });

  test("A cap shortens the result and never the stored conversation.", async () => {
    const long_reply = numbered_text("reply", 600);
    const previous = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: "Tell me everything.", reply: long_reply }],
    });
    const stored_before = await read_stored(previous.conversation_id);
    const tools = await open_history_tools();

    const capped = await read_of(tools, previous.conversation_id, false);
    const uncapped = await read_of(tools, previous.conversation_id, true);

    expect({
      capped_result_holds_the_whole_reply: capped.text.includes(long_reply),
      uncapped_result_holds_the_whole_reply: uncapped.text.includes(long_reply),
      stored_conversation_unchanged: JSON.stringify(await read_stored(previous.conversation_id)) === JSON.stringify(stored_before),
    }).toEqual({
      capped_result_holds_the_whole_reply: false,
      uncapped_result_holds_the_whole_reply: true,
      stored_conversation_unchanged: true,
    });
  });

  test("The tool description states the value of each cap.", () => {
    const caps_missing_from = (tool_name: string, caps: readonly number[]): number[] =>
      caps.filter((cap) => !new RegExp(`\\b${cap}\\b`).test(tool_definition_named(tool_name).description ?? ""));

    expect({
      overview: caps_missing_from(conversation_history_overview_tool_name, [max_first_prompt_line_length]),
      read: caps_missing_from(conversation_history_read_tool_name, [read_tool_reply_head_length, max_first_prompt_line_length]),
      search: caps_missing_from(conversation_history_search_tool_name, [
        search_result_cap,
        excerpts_per_conversation,
        excerpt_radius,
        max_first_prompt_line_length,
      ]),
    }).toEqual({ overview: [], read: [], search: [] });
  });

  test("`read_tool_reply_head_length` is the cap for each reply of `conversation_history_read`.", async () => {
    const first_reply = numbered_text("first", 600);
    const second_reply = numbered_text("second", 600);
    const previous = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [
        { user_prompt: "First question", reply: first_reply },
        { user_prompt: "Second question", reply: second_reply },
      ],
    });
    const tools = await open_history_tools();

    const result = await read_of(tools, previous.conversation_id, false);

    expect(
      [first_reply, second_reply].map((reply) => ({
        holds_exactly_the_head: result.text.includes(reply.slice(0, read_tool_reply_head_length)),
        holds_one_character_more: result.text.includes(reply.slice(0, read_tool_reply_head_length + 1)),
      })),
    ).toEqual([
      { holds_exactly_the_head: true, holds_one_character_more: false },
      { holds_exactly_the_head: true, holds_one_character_more: false },
    ]);
  });

  test("`search_result_cap` is the cap for the conversations one search lists.", async () => {
    const seeded: Stored_conversation[] = [];
    for (let index = 0; index < search_result_cap + 3; index += 1) {
      seeded.push(await seed_unsorted_row(minutes_after("2026-03-02T12:00:00.000Z", index), `A needle number ${index}`));
    }
    const tools = await open_history_tools();

    const capped = await search_history(tools, "needle", { uncapped: false });
    const uncapped = await search_history(tools, "needle", { uncapped: true });

    const newest_first = [...seeded].reverse().map((conversation) => conversation.conversation_id);
    expect({
      capped_hits: hit_ids_of(capped.text),
      uncapped_hit_count: hit_ids_of(uncapped.text).length,
    }).toEqual({ capped_hits: newest_first.slice(0, search_result_cap), uncapped_hit_count: search_result_cap + 3 });
  });

  test("`excerpts_per_conversation` is a cap for the excerpts of a hit.", async () => {
    await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: Array.from(Array(excerpts_per_conversation + 2).keys(), (index) => ({
        user_prompt: `A question with a needle, number ${index}`,
        reply: "A plain answer",
      })),
    });
    const tools = await open_history_tools();

    const capped = await search_history(tools, "needle", { uncapped: false });
    const uncapped = await search_history(tools, "needle", { uncapped: true });

    expect({
      capped_excerpts: excerpt_labels_of(capped.text).length,
      uncapped_excerpts: excerpt_labels_of(uncapped.text).length,
    }).toEqual({ capped_excerpts: excerpts_per_conversation, uncapped_excerpts: excerpts_per_conversation + 2 });
  });

  test("`excerpt_radius` is a cap for the excerpts of a hit.", async () => {
    await seed_unsorted_row("2026-03-02T12:00:00.000Z", `${"x".repeat(200)}needle${"z".repeat(200)}`);
    const tools = await open_history_tools();

    const result = await search_history(tools, "needle", { uncapped: false });

    const excerpt = result.text.split("\n").find((line) => /^ {2}Turn 1, Person/.test(line)) ?? "";
    expect({ characters_before: longest_run_of("x", excerpt), characters_after: longest_run_of("z", excerpt) }).toEqual({
      characters_before: excerpt_radius,
      characters_after: excerpt_radius,
    });
  });

  test("`max_first_prompt_line_length` is the cap for the first prompt line that stands in for a missing title.", async () => {
    await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: "q".repeat(max_first_prompt_line_length + 100), reply: "A reply with zebramark inside" }],
    });
    const tools = await open_history_tools();

    const overview = await overview_of(tools, false);
    const search = await search_history(tools, "zebramark", { uncapped: false });
    const uncapped_overview = await overview_of(tools, true);

    expect({
      capped_overview: longest_run_of("q", overview.text),
      capped_search: longest_run_of("q", search.text),
      uncapped_overview: longest_run_of("q", uncapped_overview.text),
    }).toEqual({
      capped_overview: max_first_prompt_line_length,
      capped_search: max_first_prompt_line_length,
      uncapped_overview: max_first_prompt_line_length + 100,
    });
  });

  test("`max_first_prompt_line_length` caps the first prompt line on the shelf row as well.", async () => {
    await seed_unsorted_row("2026-03-02T12:00:00.000Z", "q".repeat(max_first_prompt_line_length + 100));

    await show_home();

    expect(shelf_titles()).toEqual(["q".repeat(max_first_prompt_line_length) + "…"]);
  });

  test("`uncapped: true` lifts every cap.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const limit_breaker = `${"x".repeat(200)}needle${"z".repeat(200)}`;
    const long_reply = `needle ${numbered_text("tail", 400)}`;
    const subject = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [
        { user_prompt: limit_breaker, reply: long_reply },
        ...Array.from(Array(excerpts_per_conversation).keys(), (index) => ({
          user_prompt: `Again a needle, number ${index}`,
          reply: "A plain answer",
        })),
      ],
    });
    for (let index = 0; index < search_result_cap + 1; index += 1) {
      await seed_sorted_row({
        created_at: minutes_after("2026-03-03T12:00:00.000Z", index),
        title: `A needle on shelf ${index}`,
        category: books,
      });
    }
    const tools = await open_history_tools();

    const read = await read_of(tools, subject.conversation_id, true);
    const overview = await overview_of(tools, true);
    const search = await search_history(tools, "needle", { uncapped: true });

    expect({
      read_reply_whole: read.text.includes(long_reply),
      overview_title_whole: overview.text.includes(limit_breaker),
      search_hits: hit_ids_of(search.text).length,
      search_reply_excerpt_whole: search.text.includes(long_reply),
      search_turn_excerpts: excerpt_labels_of(search.text).filter((label) => label.startsWith("Turn")).length,
    }).toEqual({
      read_reply_whole: true,
      overview_title_whole: true,
      search_hits: search_result_cap + 2,
      search_reply_excerpt_whole: true,
      search_turn_excerpts: excerpts_per_conversation + 2,
    });
  });

  test("Each result that shows conversation content begins with the frame line", async () => {
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const tools = await open_history_tools();
    const names_a_cap = (result: Text_tool_result): boolean => /capped/i.test(first_line_of(result.text));

    expect({
      overview: names_a_cap(await overview_of(tools, false)),
      read: names_a_cap(await read_of(tools, previous.conversation_id, false)),
      search: names_a_cap(await search_history(tools, "thought")),
      search_miss: names_a_cap(await search_history(tools, "no such text anywhere")),
      read_error: names_a_cap(await read_of(tools, crypto.randomUUID(), false)),
    }).toEqual({ overview: true, read: true, search: true, search_miss: false, read_error: false });
  });

  test("Every cut is stated", async () => {
    const short = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: "A short question", reply: "A short answer" }],
    });
    const tools = await open_history_tools();
    const read_without_a_cut = first_line_of((await read_of(tools, short.conversation_id, false)).text);
    const overview_without_a_cut = first_line_of((await overview_of(tools, false)).text);
    const long = await seed_conversation({
      created_at: "2026-03-03T12:00:00.000Z",
      turns: [{ user_prompt: "q".repeat(max_first_prompt_line_length + 50), reply: numbered_text("reply", 600) }],
    });

    const read_with_a_cut = first_line_of((await read_of(tools, long.conversation_id, false)).text);
    const overview_with_a_cut = first_line_of((await overview_of(tools, false)).text);
    const search_with_a_cut = first_line_of((await search_history(tools, "question")).text);

    expect({
      read: [read_with_a_cut !== read_without_a_cut, read_with_a_cut.includes("uncapped: true")],
      overview: [overview_with_a_cut !== overview_without_a_cut, overview_with_a_cut.includes("uncapped: true")],
      search: search_with_a_cut.includes("uncapped: true"),
    }).toEqual({ read: [true, true], overview: [true, true], search: true });
  });

  test('After a cut, the frame line of `conversation_history_read` is "Capped: <parts>. The stored conversation is complete. Call again with uncapped: true to see everything whole."', async () => {
    const previous = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: "Tell me everything.", reply: numbered_text("reply", 600) }],
    });
    const tools = await open_history_tools();

    const result = await read_of(tools, previous.conversation_id, false);

    expect(first_line_of(result.text)).toMatch(
      /^Capped: .+\. The stored conversation is complete\. Call again with uncapped: true to see everything whole\.$/,
    );
  });

  test("Every foreign text in a result, that is prompts, replies, titles, summaries and category names, has its `<on_screen>` markers escaped.", async () => {
    const category = await seed_category("Cat <on_screen>c</on_screen>", "2026-03-01T09:00:00.000Z");
    await seed_category("Plain", "2026-03-01T09:30:00.000Z");
    const sorted = await seed_conversation({
      created_at: "2026-03-02T12:00:00.000Z",
      turns: [{ user_prompt: "Prompt <on_screen>p</on_screen> fox", reply: "Reply <on_screen>r</on_screen> fox" }],
      sorted: { title: "Title <on_screen>t</on_screen> fox", summary: "Summary <on_screen>s</on_screen> fox", category },
    });
    await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Loose <on_screen>l</on_screen> fox");
    const tools = await open_history_tools();
    const rename = (category_name: string, new_name: string) =>
      tools.call(conversation_history_rename_category_tool_name, rename_call(category_name, new_name).input);

    const results = {
      overview: await overview_of(tools, true),
      read: await read_of(tools, sorted.conversation_id, true),
      search: await search_history(tools, "fox", { uncapped: true }),
      rename_of_an_unknown_category: await rename("No such category", "Another name"),
      rename_to_the_same_name: await rename("Cat <on_screen>c</on_screen>", "Cat <on_screen>c</on_screen>"),
      rename_to_a_name_another_category_holds: await rename("Plain", "cat <on_screen>c</on_screen>"),
    };

    const per_result = (describe_result: (result: Tool_result_payload) => boolean) =>
      Object.fromEntries(Object.entries(results).map(([name, result]) => [name, describe_result(result)]));
    const for_every_result = (answer: boolean) =>
      Object.fromEntries(Object.keys(results).map((name) => [name, answer]));
    expect({
      raw_markers: per_result((result) => /<\/?on_screen>/.test(result.text)),
      content_kept: per_result((result) => result.text.includes("on_screen")),
    }).toEqual({ raw_markers: for_every_result(false), content_kept: for_every_result(true) });
  });
});


const history_write_tool_names = [
  conversation_history_sort_tool_name,
  conversation_history_move_tool_name,
  conversation_history_rename_category_tool_name,
];

function sort_call(conversation_id: string, category_name: string, title = "A title"): Scripted_tool_call {
  return {
    name: conversation_history_sort_tool_name,
    input: { conversation_id, title, summary: "A summary", category_name },
  };
}

function move_call(conversation_ids: string[], category_name: string): Scripted_tool_call {
  return { name: conversation_history_move_tool_name, input: { conversation_ids, category_name } };
}

function rename_call(category_name: string, new_name: string): Scripted_tool_call {
  return { name: conversation_history_rename_category_tool_name, input: { category_name, new_name } };
}

describe("Otis restructures the history", () => {
  test('A write bundle rides the turn of the "What have we talked about?" conversation, the intent `talked_about`, alone.', async () => {
    const write_tools_carried_by_intent: Record<string, string[]> = {};
    for (const [index, intent] of available_intents.entries()) {
      const conversation = await seed_conversation({
        created_at: minutes_after("2026-03-01T10:00:00.000Z", index),
        intent_id: intent.intent_id,
      });
      script_model([reply_step("Noted.")]);
      await run_turn({ conversation_id: conversation.conversation_id, intent_id: intent.intent_id });
      const carried = tool_names_of(turn_requests[turn_requests.length - 1]);
      write_tools_carried_by_intent[intent.intent_id] = history_write_tool_names.filter((name) => carried.includes(name));
    }

    expect(write_tools_carried_by_intent).toEqual(
      Object.fromEntries(
        available_intents.map((intent) => [intent.intent_id, intent.intent_id === "talked_about" ? history_write_tool_names : []]),
      ),
    );
  });

  test("Categories are addressed by name through the matching rule.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const tools = await open_history_tools();

    const result = await tools.call(conversation_history_move_tool_name, {
      conversation_ids: [previous.conversation_id],
      category_name: "  bOOKS ",
    });

    expect(ok_record_of(result)).toMatchObject({ category_name: "Books", category_created: false });
  });

  test("Conversations are addressed by id.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const first = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "Same opening");
    await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Same opening");
    const tools = await open_history_tools();

    const by_id = await tools.call(conversation_history_sort_tool_name, sort_call(first.conversation_id, "Books").input);
    const by_the_text_it_opens_with = await tools.call(
      conversation_history_sort_tool_name,
      sort_call("Same opening", "Books").input,
    );

    expect([entry_of(by_id).outcome, entry_of(by_the_text_it_opens_with).outcome]).toEqual(["ok", "error"]);
  });

  test("Each call resolves to a result and an effect.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const active = await seed_conversation({ created_at: "2026-06-01T00:00:00.000Z", intent_id: "talked_about" });
    const snapshot = await read_conversation_history_snapshot(active.conversation_id);

    const succeeding = evaluate_conversation_history_write_tool(
      snapshot,
      tool_use_block(conversation_history_sort_tool_name, sort_call(previous.conversation_id, "Books").input),
    );
    const failing = evaluate_conversation_history_write_tool(
      snapshot,
      tool_use_block(conversation_history_sort_tool_name, sort_call(crypto.randomUUID(), "Books").input),
    );

    expect({
      succeeding: [succeeding.result.outcome, succeeding.effect.kind],
      failing: [failing.result.outcome, failing.effect.kind],
    }).toEqual({ succeeding: ["ok", "sort"], failing: ["error", "none"] });
  });

  test("The effect of a call is staged in the turn's `Turn_write_set`.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const tools = await open_history_tools();
    const staged_before = tools.write_set.staged_steps().length;

    await tools.call(conversation_history_sort_tool_name, sort_call(previous.conversation_id, "Books").input);
    const staged_after_a_succeeding_call = tools.write_set.staged_steps().length;
    await tools.call(conversation_history_sort_tool_name, sort_call(crypto.randomUUID(), "Books").input);

    expect([staged_before, staged_after_a_succeeding_call, tools.write_set.staged_steps().length]).toEqual([0, 1, 1]);
  });

  test("A new category becomes a record when it is staged.", async () => {
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const tools = await open_history_tools();
    set_clock("2026-06-01T01:00:00.000Z");

    await tools.call(conversation_history_sort_tool_name, sort_call(previous.conversation_id, "Fresh Shelf").input);
    const overlaid = await tools.write_set.read_history_snapshot(tools.active_conversation_id);

    const staged = overlaid.categories.find((category) => category.name === "Fresh Shelf");
    expect({
      staged_record: staged ? { has_an_id: staged.category_id !== "", created_at: staged.created_at } : null,
      conversation_points_to_it:
        overlaid.conversations.find((conversation) => conversation.conversation_id === previous.conversation_id)
          ?.category_id === staged?.category_id,
      stored_categories: await category_names(),
    }).toEqual({
      staged_record: { has_an_id: true, created_at: "2026-06-01T01:00:00.000Z" },
      conversation_points_to_it: true,
      stored_categories: [],
    });
  });

  test("A later call in the same turn finds a staged new category by name.", async () => {
    const first = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const second = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Another loose thought");
    const tools = await open_history_tools();

    const first_result = await tools.call(conversation_history_sort_tool_name, sort_call(first.conversation_id, "Fresh Shelf").input);
    const second_result = await tools.call(conversation_history_move_tool_name, {
      conversation_ids: [second.conversation_id],
      category_name: "  fresh   shelf ",
    });

    expect({
      first_created_it: ok_record_of(first_result)["category_created"],
      second_created_it: ok_record_of(second_result)["category_created"],
      staged_category_names: (await tools.write_set.read_history_snapshot(tools.active_conversation_id)).categories.map(
        (category) => category.name,
      ),
    }).toEqual({ first_created_it: true, second_created_it: false, staged_category_names: ["Fresh Shelf"] });
  });

  test("The read tools see every staged write through the overlay `apply_staged_history_writes`.", async () => {
    const old_shelf = await seed_category("Old", "2026-03-01T09:00:00.000Z");
    const first = await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "A before", category: old_shelf });
    const second = await seed_sorted_row({ created_at: "2026-03-03T12:00:00.000Z", title: "B before", category: old_shelf });
    const tools = await open_history_tools();
    set_clock("2026-06-01T01:00:00.000Z");
    await tools.call(conversation_history_sort_tool_name, sort_call(first.conversation_id, "Fresh Shelf", "A after").input);
    set_clock("2026-06-01T02:00:00.000Z");
    await tools.call(conversation_history_move_tool_name, {
      conversation_ids: [second.conversation_id],
      category_name: "Other Shelf",
    });
    await tools.call(conversation_history_rename_category_tool_name, rename_call("Fresh Shelf", "Renamed Shelf").input);

    const overview = await overview_of(tools, true);

    expect({
      out_of_order: first_marker_out_of_order(overview.text, ["Renamed Shelf", "A after", "Other Shelf", "B before"]),
      mentions_what_the_writes_replaced: ["Old", "Fresh Shelf", "A before"].filter((name) => overview.text.includes(name)),
      stored_category_names: await category_names(),
    }).toEqual({ out_of_order: null, mentions_what_the_writes_replaced: [], stored_category_names: ["Old"] });
  });

  test("The staged writes commit together with the turn when it ends in a reply.", async () => {
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    let title_while_the_turn_runs: string | undefined = "not observed";

    const { active_conversation_id } = await run_history_turn([
      tool_round(sort_call(previous.conversation_id, "Books", "Filed title")),
      reply_step("Filed.", async () => {
        title_while_the_turn_runs = (await read_stored(previous.conversation_id)).title;
      }),
    ]);

    expect({
      title_while_the_turn_runs,
      title_after_the_turn: (await read_stored(previous.conversation_id)).title,
      turns_of_the_active_conversation: (await read_stored(active_conversation_id)).turns.length,
    }).toEqual({
      title_while_the_turn_runs: undefined,
      title_after_the_turn: "Filed title",
      turns_of_the_active_conversation: 1,
    });
  });

  test("`conversation_history_sort(conversation_id, title, summary, category_name)` has the same effect as the taxonomy dialog.", async () => {
    write_stored_api_key(test_API_key);
    const target = await seed_category("Target", "2026-03-01T09:00:00.000Z");
    const via_dialog = await seed_unsorted_row("2026-03-02T10:00:00.000Z", "A question for the dialog");
    const via_tool = await seed_unsorted_row("2026-03-02T11:00:00.000Z", "A question for the tool");
    fail_proposals();
    set_clock("2026-04-01T09:00:00.000Z");
    const { view, flow } = await open_sort_flow(via_dialog.conversation_id);
    await wait_for_proposal_to_settle(view);
    enter_text(view.title, "A title");
    enter_text(view.summary, "A summary");
    choose_option(view.category, "Target");
    view.sort.click();
    await flow;

    await run_history_turn([tool_round(sort_call(via_tool.conversation_id, "Target")), reply_step("Filed.")], "2026-04-01T09:00:00.000Z");

    const taxonomy_of = (conversation: Stored_conversation) => ({
      title: conversation.title,
      summary: conversation.summary,
      category_id: conversation.category_id,
      sorted_at: conversation.sorted_at,
    });
    const same_effect = {
      title: "A title",
      summary: "A summary",
      category_id: target.category_id,
      sorted_at: "2026-04-01T09:00:00.000Z",
    };
    expect({
      via_dialog: taxonomy_of(await read_stored(via_dialog.conversation_id)),
      via_tool: taxonomy_of(await read_stored(via_tool.conversation_id)),
    }).toEqual({ via_dialog: same_effect, via_tool: same_effect });
  });

  test("An unmatched category name in `conversation_history_sort` creates the category.", async () => {
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");

    await run_history_turn([tool_round(sort_call(previous.conversation_id, "Brand New Shelf")), reply_step("Filed.")]);

    const created = (await read_all_categories())[0];
    expect({
      category_names: await category_names(),
      filed_under_it: (await read_stored(previous.conversation_id)).category_id === created?.category_id,
    }).toEqual({ category_names: ["Brand New Shelf"], filed_under_it: true });
  });

  test("`conversation_history_move(conversation_ids, category_name)` takes `conversation_ids` as a deduplicated list.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const first = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const second = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Another loose thought");
    const tools = await open_history_tools();

    const result = await tools.call(conversation_history_move_tool_name, {
      conversation_ids: [first.conversation_id, first.conversation_id, second.conversation_id],
      category_name: "Books",
    });

    expect(ok_record_of(result)["conversation_count"]).toBe(2);
  });

  test("When `conversation_history_move` moves the last conversation out of a category, the emptied category vanishes.", async () => {
    const old_shelf = await seed_category("Old", "2026-03-01T09:00:00.000Z");
    const target = await seed_category("Target", "2026-03-01T09:30:00.000Z");
    const last_one = await seed_sorted_row({ created_at: "2026-03-02T12:00:00.000Z", title: "Last one", category: old_shelf });
    await seed_sorted_row({ created_at: "2026-03-03T12:00:00.000Z", title: "Stayer", category: target });

    await run_history_turn([tool_round(move_call([last_one.conversation_id], "Target")), reply_step("Moved.")]);

    expect(await category_names()).toEqual(["Target"]);
  });

  test("An unmatched name in `conversation_history_move` creates a category.", async () => {
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");

    await run_history_turn([tool_round(move_call([previous.conversation_id], "Brand New Shelf")), reply_step("Moved.")]);

    const created = (await read_all_categories())[0];
    expect({
      category_names: await category_names(),
      moved_into_it: (await read_stored(previous.conversation_id)).category_id === created?.category_id,
    }).toEqual({ category_names: ["Brand New Shelf"], moved_into_it: true });
  });

  test("`conversation_history_rename_category(category_name, new_name)` refuses an unknown category, listing the existing ones.", async () => {
    await seed_category("Alpha", "2026-03-01T09:00:00.000Z");
    await seed_category("Beta", "2026-03-01T09:30:00.000Z");
    const tools = await open_history_tools();

    const result = await tools.call(conversation_history_rename_category_tool_name, rename_call("Gamma", "Delta").input);

    const entry = entry_of(result);
    expect({
      outcome: entry.outcome,
      lists_the_existing_ones: entry.outcome === "error" && entry.detail.includes("Alpha") && entry.detail.includes("Beta"),
    }).toEqual({ outcome: "error", lists_the_existing_ones: true });
  });

  test("`conversation_history_rename_category` refuses an unchanged name.", async () => {
    await seed_category("Alpha", "2026-03-01T09:00:00.000Z");
    const tools = await open_history_tools();

    const result = await tools.call(conversation_history_rename_category_tool_name, rename_call("Alpha", "Alpha").input);

    expect(entry_of(result).outcome).toBe("error");
  });

  test("`conversation_history_rename_category` refuses a name another category holds.", async () => {
    await seed_category("Alpha", "2026-03-01T09:00:00.000Z");
    await seed_category("Beta", "2026-03-01T09:30:00.000Z");
    const tools = await open_history_tools();

    const result = await tools.call(conversation_history_rename_category_tool_name, rename_call("Alpha", "beta").input);

    expect(entry_of(result).outcome).toBe("error");
  });

  test("`conversation_history_rename_category` allows a change of case.", async () => {
    await seed_category("Alpha", "2026-03-01T09:00:00.000Z");

    const { tool_results } = await run_history_turn([tool_round(rename_call("Alpha", "ALPHA")), reply_step("Renamed.")]);

    expect({ outcome: tool_results[0]?.result.outcome, category_names: await category_names() }).toEqual({
      outcome: "ok",
      category_names: ["ALPHA"],
    });
  });

  test("Every write shows in chat as one statement ahead of Otis's reply.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const first = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const second = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Another loose thought");
    const { active_conversation_id, turn } = await run_history_turn([
      tool_round(sort_call(first.conversation_id, "Books", "Dune notes"), move_call([second.conversation_id], "Books")),
      reply_step("Everything is filed."),
    ]);
    await mark_turn_revealed(active_conversation_id, turn.turn_id);

    await show_conversation_page(active_conversation_id);

    const strings = current_UI_strings().conversation_history;
    const blocks = Array.from(must_find(mount_point.querySelector(".otis-reply"), "the reply").children, (child) => ({
      is_a_statement: child.classList.contains("tool-statement"),
      text: child.textContent?.trim() ?? "",
    }));
    expect(blocks).toEqual([
      { is_a_statement: true, text: strings.sorted_into("Dune notes", "Books") },
      { is_a_statement: true, text: strings.moved_into(1, "Books") },
      { is_a_statement: false, text: "Everything is filed." },
    ]);
  });

  test("The dispatch of a write returns an entry.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const tools = await open_history_tools();

    const succeeding = await tools.call(conversation_history_sort_tool_name, sort_call(previous.conversation_id, "Books").input);
    const failing = await tools.call(conversation_history_sort_tool_name, sort_call(crypto.randomUUID(), "Books").input);

    expect([entry_of(succeeding).outcome, entry_of(failing).outcome]).toEqual(["ok", "error"]);
  });

  test("The record of a write lands in `tool_results` when the turn commits.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");

    const { tool_results } = await run_history_turn([
      tool_round(sort_call(previous.conversation_id, "Books", "Dune notes")),
      reply_step("Filed."),
    ]);

    expect(tool_results).toMatchObject([
      {
        tool_name: conversation_history_sort_tool_name,
        result: { outcome: "ok", record: { title: "Dune notes", category_name: "Books" } },
      },
    ]);
  });

  test("The renderer registered in the tool entry registry turns the entry into one sentence for the person", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_category("Alpha", "2026-03-01T09:30:00.000Z");
    const first = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");
    const second = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Another loose thought");
    const { tool_results } = await run_history_turn([
      tool_round(sort_call(first.conversation_id, "Books", "Dune notes"), move_call([second.conversation_id], "Books"), rename_call("Alpha", "Omega")),
      reply_step("Done."),
    ]);
    write_language("deutsch");

    const sentences = render_entries_to_person(tool_results);

    const german = UI_strings_for_locale("deutsch").conversation_history;
    expect([...sentences].sort()).toEqual(
      [german.sorted_into("Dune notes", "Books"), german.moved_into(1, "Books"), german.renamed_category("Alpha", "Omega")].sort(),
    );
  });

  test("The text to Otis wraps the same sentence in `<on_screen>`.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");

    const { turn } = await run_history_turn([
      tool_round(sort_call(previous.conversation_id, "Books", "Dune notes")),
      reply_step("Filed."),
    ]);

    const text_to_otis = tool_result_texts_of(turn)[0] ?? "";
    expect({
      opens_with_the_marker: text_to_otis.startsWith("<on_screen>"),
      closes_with_the_marker: text_to_otis.endsWith("</on_screen>"),
      wrapped_sentence: text_to_otis.replace(/^<on_screen>/, "").replace(/<\/on_screen>$/, "").trim(),
    }).toEqual({
      opens_with_the_marker: true,
      closes_with_the_marker: true,
      wrapped_sentence: current_UI_strings().conversation_history.sorted_into("Dune notes", "Books"),
    });
  });

  test("An error's detail goes to Otis alone.", async () => {
    await seed_category("Books", "2026-03-01T09:00:00.000Z");

    const { turn, tool_results } = await run_history_turn([
      tool_round(sort_call(crypto.randomUUID(), "Books")),
      reply_step("That did not work."),
    ]);

    const stored_result = tool_results[0]?.result;
    const text_to_otis = tool_result_texts_of(turn)[0] ?? "";
    expect({
      otis_receives_the_detail: stored_result?.outcome === "error" && text_to_otis === stored_result.detail,
      wrapped_for_the_screen: text_to_otis.includes("<on_screen>"),
      shown_to_the_person: render_entries_to_person(tool_results),
    }).toEqual({ otis_receives_the_detail: true, wrapped_for_the_screen: false, shown_to_the_person: [] });
  });
});
