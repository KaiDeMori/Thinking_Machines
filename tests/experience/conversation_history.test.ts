import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import {
  drive_tool_loop,
  type Text_tool_result,
  type Tool_dispatch,
  type Tool_result_payload,
} from "@src/anthropic/anthropic_client_seam";
import type { Message, Message_create_params, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Navigate } from "@src/app_router";
import {
  conversation_history_overview_tool_name,
  conversation_history_read_tool_bundle,
  conversation_history_read_tool_name,
  conversation_history_search_tool_name,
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
} from "@src/conversation_history/conversation_history_write_tools";
import { build_shelf_regions, max_first_prompt_line_length } from "@src/conversation_history/shelf";
import { run_sort_conversation_flow, type Sort_conversation_flow_result } from "@src/conversation_history/sort_conversation_flow";
import { request_sort_proposal } from "@src/conversation_history/sort_proposal";
import { UI_strings_for_locale, current_UI_strings } from "@src/localisation/current_UI_strings";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import {
  registered_conversation_turn,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { available_intents, find_intent_by_id, type Intent_id } from "@src/otis/otis_prose_layers";
import { render_entries_to_person } from "@src/otis/tool_entry_registry";
import { compose_tool_bundles } from "@src/otis/tool_composition";
import { create_turn_write_set } from "@src/otis/turn_write_set";
import { render_conversation_page } from "@src/pages/conversation_page";
import { render_home_page } from "@src/pages/home_page";
import {
  create_category,
  read_all_categories,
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
import { write_language } from "@src/storage/preference_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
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

beforeEach(() => {
  // Only Date is faked: stored timestamps become exact and ordered by the test, while fake-indexeddb and the polling keep running on real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  set_clock("2026-01-01T00:00:00.000Z");
  vi.stubGlobal("indexedDB", new IDBFactory());
  localStorage.clear();
  vi.spyOn(console, "log").mockImplementation(() => {});
  model_fakes.create_message.mockReset();
  model_fakes.run_tool_turn.mockReset();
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
  sorted?: { title: string; summary: string; category: Stored_conversation_category };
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
    set_clock(parts.created_at);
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

function model_message(parts: { content: unknown[]; stop_reason: string }): Message {
  return {
    id: `msg_${crypto.randomUUID()}`,
    type: "message",
    role: "assistant",
    model: "claude-haiku-4-5-20251001",
    content: parts.content,
    stop_reason: parts.stop_reason,
    stop_sequence: null,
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

function answer_proposals_with(proposal: Proposal_fields): void {
  model_fakes.create_message.mockResolvedValue(proposal_message(proposal));
}

function fail_proposals(): void {
  model_fakes.create_message.mockRejectedValue(new Error("The network is down."));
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
  call: (tool_name: string, input: Record<string, unknown>) => Promise<Tool_result_payload>;
}

async function open_history_tools(): Promise<History_tools> {
  const active = await seed_conversation({ created_at: "2026-06-01T00:00:00.000Z", intent_id: "talked_about" });
  const write_set = create_turn_write_set();
  const { dispatch } = compose_tool_bundles([
    conversation_history_read_tool_bundle(active.conversation_id, write_set),
    conversation_history_write_tool_bundle(active.conversation_id, write_set),
  ]);
  let call_number = 0;
  return {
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
  | { kind: "category_header"; element: HTMLButtonElement }
  | { kind: "row"; title: string; delete_button: HTMLButtonElement };

type Shelf_row = Extract<Shelf_entry, { kind: "row" }>;
type Shelf_category_header = Extract<Shelf_entry, { kind: "category_header" }>;

async function show_home(): Promise<void> {
  render_home_page(mount_point, vi.fn<Navigate>());
  await wait_until(() => mount_point.querySelector(".home-shelf") !== null, "the shelf on Home");
}

function read_shelf(): Shelf_entry[] {
  const shelf = must_find(mount_point.querySelector<HTMLElement>(".home-shelf"), "the shelf");
  return Array.from(shelf.children, (child): Shelf_entry => {
    if (child instanceof HTMLButtonElement && child.classList.contains("home-shelf__category-name")) {
      return { kind: "category_header", element: child };
    }
    if (child instanceof HTMLElement && child.classList.contains("home-shelf__row")) {
      return {
        kind: "row",
        title: must_find(child.querySelector(".home-shelf__title"), "the row title").textContent ?? "",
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

async function show_conversation_page(conversation_id: string): Promise<void> {
  set_active_conversation_id(conversation_id);
  render_conversation_page(mount_point, vi.fn<Navigate>());
  await wait_until(
    () => mount_point.querySelector(".conversation-title-and-category") !== null,
    "the Conversation page",
  );
}

interface Sort_dialog_view {
  title: HTMLInputElement;
  summary: HTMLTextAreaElement;
  category: HTMLSelectElement;
  name: HTMLInputElement;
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
  return {
    title: control_labelled<HTMLInputElement>("Title"),
    summary: control_labelled<HTMLTextAreaElement>("Summary"),
    category: control_labelled<HTMLSelectElement>("Category"),
    name: control_labelled<HTMLInputElement>("Name"),
    sort: button_labelled("Sort conversation"),
  };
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
});

describe("Taxonomizing a conversation", () => {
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

  test("The usage purpose of the taxonomy proposal call is `sort_proposal`.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "A title", summary: "A summary", category: "Books" });

    await request_sort_proposal(test_API_key, conversation, [conversation], [], "English");

    expect(read_usage_records().map((record) => record.purpose)).toEqual(["sort_proposal"]);
  });
});

function minutes_after(base: string, minutes: number): string {
  return new Date(Date.parse(base) + minutes * 60_000).toISOString();
}

function overview_of(tools: History_tools, uncapped: boolean): Promise<Tool_result_payload> {
  return tools.call(conversation_history_overview_tool_name, { uncapped });
}

function read_of(tools: History_tools, conversation_id: string, uncapped: boolean): Promise<Tool_result_payload> {
  return tools.call(conversation_history_read_tool_name, { conversation_id, uncapped });
}

describe("Otis reads the history", () => {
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

  test("The hits of `conversation_history_search` come newest first.", async () => {
    const oldest = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A needle in a haystack");
    const middle = await seed_unsorted_row("2026-03-03T12:00:00.000Z", "Another needle");
    const newest = await seed_unsorted_row("2026-03-04T12:00:00.000Z", "One more needle");
    const tools = await open_history_tools();

    const result = await search_history(tools, "needle");

    expect(hit_ids_of(result.text)).toEqual([newest.conversation_id, middle.conversation_id, oldest.conversation_id]);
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

  test("An unmatched name in `conversation_history_move` creates a category.", async () => {
    const previous = await seed_unsorted_row("2026-03-02T12:00:00.000Z", "A loose thought");

    await run_history_turn([tool_round(move_call([previous.conversation_id], "Brand New Shelf")), reply_step("Moved.")]);

    const created = (await read_all_categories())[0];
    expect({
      category_names: await category_names(),
      moved_into_it: (await read_stored(previous.conversation_id)).category_id === created?.category_id,
    }).toEqual({ category_names: ["Brand New Shelf"], moved_into_it: true });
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
});
