import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import {
  run_otis_tool_turn,
  verify_api_key_connection,
  type Otis_reply_outcome,
  type Tool_dispatch,
} from "@src/anthropic/anthropic_client_seam";
import type { Message_param, Tool_use_block } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import type { Connection_test_outcome } from "@src/anthropic/connection_outcome";
import { create_navigate, type Navigate, type Onboarding_step, type Route } from "@src/app_router";
import { build_backup_archive } from "@src/backup/backup_archive";
import { is_any_personal_data_stored } from "@src/backup/personal_data_check";
import { read_all_object_stores, read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { build_restore_backup_control } from "@src/backup/restore_backup_control";
import { act_on_database_versions } from "@src/database_version_check";
import { is_log_export_overlay_open } from "@src/diagnostics/log_export_overlay";
import { determine_initial_route } from "@src/initial_route";
import { current_UI_strings, type UI_strings } from "@src/localisation/current_UI_strings";
import type { Locale_id } from "@src/localisation/locale";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { UI_strings_espanol } from "@src/localisation/UI_strings_espanol";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { registered_conversation_turn } from "@src/otis/conversation_turn";
import { available_intents } from "@src/otis/otis_prose_layers";
import { render_API_key_page } from "@src/pages/API_key_page";
import { render_config_hub_page } from "@src/pages/config_hub_page";
import { render_conversation_page } from "@src/pages/conversation_page";
import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { render_first_startup_language_page } from "@src/pages/first_startup_language_page";
import { render_first_startup_question_page } from "@src/pages/first_startup_question_page";
import { render_first_startup_restore_page } from "@src/pages/first_startup_restore_page";
import { build_language_control } from "@src/pages/language_control";
import { render_language_page } from "@src/pages/language_page";
import { render_onboarding_step } from "@src/pages/onboarding/onboarding";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { read_active_conversation_id, set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_conversation, read_all_conversations, read_conversation_by_id } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { read_database_versions, run_version_change, type Database_versions } from "@src/storage/indexed_db";
import { read_notebook, write_notebook_page } from "@src/storage/notebook_store";
import { set_onboarding_completion_flag } from "@src/storage/onboarding_completion_flag_store";
import { save_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";
import { read_person_information, write_person_information } from "@src/storage/person_information_store";
import { write_language } from "@src/storage/preference_store";
import {
  set_API_key_removal_flag,
  write_first_startup_language,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { fixed_action_slot, type Fixed_action_position } from "@src/ui/fixed_actions";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...original, run_otis_tool_turn: vi.fn(), verify_api_key_connection: vi.fn() };
});

// The development build holds every settled turn for five seconds to let the thinking visuals be seen; a test has no use for that wait.
vi.mock("@src/dev/artificial_thinking_delay", () => ({
  apply_artificial_thinking_delay: async (): Promise<void> => {},
}));

// Passes through to the real check unless a test installs an answer of its own, so a test can hold the check pending or make it fail.
vi.mock("@src/backup/personal_data_check", async (import_original) => {
  const original = await import_original<typeof import("@src/backup/personal_data_check")>();
  return { ...original, is_any_personal_data_stored: vi.fn(original.is_any_personal_data_stored) };
});

// Passes through to the real decision unless a test installs an answer of its own, so a test can hold the initial route undecided.
vi.mock("@src/initial_route", async (import_original) => {
  const original = await import_original<typeof import("@src/initial_route")>();
  return { ...original, determine_initial_route: vi.fn(original.determine_initial_route) };
});

const fixed_action_positions: readonly Fixed_action_position[] = [
  "top_left",
  "top_right",
  "bottom_left",
  "bottom_centre",
  "bottom_right",
];

const fake_API_key_length = 108;
const well_formed_API_key =
  anthropic_API_key_prefix + "x".repeat(fake_API_key_length - anthropic_API_key_prefix.length);

const autosave_idle_milliseconds = 1000;

function UI_text() {
  return current_UI_strings();
}

function reset_document(): void {
  for (const child of Array.from(document.body.children)) {
    if (!child.classList.contains("fixed-actions")) child.remove();
  }
  for (const position of fixed_action_positions) fixed_action_slot(position).replaceChildren();
  for (const attribute_name of document.documentElement.getAttributeNames()) {
    document.documentElement.removeAttribute(attribute_name);
  }
  document.documentElement.scrollTop = 0;
}

function create_mount_point(): HTMLElement {
  const mount_point = document.createElement("div");
  mount_point.id = "app";
  document.body.append(mount_point);
  return mount_point;
}

function start_router(): { mount_point: HTMLElement; navigate: Navigate } {
  const mount_point = create_mount_point();
  return { mount_point, navigate: create_navigate(mount_point) };
}

function required_element<Element_type extends Element>(root: ParentNode, selector: string): Element_type {
  const element = root.querySelector<Element_type>(selector);
  if (element === null) throw new Error(`No element matches "${selector}".`);
  return element;
}

function button_labelled(root: ParentNode, label: string): HTMLButtonElement {
  const match = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find(
    (button) => button.textContent?.trim() === label,
  );
  if (match === undefined) throw new Error(`No button is labelled "${label}".`);
  return match;
}

function is_shown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function yield_to_event_loop(): Promise<void> {
  return vi.isFakeTimers()
    ? new Promise((resolve) => setImmediate(resolve))
    : new Promise((resolve) => setTimeout(resolve, 0));
}

// Storage and the pages answer through IndexedDB, which takes several turns of the event loop; a test waits for the observable condition instead of for a fixed time.
async function until(condition: () => boolean | Promise<boolean>, description: string): Promise<void> {
  for (let attempt = 0; attempt < 4000; attempt += 1) {
    if (await condition()) return;
    await yield_to_event_loop();
  }
  throw new Error(`The condition never became true: ${description}`);
}

// Gives work that is already under way the time to finish when the test expects it to change nothing.
async function let_pending_work_finish(): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) await yield_to_event_loop();
}

function type_into(textarea: HTMLTextAreaElement | HTMLInputElement, value: string): void {
  textarea.value = value;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function pick_file(file_input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(file_input, "files", { value: files, configurable: true });
  file_input.dispatchEvent(new Event("change", { bubbles: true }));
}

function store_API_key(): void {
  write_stored_api_key(well_formed_API_key);
}

function become_onboarded_install(): void {
  store_API_key();
  set_onboarding_completion_flag();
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

interface Planned_turn {
  user_prompt: string;
  reply_text: string;
}

interface Planned_conversation {
  turns?: Planned_turn[];
  unsent_prompt?: string;
}

function transcript_of(planned_turn: Planned_turn): Message_param[] {
  const user_message: Message_param = { role: "user", content: planned_turn.user_prompt };
  return [user_message, { role: "assistant", content: [{ type: "text", text: planned_turn.reply_text }] }];
}

// The stored state is written through the stores themselves, the way the app writes it, so the validators accept it.
async function store_conversation(plan: Planned_conversation = {}): Promise<string> {
  const conversation_id = crypto.randomUUID();
  const intent_id = "learn_about";
  await create_conversation({
    conversation_id,
    intent_id,
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  for (const [index, planned_turn] of (plan.turns ?? []).entries()) {
    await commit_conversation_turn({
      conversation_id,
      turn: {
        turn_id: `turn_${index}_of_${conversation_id}`,
        intent_id,
        user_prompt: planned_turn.user_prompt,
        turn_status: "complete",
        created_at: new Date().toISOString(),
        messages: transcript_of(planned_turn),
        message_id: `message_${index}`,
      },
      tool_results: [],
      staged_steps: [],
    });
  }
  if (plan.unsent_prompt !== undefined) save_unsent_prompt(conversation_id, plan.unsent_prompt);
  return conversation_id;
}

type Navigate_spy = ReturnType<typeof vi.fn<Navigate>>;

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

// The page is entered through the router, so the fixed actions of its route are mounted as well.
async function open_conversation_through_router(
  plan: Planned_conversation = {},
): Promise<{ mount_point: HTMLElement; navigate: Navigate; conversation_id: string }> {
  become_onboarded_install();
  const conversation_id = await store_conversation(plan);
  set_active_conversation_id(conversation_id);
  const { mount_point, navigate } = start_router();
  navigate({ name: "conversation" });
  await until(() => mount_point.querySelector(".conversation-view") !== null, "the Conversation page has rendered");
  return { mount_point, navigate, conversation_id };
}

type Waiting_state = "idle" | "thinking" | "ready" | "failed";

interface Conversation_elements {
  prompt_text: HTMLElement;
  failure_line: HTMLElement;
  textarea: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
  state_line: HTMLElement;
  reveal_button: HTMLButtonElement;
}

function conversation_elements(mount_point: HTMLElement): Conversation_elements {
  const prompt_box = required_element<HTMLElement>(mount_point, ".prompt-box");
  return {
    prompt_text: required_element(mount_point, ".turn-prompt-text"),
    failure_line: required_element(mount_point, ".waiting-area > p"),
    textarea: required_element(prompt_box, "textarea"),
    send_button: required_element(prompt_box, "button[data-send-shortcut]"),
    state_line: required_element(fixed_action_slot("bottom_centre"), ".fixed-action-state-line"),
    reveal_button: required_element(fixed_action_slot("bottom_centre"), ".fixed-action-reveal"),
  };
}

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

function page_of_route_is_shown(route: Route, mount_point: HTMLElement): boolean {
  switch (route.name) {
    case "first_startup_language": {
      // The language page holds the language control alone, so its buttons, one per interface language, stand in the mount point itself.
      const labels = Array.from(mount_point.children, (child) =>
        child instanceof HTMLButtonElement ? child.textContent : null,
      );
      return ["English", "Deutsch", "Español"].every((label) => labels.includes(label));
    }
    case "API_key":
      return mount_point.querySelector("h1")?.textContent === UI_text().API_key.page_heading;
    case "technical_config":
      // The API key page holds the same API key field, so the Model section, the technical configuration's alone, tells the two apart.
      return (
        mount_point.querySelector("#anthropic_api_key_input") !== null &&
        mount_point.querySelector("#default_conversation_settings_section") !== null
      );
    case "first_startup_question":
      return Array.from(mount_point.querySelectorAll("button")).some(
        (button) => button.textContent === UI_text().first_startup_question.new_here,
      );
    case "first_startup_restore":
      return mount_point.querySelector("h1")?.textContent === UI_text().technical_config.restore_backup_heading;
    case "appearance":
      return mount_point.querySelector("h1")?.textContent === UI_text().appearance.page_heading;
    case "language":
      return mount_point.querySelector("h1")?.textContent === UI_text().language.page_heading;
    case "conversation":
      return mount_point.querySelector(".conversation-view") !== null;
    default:
      throw new Error(`The test cannot tell whether the page of the route "${route.name}" is shown.`);
  }
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  reset_document();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("fetch", async () => {
    throw new Error("The test environment has no network.");
  });
  vi.mocked(run_otis_tool_turn).mockReset();
  vi.mocked(verify_api_key_connection).mockReset();
  vi.mocked(is_any_personal_data_stored).mockReset();
  vi.mocked(determine_initial_route).mockReset();
});

afterEach(async () => {
  window.dispatchEvent(new Event("pagehide"));
  // A turn the test started and did not wait for reaches the stub now, not during the next test.
  await let_pending_work_finish();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function render_technical_config(): Promise<{
  mount_point: HTMLElement;
  navigate: Navigate_spy;
}> {
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_technical_config_page(mount_point, navigate);
  await until(() => page_of_route_is_shown({ name: "technical_config" }, mount_point), "the technical configuration has rendered");
  return { mount_point, navigate };
}

// The connection test's answer is the test's own data, as the model's is: the field is given a well-formed API key, Test is pressed, and the test ends in the outcome given.
function run_the_connection_test(mount_point: HTMLElement, outcome: Connection_test_outcome): void {
  vi.mocked(verify_api_key_connection).mockResolvedValueOnce(outcome);
  type_into(required_element<HTMLTextAreaElement>(mount_point, "#anthropic_api_key_input"), well_formed_API_key);
  button_labelled(mount_point, UI_text().technical_config.test).click();
}

// The page is rendered on its own, without the router, so that every navigation it asks for is recorded and none of them is carried out: the routes it asks for once its connection test has passed, up to the one it enters after the preload.
async function routes_after_a_successful_test(
  render_page: (mount_point: HTMLElement, navigate: Navigate) => void,
): Promise<Route[]> {
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_page(mount_point, navigate);
  await until(() => mount_point.querySelector("#anthropic_api_key_input") !== null, "the page holds the API key field");
  run_the_connection_test(mount_point, { status: "connection_ok" });
  await until(() => navigate.mock.calls.length >= 2, "the page has entered a route after the preload");
  mount_point.remove();
  return navigate.mock.calls.map(([route]) => route);
}

// The language page is rendered on its own, without the router, and the button labelled as given is pressed: the routes the page asks for are recorded, and none of them is carried out.
function choose_on_the_language_page(label: string): Route[] {
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_first_startup_language_page(mount_point, navigate);
  button_labelled(mount_point, label).click();
  mount_point.remove();
  return navigate.mock.calls.map(([route]) => route);
}

// The page of the route is entered through the router, and the app is reloaded on it: the route the start after the reload enters.
async function entry_after_a_reload_on(route: Route): Promise<Route> {
  const before_the_reload = start_router();
  before_the_reload.navigate(route);
  await until(() => page_of_route_is_shown(route, before_the_reload.mount_point), "the page has rendered");
  // jsdom cannot reload a page, so the page is hidden and the start begins again in an empty document.
  window.dispatchEvent(new Event("pagehide"));
  reset_document();
  const { mount_point, navigate } = start_router();
  const entry = await determine_initial_route();
  navigate(entry);
  await until(() => page_of_route_is_shown(entry, mount_point), "the entry page has rendered");
  reset_document();
  return entry;
}

// The line beneath the API key field and its Test button, which shows the field's check, the removal notice and the outcome of the test: on both pages, the first line after the field.
function line_beneath_the_API_key_field(mount_point: HTMLElement): HTMLParagraphElement {
  return required_element(mount_point, "#anthropic_api_key_input ~ p");
}

// A page as it stands, element by element: a field by its id and its content, any other element by what it shows.
function parts_of_the_page(mount_point: HTMLElement): string[][] {
  return Array.from(mount_point.children, (child) =>
    child instanceof HTMLTextAreaElement ? [child.tagName, child.id, child.value] : [child.tagName, child.textContent ?? ""],
  );
}

// An element as it stands, down to the elements that hold no others: an element that holds others by those, any other element by what it shows.
function layout_of(element: Element): unknown[] {
  return element.children.length > 0
    ? [element.tagName, Array.from(element.children, layout_of)]
    : [element.tagName, element.textContent ?? ""];
}

// The fixed actions the router has mounted, in every position.
function fixed_actions_mounted(): string[] {
  return fixed_action_positions.flatMap((position) =>
    Array.from(fixed_action_slot(position).children, (child) => child.outerHTML),
  );
}

// The fixed actions the router has mounted, by what they show, position by position.
function fixed_action_labels(): Record<Fixed_action_position, string[]> {
  return Object.fromEntries(
    fixed_action_positions.map((position) => [
      position,
      Array.from(fixed_action_slot(position).children, (child) => child.textContent ?? ""),
    ]),
  ) as Record<Fixed_action_position, string[]>;
}

interface Opened_conversation_start {
  mount_point: HTMLElement;
  navigate: Navigate_spy;
  intent_buttons: HTMLButtonElement[];
  prompt_box: HTMLElement;
  textarea: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
}

function conversation_start_elements(mount_point: HTMLElement): Omit<Opened_conversation_start, "navigate"> {
  const prompt_box = required_element<HTMLElement>(mount_point, ".prompt-box");
  return {
    mount_point,
    intent_buttons: available_intents.map((intent) =>
      button_labelled(mount_point, UI_text().conversation_start.intent_questions[intent.intent_id]),
    ),
    prompt_box,
    textarea: required_element(prompt_box, "textarea"),
    send_button: button_labelled(prompt_box, UI_text().prompt_box.send),
  };
}

function open_conversation_start_page(): Opened_conversation_start {
  become_onboarded_install();
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_conversation_start_page(mount_point, navigate);
  return { ...conversation_start_elements(mount_point), navigate };
}

async function until_one_conversation_is_stored(): Promise<void> {
  await until(async () => (await read_all_conversations()).length === 1, "the conversation is stored");
  await until(() => read_active_conversation_id() !== null, "the active conversation's id is set");
}

const intent_index_of = (intent_id: string): number =>
  available_intents.findIndex((intent) => intent.intent_id === intent_id);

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

function wide_column_attribute_is_set(): boolean {
  return document.documentElement.hasAttribute("data-wide-column");
}

// The page is entered through the router, so the fixed actions of its route are mounted as well; its folds are in once both stores have answered.
async function open_what_otis_keeps_through_router(): Promise<{ mount_point: HTMLElement }> {
  become_onboarded_install();
  const { mount_point, navigate } = start_router();
  navigate({ name: "what_otis_keeps" });
  await until(
    () => mount_point.querySelector(".what-otis-keeps__fold") !== null,
    "the page What Otis keeps has rendered its folds",
  );
  return { mount_point };
}

function fold_header_titled(root: ParentNode, title: string): HTMLButtonElement {
  const match = Array.from(root.querySelectorAll<HTMLButtonElement>(".what-otis-keeps__fold-header")).find(
    (header) => header.querySelector(".what-otis-keeps__fold-title")?.textContent === title,
  );
  if (match === undefined) throw new Error(`No fold is titled "${title}".`);
  return match;
}

const personal_data_database_name = "otis_dio_personal_data";

const all_locale_ids: readonly Locale_id[] = ["english", "deutsch", "espanol"];

const update_notice_of: Record<Locale_id, UI_strings["update_notice"]> = {
  english: UI_strings_english.update_notice,
  deutsch: UI_strings_deutsch.update_notice,
  espanol: UI_strings_espanol.update_notice,
};

// The build's `database_version` is 1, so no start meets a raise yet: the check is handed one, from the version the browser holds to a version above it.
async function store_before_a_raise(): Promise<Database_versions> {
  await store_conversation({ turns: [{ user_prompt: "A question worth keeping.", reply_text: "A reply worth keeping." }] });
  const { stored_version } = await read_database_versions();
  if (stored_version === null) throw new Error("The test stored no personal data database.");
  return { stored_version, opened_version: stored_version + 1 };
}

// A database at the version above the version this build opens, with the object stores the app creates, as a later build would leave it: the open at `database_version` refuses it. The check is handed a raise from that version.
async function store_database_of_a_later_build(): Promise<Database_versions> {
  const later_version = (await read_database_versions()).opened_version + 1;
  await new Promise<void>((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name, later_version);
    open_request.onupgradeneeded = (event) => {
      run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version: later_version,
        record_failure_and_abort: (error) => reject(error),
      });
    };
    open_request.onsuccess = () => {
      open_request.result.close();
      resolve();
    };
    open_request.onerror = () => reject(open_request.error);
  });
  return { stored_version: later_version, opened_version: later_version + 1 };
}

// jsdom downloads nothing: the file the Backup hands to the browser is taken from the object URL it asks for, and the click that would start the download does nothing. A failure given makes the hand-over fail with it.
function capture_the_downloads(failure?: Error): void {
  vi.spyOn(URL, "createObjectURL").mockImplementation((): string => {
    if (failure !== undefined) throw failure;
    return "blob:backup";
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
}

type Course_of_the_check = "waiting" | "resolved" | "rejected";

interface Running_check {
  course: () => Course_of_the_check;
  // Settles once the check has ended, whichever way.
  ended: Promise<void>;
}

function start_the_check(mount_point: HTMLElement, versions: Database_versions): Running_check {
  let course: Course_of_the_check = "waiting";
  const ended = act_on_database_versions(mount_point, versions).then(
    () => {
      course = "resolved";
    },
    () => {
      course = "rejected";
    },
  );
  return { course: () => course, ended };
}

function now_button(): HTMLButtonElement | null {
  return fixed_action_slot("bottom_right").querySelector<HTMLButtonElement>(".fixed-action-forward-step");
}

async function until_the_update_notice_is_shown(): Promise<HTMLButtonElement> {
  await until(() => now_button() !== null, "the update notice holds its button");
  const button = now_button();
  if (button === null) throw new Error("The update notice holds no button.");
  return button;
}

async function stored_version_in_the_browser(): Promise<number | undefined> {
  return (await indexedDB.databases()).find((database) => database.name === personal_data_database_name)?.version;
}

describe("The whole journey", () => {
  test("In onboarding, Appearance leads to Visual representation, Visual representation to Welcome, and Welcome to Meet Otis", async () => {
    // Each step is rendered on its own, without the router, and moved on the way it moves on: the route it asks for is recorded, and none of them is carried out.
    const routes_after_moving_on = async (
      step: Onboarding_step,
      move_on: (mount_point: HTMLElement) => Promise<void>,
    ): Promise<Route[]> => {
      const mount_point = create_mount_point();
      const navigate = vi.fn<Navigate>();
      render_onboarding_step(mount_point, navigate, step);
      await move_on(mount_point);
      await until(() => navigate.mock.calls.length > 0, `the step ${step} has asked for a route`);
      reset_document();
      return navigate.mock.calls.map(([route]) => route);
    };
    // Appearance and Welcome move on with their forward step, in the bottom-right position.
    const with_the_forward_step = async (): Promise<void> => {
      await until(
        () => fixed_action_slot("bottom_right").querySelector(".fixed-action-forward-step") !== null,
        "the step holds its forward step",
      );
      required_element<HTMLButtonElement>(fixed_action_slot("bottom_right"), ".fixed-action-forward-step").click();
    };
    // Visual representation moves on with a choice, here the first.
    const with_a_choice = async (mount_point: HTMLElement): Promise<void> => {
      await until(() => mount_point.querySelector("button") !== null, "the step holds its choices");
      required_element<HTMLButtonElement>(mount_point, "button").click();
    };

    expect({
      after_appearance: await routes_after_moving_on("appearance", with_the_forward_step),
      after_visual_representation: await routes_after_moving_on("visual_representation", with_a_choice),
      after_welcome: await routes_after_moving_on("welcome", with_the_forward_step),
    }).toEqual({
      after_appearance: [{ name: "onboarding", step: "visual_representation" }],
      after_visual_representation: [{ name: "onboarding", step: "welcome" }],
      after_welcome: [{ name: "onboarding", step: "meet_otis" }],
    });
  });
});

describe("The pages and the router", () => {
  test("Among the routes is `language`, and for it `create_navigate` renders Language into the mount point", async () => {
    // Language as `render_language_page` renders it on its own, without the router.
    const on_its_own = create_mount_point();
    render_language_page(on_its_own, vi.fn<Navigate>());
    const rendered_by_the_page = on_its_own.innerHTML;
    on_its_own.remove();

    const { mount_point, navigate } = start_router();
    navigate({ name: "language" });
    await until(() => page_of_route_is_shown({ name: "language" }, mount_point), "Language has rendered");

    expect(mount_point.innerHTML).toBe(rendered_by_the_page);
  });

  test("The Configuration hub leads to Appearance, Language, Technical configuration, Backup and restore, What Otis keeps, the re-read of the welcome text, the Manual, which opens the rendered `Otis_Manual.html` in a new tab and is the one entry that leaves the app, and the Diagnostics log", async () => {
    // The hub is rendered on its own, without the router, so that every navigation an entry asks for is recorded and none of them is carried out. Each button is pressed in turn; the link is read, since jsdom opens no tab.
    const mount_point = create_mount_point();
    const navigate = vi.fn<Navigate>();
    render_config_hub_page(mount_point, navigate);
    const where_each_entry_leads: { entry: string | null; leads_to: unknown }[] = [];
    // The expert switch's dialog stands beside the entries and is not one.
    for (const entry of Array.from(mount_point.children).filter(
      (child) => !(child instanceof HTMLHeadingElement) && !(child instanceof HTMLDialogElement),
    )) {
      if (entry instanceof HTMLAnchorElement) {
        where_each_entry_leads.push({
          entry: entry.textContent,
          leads_to: { opens: entry.getAttribute("href"), in_a_new_tab: entry.target === "_blank" },
        });
        continue;
      }
      navigate.mockClear();
      (entry as HTMLElement).click();
      const expert_dialog = mount_point.querySelector<HTMLDialogElement>("dialog.expert-dialog");
      if (expert_dialog?.open) {
        where_each_entry_leads.push({ entry: entry.textContent, leads_to: "the expert dialog" });
        expert_dialog.close();
        continue;
      }
      if (!is_log_export_overlay_open()) {
        where_each_entry_leads.push({ entry: entry.textContent, leads_to: navigate.mock.calls.map(([route]) => route) });
        continue;
      }
      where_each_entry_leads.push({ entry: entry.textContent, leads_to: "the log export overlay" });
      // The overlay is closed again, so that it stays out of the tests after this one.
      const close_label = UI_text().log_export.close;
      await until(
        () => Array.from(document.querySelectorAll("button")).some((button) => button.textContent?.trim() === close_label),
        "the overlay holds its close button",
      );
      button_labelled(document.body, close_label).click();
    }

    const entry_labels = UI_text().config_hub;
    expect(where_each_entry_leads).toEqual([
      { entry: entry_labels.appearance, leads_to: [{ name: "appearance" }] },
      { entry: entry_labels.language, leads_to: [{ name: "language" }] },
      { entry: entry_labels.technical_config, leads_to: [{ name: "technical_config" }] },
      { entry: entry_labels.backup_restore, leads_to: [{ name: "backup_restore" }] },
      { entry: entry_labels.what_otis_keeps, leads_to: [{ name: "what_otis_keeps" }] },
      { entry: entry_labels.usage, leads_to: [{ name: "usage" }] },
      { entry: entry_labels.reread_intro, leads_to: [{ name: "reread_intro" }] },
      { entry: entry_labels.manual, leads_to: { opens: "Otis_Manual.html", in_a_new_tab: true } },
      { entry: entry_labels.diagnostics_log, leads_to: "the log export overlay" },
      { entry: entry_labels.expert_on, leads_to: "the expert dialog" },
    ]);
  });

  test("Appearance holds the theme, the visual representation, the fonts and the text size", async () => {
    // Appearance is reached through the Configuration hub, once the app is set up.
    become_onboarded_install();
    const { mount_point, navigate } = start_router();
    navigate({ name: "appearance" });
    await until(() => page_of_route_is_shown({ name: "appearance" }, mount_point), "Appearance has rendered");
    // A setting is a heading with its choices, the buttons, right beneath it; the example text the page previews holds headings of its own, with no choices beneath them. The fonts are the reading font and the code font.
    // The cache clock's face is an expert group, shown only while expert is on, and stands apart from the settings.
    const settings = Array.from(mount_point.querySelectorAll("h2"))
      .filter((heading) => (heading.nextElementSibling?.querySelector("button") ?? null) !== null)
      .filter((heading) => !heading.parentElement?.classList.contains("expert"))
      .map((heading) => heading.textContent ?? "");
    const expert_groups = Array.from(mount_point.querySelectorAll(".expert h2"), (heading) => heading.textContent ?? "");
    // The language has a page of its own, Language, so no button of the language control stands on Appearance.
    const language_control_labels = build_language_control(() => {}).map((button) => button.textContent);
    const language_choices = Array.from(mount_point.querySelectorAll("button"), (button) => button.textContent).filter(
      (label) => language_control_labels.includes(label),
    );

    const text = UI_text().appearance;
    expect({ settings: [...settings].sort(), expert_groups, language_choices }).toEqual({
      settings: [
        text.theme_heading,
        text.visual_representation_heading,
        text.reading_font_heading,
        text.code_font_heading,
        text.size_heading,
      ].sort(),
      expert_groups: [text.cache_clock_heading],
      language_choices: [],
    });
  });

  test('Language, a configuration sub-page, holds the heading "Language" and the language control, and nothing else; its fixed actions are Home and Configuration', async () => {
    // Language is reached through the Configuration hub, once the app is set up.
    become_onboarded_install();
    const { mount_point, navigate } = start_router();
    navigate({ name: "language" });
    await until(() => page_of_route_is_shown({ name: "language" }, mount_point), "Language has rendered");

    expect({ page: Array.from(mount_point.children, layout_of), fixed_actions: fixed_action_labels() }).toEqual({
      page: [
        ["H1", "Language"],
        ["BUTTON", "English"],
        ["BUTTON", "Deutsch"],
        ["BUTTON", "Español"],
      ],
      fixed_actions: {
        top_left: [UI_text().common.home],
        top_right: [UI_text().home.configuration],
        bottom_left: [],
        bottom_centre: [],
        bottom_right: [],
      },
    });
  });

  test("On Language, the language control is the one `build_language_control` builds, with the button of the current interface language marked", () => {
    // The page is rendered on its own, once for each way the interface language resolves: from the language preference, which comes before the per-install language, from the per-install language, and English while neither is stored. The mark is the selected state.
    const control_on_language_with = (write_stored_state: () => void): { control: string[]; marked: (string | null)[] } => {
      localStorage.clear();
      write_stored_state();
      const mount_point = create_mount_point();
      render_language_page(mount_point, vi.fn<Navigate>());
      const buttons = Array.from(mount_point.querySelectorAll("button"));
      mount_point.remove();
      return {
        control: buttons.map((button) => button.outerHTML),
        marked: buttons.filter((button) => button.classList.contains("selected")).map((button) => button.textContent),
      };
    };
    // The language control as `build_language_control` builds it with the button of the language given marked, and the label of that button.
    const as_built_with_the_mark_on = (locale_id: Locale_id, label: string) => ({
      control: build_language_control(() => {}, locale_id).map((button) => button.outerHTML),
      marked: [label],
    });

    expect({
      the_language_preference_deutsch: control_on_language_with(() => write_language("deutsch")),
      the_language_preference_espanol_beside_the_per_install_language_deutsch: control_on_language_with(() => {
        write_language("espanol");
        write_first_startup_language("deutsch");
      }),
      the_per_install_language_deutsch_alone: control_on_language_with(() => write_first_startup_language("deutsch")),
      neither: control_on_language_with(() => {}),
    }).toEqual({
      the_language_preference_deutsch: as_built_with_the_mark_on("deutsch", "Deutsch"),
      the_language_preference_espanol_beside_the_per_install_language_deutsch: as_built_with_the_mark_on("espanol", "Español"),
      the_per_install_language_deutsch_alone: as_built_with_the_mark_on("deutsch", "Deutsch"),
      neither: as_built_with_the_mark_on("english", "English"),
    });
  });

  test("A choice on Language writes the language preference, `otis_dio_language`, and opens the page again. The router then applies the document language, so the heading and the fixed actions show in the chosen language at once", async () => {
    // Language is reached through the Configuration hub, once the app is set up. It is entered through the router, which mounts its fixed actions, and each choice is made on the page the choice before it left, from English on; the language preference is read under the name the behaviour gives it.
    become_onboarded_install();
    const { mount_point, navigate } = start_router();
    navigate({ name: "language" });
    await until(() => page_of_route_is_shown({ name: "language" }, mount_point), "Language has rendered");
    const shown_after_choosing = (label: string) => {
      button_labelled(mount_point, label).click();
      return {
        language_preference: localStorage.getItem("otis_dio_language"),
        document_language: document.documentElement.lang,
        heading: mount_point.querySelector("h1")?.textContent,
        fixed_actions: fixed_action_labels(),
      };
    };
    const shown_in = (locale_id: Locale_id, text: UI_strings, document_language: string) => ({
      language_preference: locale_id,
      document_language,
      heading: text.language.page_heading,
      fixed_actions: {
        top_left: [text.common.home],
        top_right: [text.home.configuration],
        bottom_left: [],
        bottom_centre: [],
        bottom_right: [],
      },
    });

    expect({
      Deutsch: shown_after_choosing("Deutsch"),
      Español: shown_after_choosing("Español"),
      English: shown_after_choosing("English"),
    }).toEqual({
      Deutsch: shown_in("deutsch", UI_strings_deutsch, "de"),
      Español: shown_in("espanol", UI_strings_espanol, "es"),
      English: shown_in("english", UI_strings_english, "en"),
    });
  });

  test("While personal data is stored, the technical configuration is shown without the Restore a backup offer", async () => {
    vi.mocked(is_any_personal_data_stored).mockResolvedValueOnce(true);

    const { mount_point } = await render_technical_config();

    expect({
      page_is_shown: page_of_route_is_shown({ name: "technical_config" }, mount_point),
      offers_restore: Array.from(mount_point.querySelectorAll("button")).some(
        (button) => button.textContent === UI_text().backup_restore.restore_from_file,
      ),
    }).toEqual({ page_is_shown: true, offers_restore: false });
  });

  test("A completed restore on the technical configuration reloads the page", async () => {
    await store_conversation({ turns: [{ user_prompt: "A question worth keeping.", reply_text: "A reply worth keeping." }] });
    const backup_bytes = await build_backup_archive(
      { local_storage: read_backed_up_local_storage(), object_stores: await read_all_object_stores() },
      new Date(),
    );
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    // jsdom cannot reload a page, so the location it reports is replaced by one that counts the reloads.
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    vi.stubGlobal("confirm", () => true);
    const { mount_point } = await render_technical_config();

    pick_file(required_element<HTMLInputElement>(mount_point, "input[type=file]"), [
      new File([new Uint8Array(backup_bytes)], "backup.zip", { type: "application/zip" }),
    ]);

    await until(() => reload.mock.calls.length > 0, "the page has been reloaded");
    expect({ reloads: reload.mock.calls.length, restored_conversations: (await read_all_conversations()).length }).toEqual({
      reloads: 1,
      restored_conversations: 1,
    });
  });

  test("The check for stored personal data is `is_any_personal_data_stored`, which looks for emptiness only", async () => {
    localStorage.setItem("otis_dio_folded_categories", "{ this is not JSON");

    expect(await is_any_personal_data_stored()).toBe(true);
  });

  test("The technical configuration appears once `is_any_personal_data_stored` has answered", async () => {
    // The check is held pending until the test answers it, so the page can be looked at while it waits.
    let answer_the_check: (personal_data_is_stored: boolean) => void = () => {};
    vi.mocked(is_any_personal_data_stored).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        answer_the_check = resolve;
      }),
    );
    const mount_point = create_mount_point();
    render_technical_config_page(mount_point, vi.fn<Navigate>());
    const parts_shown = () => ({
      heading: mount_point.querySelector("h1") !== null,
      restore_button: Array.from(mount_point.querySelectorAll("button")).some(
        (button) => button.textContent === UI_text().backup_restore.restore_from_file,
      ),
    });

    // The page gets the time to render whatever it renders before the check has answered.
    await let_pending_work_finish();
    const while_pending = parts_shown();
    answer_the_check(false);
    await until(() => page_of_route_is_shown({ name: "technical_config" }, mount_point), "the technical configuration has rendered");

    expect({ while_pending, once_answered: parts_shown() }).toEqual({
      while_pending: { heading: false, restore_button: false },
      once_answered: { heading: true, restore_button: true },
    });
  });

  test("When `is_any_personal_data_stored` fails, the technical configuration is shown without the Restore a backup offer", async () => {
    vi.mocked(is_any_personal_data_stored).mockRejectedValueOnce(new Error("The check of the test failed."));

    const { mount_point } = await render_technical_config();

    expect({
      page_is_shown: page_of_route_is_shown({ name: "technical_config" }, mount_point),
      offers_restore: Array.from(mount_point.querySelectorAll("button")).some(
        (button) => button.textContent === UI_text().backup_restore.restore_from_file,
      ),
    }).toEqual({ page_is_shown: true, offers_restore: false });
  });

  test("Nothing on What Otis keeps writes: the notebook and the person information are exactly as stored after folding, Show me and leaving through Home", async () => {
    // The pages are stored out of alphabetical order and each text ends in a line break, so a write that sorts the pages or trims a text shows in what is read back.
    const stored_pages: [string, string][] = [
      ["Plans for the autumn", "A walk along the coast, with the good camera.\n"],
      ["Garden notes", "The **tomatoes** need more sun than the beans.\n\n- water on Mondays\n- compost in May\n"],
    ];
    const stored_person_information = "Curious about everything, and fond of long walks.\n\nPrefers short answers.\n";
    for (const [page_title, markdown] of stored_pages) await write_notebook_page(page_title, markdown);
    await write_person_information(stored_person_information);
    // A write that puts back exactly what it read leaves the stored state as it was, so the comparison at the end cannot see it; the spy records every transaction the app opens from here on and lets the real one run.
    const transaction_spy = vi.spyOn(IDBDatabase.prototype, "transaction");
    const { mount_point } = await open_what_otis_keeps_through_router();
    const [first_page_title] = stored_pages[0];

    // One notebook fold is opened and closed, the person information's fold is opened and Show me is pressed, and the person leaves through Home.
    const first_page_header = fold_header_titled(mount_point, first_page_title);
    first_page_header.click();
    first_page_header.click();
    fold_header_titled(mount_point, UI_text().what_otis_keeps.person_information_header).click();
    button_labelled(mount_point, UI_text().what_otis_keeps.reveal_button).click();
    button_labelled(fixed_action_slot("top_left"), UI_text().common.home).click();
    // A write the page started on the way gets the time to land before the stores are read.
    await let_pending_work_finish();

    expect({
      notebook_pages: Object.entries((await read_notebook())?.pages ?? {}),
      person_information: await read_person_information(),
    }).toEqual({ notebook_pages: stored_pages, person_information: stored_person_information });
    // The app opened no transaction in the mode `readwrite`. The spy is restored by `vi.restoreAllMocks()` in `afterEach`.
    expect(transaction_spy.mock.calls.filter(([, mode]) => mode === "readwrite")).toEqual([]);
  });

  test("A lower version shows the update notice: heading, storage line, release words, backup line, in the interface language", async () => {
    capture_the_downloads();
    const versions = await store_before_a_raise();
    const notices: Partial<Record<Locale_id, string[][]>> = {};
    for (const locale_id of all_locale_ids) {
      write_language(locale_id);
      const mount_point = create_mount_point();
      const check = start_the_check(mount_point, versions);
      const now = await until_the_update_notice_is_shown();
      notices[locale_id] = Array.from(mount_point.children, (child) => [child.tagName, child.textContent ?? ""]);
      now.click();
      await check.ended;
      mount_point.remove();
    }
    const notice_in = (locale_id: Locale_id): string[][] => {
      const text = update_notice_of[locale_id];
      return [
        ["H1", text.page_heading],
        ["P", text.storage_change],
        ["P", text.release_words],
        ["P", text.backup_first],
      ];
    };
    expect(notices).toEqual({ english: notice_in("english"), deutsch: notice_in("deutsch"), espanol: notice_in("espanol") });
  });

  test('The notice has one button, the forward step "Now" ("Jetzt", "Ahora"), and no other fixed action', async () => {
    capture_the_downloads();
    const versions = await store_before_a_raise();
    const actions: Partial<Record<Locale_id, unknown>> = {};
    for (const locale_id of all_locale_ids) {
      write_language(locale_id);
      const mount_point = create_mount_point();
      const check = start_the_check(mount_point, versions);
      const now = await until_the_update_notice_is_shown();
      actions[locale_id] = {
        buttons: Array.from(document.querySelectorAll("button"), (button) => ({
          label: button.textContent,
          is_the_forward_step:
            button.classList.contains("fixed-action-forward-step") && fixed_action_slot("bottom_right").contains(button),
        })),
        other_fixed_actions: fixed_action_positions
          .filter((position) => position !== "bottom_right")
          .flatMap((position) => Array.from(fixed_action_slot(position).children, (child) => child.outerHTML)),
      };
      now.click();
      await check.ended;
      mount_point.remove();
    }
    const one_forward_step = (label: string) => ({ buttons: [{ label, is_the_forward_step: true }], other_fixed_actions: [] });
    expect(actions).toEqual({
      english: one_forward_step("Now"),
      deutsch: one_forward_step("Jetzt"),
      espanol: one_forward_step("Ahora"),
    });
  });

  test('Until "Now" is pressed, the check does not resolve and the stored version is unchanged', async () => {
    capture_the_downloads();
    const versions = await store_before_a_raise();
    // With `database_version` at 1 an open at it would leave the stored version as it is; an open that names a version is what raises it, so each one is recorded. The spy lets every open run, and `vi.restoreAllMocks()` in `afterEach` restores it.
    const open_spy = vi.spyOn(IDBFactory.prototype, "open");
    const check = start_the_check(create_mount_point(), versions);
    const now = await until_the_update_notice_is_shown();
    await let_pending_work_finish();
    const before_now = {
      course: check.course(),
      stored_version: await stored_version_in_the_browser(),
      opens_naming_a_version: open_spy.mock.calls.filter(
        ([name, version]) => name === personal_data_database_name && version !== undefined,
      ),
    };
    now.click();
    await check.ended;
    expect({ before_now, once_pressed: check.course() }).toEqual({
      before_now: { course: "waiting", stored_version: versions.stored_version, opens_naming_a_version: [] },
      once_pressed: "resolved",
    });
  });

  test("`determine_initial_route` decides the entry: no API key and no per-install language stored, the language page; no API key stored, the API key page; no personal data stored, the question page; the onboarding completion flag not set, onboarding at the saved resume step or at the appearance step if none is saved; an active conversation stored, that conversation; otherwise Home", async () => {
    // Each start finds only the state written for it, through the stores. Each state meets one rule with the rules before it out of the way, and the second and the fourth show that the two rules on a missing API key come before the rules after them. The saved resume step is a step other than the appearance step, so the entry shows which of the two it is.
    const entry_of_a_start_with = async (write_stored_state: () => void | Promise<void>): Promise<Route> => {
      globalThis.indexedDB = new IDBFactory();
      localStorage.clear();
      await write_stored_state();
      return await determine_initial_route();
    };

    expect({
      a_fresh_browser: await entry_of_a_start_with(() => {}),
      an_onboarded_install_in_a_conversation_without_an_API_key_or_a_per_install_language: await entry_of_a_start_with(
        async () => {
          set_onboarding_completion_flag();
          set_active_conversation_id(await store_conversation());
        },
      ),
      a_per_install_language_alone: await entry_of_a_start_with(() => write_first_startup_language("deutsch")),
      an_onboarded_install_in_a_conversation_with_a_per_install_language_but_no_API_key: await entry_of_a_start_with(
        async () => {
          write_first_startup_language("deutsch");
          set_onboarding_completion_flag();
          set_active_conversation_id(await store_conversation());
        },
      ),
      an_API_key_alone: await entry_of_a_start_with(store_API_key),
      an_API_key_and_a_stored_conversation: await entry_of_a_start_with(async () => {
        store_API_key();
        await store_conversation();
      }),
      an_API_key_and_a_saved_resume_step: await entry_of_a_start_with(() => {
        store_API_key();
        save_onboarding_resume_step("welcome");
      }),
      an_onboarded_install_in_a_conversation: await entry_of_a_start_with(async () => {
        become_onboarded_install();
        set_active_conversation_id(await store_conversation());
      }),
      an_onboarded_install: await entry_of_a_start_with(become_onboarded_install),
    }).toEqual({
      a_fresh_browser: { name: "first_startup_language" },
      an_onboarded_install_in_a_conversation_without_an_API_key_or_a_per_install_language: { name: "first_startup_language" },
      a_per_install_language_alone: { name: "API_key" },
      an_onboarded_install_in_a_conversation_with_a_per_install_language_but_no_API_key: { name: "API_key" },
      an_API_key_alone: { name: "first_startup_question" },
      an_API_key_and_a_stored_conversation: { name: "onboarding", step: "appearance" },
      an_API_key_and_a_saved_resume_step: { name: "onboarding", step: "welcome" },
      an_onboarded_install_in_a_conversation: { name: "conversation" },
      an_onboarded_install: { name: "home" },
    });
  });

  test("A reload on the language page or the API key page lands on the same page again", async () => {
    // The language page is the first page of a fresh browser, so nothing is stored.
    const on_the_language_page = await entry_after_a_reload_on({ name: "first_startup_language" });
    // The API key page comes after the language page, so the per-install language a choice there writes is stored.
    write_first_startup_language("english");
    const on_the_API_key_page = await entry_after_a_reload_on({ name: "API_key" });

    expect({ on_the_language_page, on_the_API_key_page }).toEqual({
      on_the_language_page: { name: "first_startup_language" },
      on_the_API_key_page: { name: "API_key" },
    });
  });

  test("A reload on the question page or the restore page lands on the question page again", async () => {
    // Both pages come after the API key page, so an API key that passed the connection test is stored.
    store_API_key();

    expect({
      on_the_question_page: await entry_after_a_reload_on({ name: "first_startup_question" }),
      on_the_restore_page: await entry_after_a_reload_on({ name: "first_startup_restore" }),
    }).toEqual({
      on_the_question_page: { name: "first_startup_question" },
      on_the_restore_page: { name: "first_startup_question" },
    });
  });

  test("In `determine_initial_route`, the check for stored personal data is `is_any_personal_data_stored`. A failed check counts as personal data stored", async () => {
    // A browser with the API key and nothing else stored, where the real check would find no personal data; each start's check answers what the test installs. Past the question page, such a start enters onboarding at the appearance step.
    store_API_key();
    const check = vi.mocked(is_any_personal_data_stored);

    check.mockResolvedValueOnce(false);
    const when_the_check_finds_none = await determine_initial_route();
    check.mockResolvedValueOnce(true);
    const when_the_check_finds_some = await determine_initial_route();
    check.mockRejectedValueOnce(new Error("The check of the test failed."));
    const when_the_check_fails = await determine_initial_route();

    expect({ when_the_check_finds_none, when_the_check_finds_some, when_the_check_fails }).toEqual({
      when_the_check_finds_none: { name: "first_startup_question" },
      when_the_check_finds_some: { name: "onboarding", step: "appearance" },
      when_the_check_fails: { name: "onboarding", step: "appearance" },
    });
  });

  test("The language page, the first page of a fresh browser, has the language control, with one button per interface language, each labelled in its own language, and nothing else: no heading, no fixed actions", async () => {
    const met_at_the_start = async (): Promise<{ page: unknown[]; fixed_actions: string[] }> => {
      const { mount_point, navigate } = start_router();
      navigate(await determine_initial_route());
      await until(
        () => page_of_route_is_shown({ name: "first_startup_language" }, mount_point),
        "the language page has rendered",
      );
      const met = { page: Array.from(mount_point.children, layout_of), fixed_actions: fixed_actions_mounted() };
      reset_document();
      return met;
    };

    const on_a_fresh_browser = await met_at_the_start();
    // An install that finished onboarding before there was a language page, and then lost its API key, starts here as well, where the technical configuration would show it Home and Configuration.
    set_onboarding_completion_flag();
    const on_an_onboarded_install = await met_at_the_start();

    const the_language_page = {
      page: [
        ["BUTTON", "English"],
        ["BUTTON", "Deutsch"],
        ["BUTTON", "Español"],
      ],
      fixed_actions: [],
    };
    expect({ on_a_fresh_browser, on_an_onboarded_install }).toEqual({
      on_a_fresh_browser: the_language_page,
      on_an_onboarded_install: the_language_page,
    });
  });

  test("On the language page, the language control is the one `build_language_control` builds", () => {
    // The page is rendered on its own, and the control is what its buttons are.
    const mount_point = create_mount_point();
    render_first_startup_language_page(mount_point, vi.fn<Navigate>());
    const on_the_language_page = Array.from(mount_point.querySelectorAll("button"), layout_of);
    mount_point.remove();

    // The language control as `build_language_control` builds it.
    expect(on_the_language_page).toEqual(build_language_control(() => {}).map(layout_of));
  });

  test("A choice on the language page writes the per-install language, `otis_dio_first_startup_language`, and opens the API key page", () => {
    // Each choice is made on a fresh browser, and the per-install language is read under the name the behaviour gives it.
    const after_choosing = (label: string): { per_install_language: string | null; routes_asked_for: Route[] } => {
      localStorage.clear();
      const routes_asked_for = choose_on_the_language_page(label);
      return { per_install_language: localStorage.getItem("otis_dio_first_startup_language"), routes_asked_for };
    };

    expect({
      English: after_choosing("English"),
      Deutsch: after_choosing("Deutsch"),
      Español: after_choosing("Español"),
    }).toEqual({
      English: { per_install_language: "english", routes_asked_for: [{ name: "API_key" }] },
      Deutsch: { per_install_language: "deutsch", routes_asked_for: [{ name: "API_key" }] },
      Español: { per_install_language: "espanol", routes_asked_for: [{ name: "API_key" }] },
    });
  });

  test("A stored per-install language that matches no locale counts as not stored", async () => {
    // The per-install language is written under the name the behaviour gives it. A locale's endonym where its id belongs and an empty value name no locale.
    const entry_of_a_start_with = async (stored_per_install_language: string | null): Promise<Route> => {
      localStorage.clear();
      if (stored_per_install_language !== null) {
        localStorage.setItem("otis_dio_first_startup_language", stored_per_install_language);
      }
      return await determine_initial_route();
    };

    expect({
      none: await entry_of_a_start_with(null),
      an_endonym: await entry_of_a_start_with("Deutsch"),
      an_empty_value: await entry_of_a_start_with(""),
    }).toEqual({
      none: { name: "first_startup_language" },
      an_endonym: { name: "first_startup_language" },
      an_empty_value: { name: "first_startup_language" },
    });
  });

  test('The API key page, which on a fresh browser is the page after the language page, has the heading "Your API key" and the API key field with its connection test, and nothing else: no Model section, no Restore a backup, no fixed actions', async () => {
    const met_at_the_start = async (): Promise<{ page: string[][]; fixed_actions: string[] }> => {
      const { mount_point, navigate } = start_router();
      navigate(await determine_initial_route());
      await until(() => page_of_route_is_shown({ name: "API_key" }, mount_point), "the API key page has rendered");
      const met = {
        page: parts_of_the_page(mount_point),
        fixed_actions: fixed_action_positions.flatMap((position) =>
          Array.from(fixed_action_slot(position).children, (child) => child.outerHTML),
        ),
      };
      reset_document();
      return met;
    };

    // On a fresh browser the API key page comes after the language page, so the per-install language a choice there writes is stored.
    write_first_startup_language("english");
    const on_a_fresh_browser = await met_at_the_start();
    // An install that finished onboarding and then lost its API key starts here as well, where the technical configuration would show it Home and Configuration.
    set_onboarding_completion_flag();
    const on_an_onboarded_install = await met_at_the_start();

    const the_API_key_page = {
      page: [
        ["H1", "Your API key"],
        ["TEXTAREA", "anthropic_api_key_input", ""],
        ["BUTTON", UI_text().technical_config.test],
        ["P", ""],
      ],
      fixed_actions: [],
    };
    expect({ on_a_fresh_browser, on_an_onboarded_install }).toEqual({
      on_a_fresh_browser: the_API_key_page,
      on_an_onboarded_install: the_API_key_page,
    });
  });

  test("On the API key page, the field and the test are shared with the technical configuration: both pages compose one control (`create_API_key_field`)", async () => {
    const OpenAI_API_key = "sk-proj-" + "x".repeat(fake_API_key_length - "sk-proj-".length);
    // Each way a connection test can fail; a test that passes moves the page on, and where each page moves on to is a behaviour of its own.
    const failed_connection_tests: Connection_test_outcome[] = [
      { status: "invalid_api_key" },
      { status: "models_missing", missing_model_ids: ["claude-of-the-test"] },
      { status: "request_failed", detail: "The request of the test did not reach Anthropic." },
    ];
    const what_the_field_shows = async (
      render_page: (mount_point: HTMLElement, navigate: Navigate) => void,
    ): Promise<Record<string, string | null>> => {
      const mount_point = create_mount_point();
      render_page(mount_point, vi.fn<Navigate>());
      await until(() => mount_point.querySelector("#anthropic_api_key_input") !== null, "the page holds the API key field");
      type_into(required_element<HTMLTextAreaElement>(mount_point, "#anthropic_api_key_input"), OpenAI_API_key);
      const shown: Record<string, string | null> = {
        OpenAI_API_key: line_beneath_the_API_key_field(mount_point).textContent,
      };
      for (const failed_test of failed_connection_tests) {
        run_the_connection_test(mount_point, failed_test);
        await until(
          () => line_beneath_the_API_key_field(mount_point).textContent !== UI_text().technical_config.testing_connection,
          "the connection test has ended",
        );
        shown[failed_test.status] = line_beneath_the_API_key_field(mount_point).textContent;
      }
      mount_point.remove();
      return shown;
    };

    const on_the_technical_configuration = await what_the_field_shows(render_technical_config_page);
    const on_the_API_key_page = await what_the_field_shows(render_API_key_page);

    expect(on_the_API_key_page).toEqual(on_the_technical_configuration);
  });

  test("A start after a confirmed-invalid API key was removed also enters the API key page. If no per-install language is stored, the language page comes first. The page shows the removal notice under the empty field", async () => {
    // Each start finds what the removal of a confirmed-invalid API key leaves, no API key stored and the removal flag set, and the per-install language given, if any.
    const start_after_the_removal = async (
      per_install_language?: Locale_id,
    ): Promise<{ entry: Route; mount_point: HTMLElement }> => {
      localStorage.clear();
      set_API_key_removal_flag();
      if (per_install_language !== undefined) write_first_startup_language(per_install_language);
      const { mount_point, navigate } = start_router();
      const entry = await determine_initial_route();
      navigate(entry);
      await until(() => page_of_route_is_shown(entry, mount_point), "the entry page has rendered");
      return { entry, mount_point };
    };
    // What the API key page shows in its field and beneath it, once it has rendered.
    const shown_on_the_API_key_page = async (mount_point: HTMLElement) => {
      await until(() => page_of_route_is_shown({ name: "API_key" }, mount_point), "the API key page has rendered");
      const shown = {
        field_content: required_element<HTMLTextAreaElement>(mount_point, "#anthropic_api_key_input").value,
        line_beneath_the_field: line_beneath_the_API_key_field(mount_point).textContent,
      };
      reset_document();
      return shown;
    };

    const with_a_per_install_language = await start_after_the_removal("english");
    const shown_at_once = await shown_on_the_API_key_page(with_a_per_install_language.mount_point);
    const without_a_per_install_language = await start_after_the_removal();
    // The start has entered the language page, and a choice there opens the API key page.
    button_labelled(without_a_per_install_language.mount_point, "English").click();
    const shown_after_the_language_page = await shown_on_the_API_key_page(without_a_per_install_language.mount_point);

    const the_removal_notice_under_the_empty_field = {
      field_content: "",
      line_beneath_the_field: UI_text().technical_config.API_key_removal_notice,
    };
    expect({
      with_a_per_install_language: { entry: with_a_per_install_language.entry, ...shown_at_once },
      without_a_per_install_language: { entry: without_a_per_install_language.entry, ...shown_after_the_language_page },
    }).toEqual({
      with_a_per_install_language: { entry: { name: "API_key" }, ...the_removal_notice_under_the_empty_field },
      without_a_per_install_language: {
        entry: { name: "first_startup_language" },
        ...the_removal_notice_under_the_empty_field,
      },
    });
  });

  test("After a successful test, the API key page runs the preload and enters at the initial route, which `determine_initial_route` decides before the preload starts", async () => {
    // The decision is held until the test makes it, so the page can be looked at while it waits; the route decided is the test's own data.
    let decide_the_initial_route: (route: Route) => void = () => {};
    vi.mocked(determine_initial_route).mockReturnValueOnce(
      new Promise<Route>((resolve) => {
        decide_the_initial_route = resolve;
      }),
    );
    // The page is rendered on its own, without the router, so that every navigation it asks for is recorded and none of them is carried out.
    const mount_point = create_mount_point();
    const navigate = vi.fn<Navigate>();
    render_API_key_page(mount_point, navigate);
    const routes_asked_for = (): Route[] => navigate.mock.calls.map(([route]) => route);

    run_the_connection_test(mount_point, { status: "connection_ok" });
    await until(() => vi.mocked(determine_initial_route).mock.calls.length > 0, "the page has asked for the initial route");
    // The page gets the time to ask for whatever it asks for before the initial route is decided.
    await let_pending_work_finish();
    const while_the_initial_route_is_undecided = routes_asked_for();
    decide_the_initial_route({ name: "home" });
    await until(() => navigate.mock.calls.length >= 2, "the page has entered a route after the preload");

    expect({ while_the_initial_route_is_undecided, once_it_is_decided: routes_asked_for() }).toEqual({
      while_the_initial_route_is_undecided: [],
      once_it_is_decided: [{ name: "preload" }, { name: "home" }],
    });
  });

  test("With the API key stored, the initial route the API key page enters is the question page only while no personal data is stored, so a browser that lost only its API key never sees the question page or the restore page", async () => {
    // On a fresh browser the API key page comes after the language page, so the choice made there is stored.
    choose_on_the_language_page("English");
    const on_a_fresh_browser = await routes_after_a_successful_test(render_API_key_page);
    // A browser that lost only its API key: an install that finished onboarding and keeps a conversation, without the API key the first start stored. Worked out once the API key is stored again, its initial route is Home.
    localStorage.clear();
    set_onboarding_completion_flag();
    await store_conversation({ turns: [{ user_prompt: "A question worth keeping.", reply_text: "A reply worth keeping." }] });
    const after_losing_only_the_API_key = await routes_after_a_successful_test(render_API_key_page);

    expect({ on_a_fresh_browser, after_losing_only_the_API_key }).toEqual({
      on_a_fresh_browser: [{ name: "preload" }, { name: "first_startup_question" }],
      after_losing_only_the_API_key: [{ name: "preload" }, { name: "home" }],
    });
  });

  test("The preload is shown after the connection test, before the initial route is entered", async () => {
    // On a fresh browser both pages enter at the initial route, the technical configuration opened without a stored API key: worked out once the API key is stored, the question page.
    const from_the_API_key_page = await routes_after_a_successful_test(render_API_key_page);
    // The API key the first test stored is removed, so the technical configuration is opened without one.
    localStorage.clear();
    const from_the_technical_configuration = await routes_after_a_successful_test(render_technical_config_page);

    expect({ from_the_API_key_page, from_the_technical_configuration }).toEqual({
      from_the_API_key_page: [{ name: "preload" }, { name: "first_startup_question" }],
      from_the_technical_configuration: [{ name: "preload" }, { name: "first_startup_question" }],
    });
  });

  test('The question page holds two inline buttons, "I\'m new here" and "I have a backup", and nothing else: no heading, no forward step, no fixed actions', async () => {
    // The question page comes after the API key page, so an API key that passed the connection test is stored.
    store_API_key();
    const { mount_point, navigate } = start_router();
    navigate({ name: "first_startup_question" });
    await until(() => page_of_route_is_shown({ name: "first_startup_question" }, mount_point), "the question page has rendered");

    expect({ page: Array.from(mount_point.children, layout_of), fixed_actions: fixed_actions_mounted() }).toEqual({
      page: [["DIV", [["BUTTON", "I'm new here"], ["BUTTON", "I have a backup"]]]],
      fixed_actions: [],
    });
  });

  test('"I\'m new here" writes the language preference, `otis_dio_language`, from the per-install language (English while none is stored) and enters onboarding at the appearance step. "I have a backup" opens the restore page', async () => {
    // Each button is pressed on the question page of a start of its own: the question page comes after the API key page, so an API key that passed the connection test is stored, and the per-install language given, if any. The page is rendered on its own, without the router, so that every navigation it asks for is recorded and none of them is carried out; the language preference is read under the name the behaviour gives it.
    const after_pressing = async (
      button: "new_here" | "has_backup",
      per_install_language?: Locale_id,
    ): Promise<{ language_preference: string | null; routes_asked_for: Route[] }> => {
      localStorage.clear();
      store_API_key();
      if (per_install_language !== undefined) write_first_startup_language(per_install_language);
      const mount_point = create_mount_point();
      const navigate = vi.fn<Navigate>();
      render_first_startup_question_page(mount_point, navigate);
      await until(() => page_of_route_is_shown({ name: "first_startup_question" }, mount_point), "the question page has rendered");
      // The page speaks the interface language, so the button is found by its label in that language.
      button_labelled(mount_point, UI_text().first_startup_question[button]).click();
      mount_point.remove();
      return {
        language_preference: localStorage.getItem("otis_dio_language"),
        routes_asked_for: navigate.mock.calls.map(([route]) => route),
      };
    };
    const at_the_appearance_step = [{ name: "onboarding", step: "appearance" }];

    expect({
      I_am_new_here_with_the_per_install_language_english: await after_pressing("new_here", "english"),
      I_am_new_here_with_the_per_install_language_deutsch: await after_pressing("new_here", "deutsch"),
      I_am_new_here_with_the_per_install_language_espanol: await after_pressing("new_here", "espanol"),
      I_am_new_here_while_no_per_install_language_is_stored: await after_pressing("new_here"),
      I_have_a_backup: (await after_pressing("has_backup")).routes_asked_for,
    }).toEqual({
      I_am_new_here_with_the_per_install_language_english: {
        language_preference: "english",
        routes_asked_for: at_the_appearance_step,
      },
      I_am_new_here_with_the_per_install_language_deutsch: {
        language_preference: "deutsch",
        routes_asked_for: at_the_appearance_step,
      },
      I_am_new_here_with_the_per_install_language_espanol: {
        language_preference: "espanol",
        routes_asked_for: at_the_appearance_step,
      },
      I_am_new_here_while_no_per_install_language_is_stored: {
        language_preference: "english",
        routes_asked_for: at_the_appearance_step,
      },
      I_have_a_backup: [{ name: "first_startup_restore" }],
    });
  });

  test('The restore page has the heading "Restore a backup", the restore control, and beneath it one inline button, "Back", to the question page. The restore control is the one that the technical configuration and Backup and restore also compose (`build_restore_backup_control`). The page has no fixed actions', async () => {
    // The restore page comes after the API key page, so an API key that passed the connection test is stored.
    store_API_key();
    const { mount_point, navigate } = start_router();
    navigate({ name: "first_startup_restore" });
    await until(() => page_of_route_is_shown({ name: "first_startup_restore" }, mount_point), "the restore page has rendered");
    const page = Array.from(mount_point.children, layout_of);
    const fixed_actions = fixed_actions_mounted();

    button_labelled(mount_point, UI_text().first_startup_restore.back).click();
    // Back gets the time to lead wherever it leads.
    await let_pending_work_finish();

    expect({
      page,
      fixed_actions,
      question_page_after_back: page_of_route_is_shown({ name: "first_startup_question" }, mount_point),
    }).toEqual({
      // The restore control as `build_restore_backup_control` builds it, before a file is picked.
      page: [["H1", "Restore a backup"], layout_of(build_restore_backup_control()), ["BUTTON", "Back"]],
      fixed_actions: [],
      question_page_after_back: true,
    });
  });

  test("A completed restore on the restore page reloads the page, and with the API key stored the reload enters at the initial route", async () => {
    await store_conversation({ turns: [{ user_prompt: "A question worth keeping.", reply_text: "A reply worth keeping." }] });
    const backup_bytes = await build_backup_archive(
      { local_storage: read_backed_up_local_storage(), object_stores: await read_all_object_stores() },
      new Date(),
    );
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    // The restore page comes after the API key page, so the API key that passed the connection test is stored; the Backup holds none.
    store_API_key();
    // jsdom cannot reload a page, so the location it reports is replaced by one that counts the reloads.
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    vi.stubGlobal("confirm", () => true);
    const mount_point = create_mount_point();
    render_first_startup_restore_page(mount_point, vi.fn<Navigate>());
    await until(() => page_of_route_is_shown({ name: "first_startup_restore" }, mount_point), "the restore page has rendered");

    pick_file(required_element<HTMLInputElement>(mount_point, "input[type=file]"), [
      new File([new Uint8Array(backup_bytes)], "backup.zip", { type: "application/zip" }),
    ]);

    await until(() => reload.mock.calls.length > 0, "the page has been reloaded");
    // The reload enters at the route the start works out from what is stored now: the API key, and the restored install, whose personal data is stored and which had not finished onboarding.
    expect({
      reloads: reload.mock.calls.length,
      restored_conversations: (await read_all_conversations()).length,
      entry_after_the_reload: await determine_initial_route(),
    }).toEqual({ reloads: 1, restored_conversations: 1, entry_after_the_reload: { name: "onboarding", step: "appearance" } });
  });
});

describe("Fixed actions and inline controls", () => {
  test("When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation", async () => {
    const { conversation_id } = await open_conversation_through_router();
    save_unsent_prompt(conversation_id, "A draft that is not sent.");

    button_labelled(fixed_action_slot("top_left"), UI_text().common.home).click();

    expect({ active_id: read_active_conversation_id(), unsent_prompt: read_unsent_prompt(conversation_id) }).toEqual({
      active_id: null,
      unsent_prompt: "A draft that is not sent.",
    });
  });

  test('Once pressed, "Now" is disabled', async () => {
    capture_the_downloads();
    const check = start_the_check(create_mount_point(), await store_before_a_raise());
    const now = await until_the_update_notice_is_shown();
    const disabled_before = now.disabled;
    now.click();
    const disabled_once_pressed = now.disabled;
    await check.ended;
    expect({ disabled_before, disabled_once_pressed }).toEqual({ disabled_before: false, disabled_once_pressed: true });
  });

  test('"Now" is removed after success and after failure', async () => {
    const after_pressing_now = async (versions: Database_versions) => {
      const check = start_the_check(create_mount_point(), versions);
      const now = await until_the_update_notice_is_shown();
      now.click();
      await check.ended;
      return {
        course: check.course(),
        now_in_the_document: now.isConnected,
        forward_steps_left: fixed_action_slot("bottom_right").childElementCount,
      };
    };
    capture_the_downloads();
    const after_success = await after_pressing_now(await store_before_a_raise());
    globalThis.indexedDB = new IDBFactory();
    capture_the_downloads(new Error("The browser of the test refused the download."));
    const after_a_failed_backup = await after_pressing_now(await store_before_a_raise());
    globalThis.indexedDB = new IDBFactory();
    capture_the_downloads();
    const after_a_failed_open = await after_pressing_now(await store_database_of_a_later_build());
    const removed = (course: Course_of_the_check) => ({ course, now_in_the_document: false, forward_steps_left: 0 });
    expect({ after_success, after_a_failed_backup, after_a_failed_open }).toEqual({
      after_success: removed("resolved"),
      after_a_failed_backup: removed("rejected"),
      after_a_failed_open: removed("rejected"),
    });
  });
});

describe("Conversation start", () => {
  test.each([
    ["Clicking another intent button switches the intent", false],
    ["After the first non-whitespace input, a switch of intent updates the stored conversation", true],
  ])("%s", async (_title, switch_after_first_input) => {
    const page = open_conversation_start_page();
    const other_button = page.intent_buttons[intent_index_of("discuss")];

    page.intent_buttons[intent_index_of("learn_about")].click();
    if (!switch_after_first_input) other_button.click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();
    if (switch_after_first_input) other_button.click();

    await until(
      async () => (await read_all_conversations())[0].intent_id === "discuss",
      "the stored conversation carries the new intent",
    );
    expect({
      selected_buttons: page.intent_buttons.filter((button) => button.classList.contains("selected")),
      stored_intents: (await read_all_conversations()).map((conversation) => conversation.intent_id),
    }).toEqual({ selected_buttons: [other_button], stored_intents: ["discuss"] });
  });

  test("After the first non-whitespace input, a reload opens the conversation with its unsent prompt", async () => {
    const page = open_conversation_start_page();
    page.intent_buttons[0].click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();

    window.dispatchEvent(new Event("pagehide"));
    reset_document();
    const { mount_point, navigate } = start_router();
    const entry = await determine_initial_route();
    navigate(entry);
    await until(() => page_of_route_is_shown(entry, mount_point), "the entry page has rendered");

    expect({ entry, unsent_prompt_in_the_box: conversation_elements(mount_point).textarea.value }).toEqual({
      entry: { name: "conversation" },
      unsent_prompt_in_the_box: "A first word.",
    });
  });
});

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

describe("Conversation", () => {
  test("The prompt is the turn's own `user_prompt`, verbatim", async () => {
    const prompt = "A **question** with <b>markup</b> in it,\nand a second line.";
    const { mount_point } = await open_conversation_page({ turns: [{ user_prompt: prompt, reply_text: "A reply." }] });

    expect(conversation_elements(mount_point).prompt_text.textContent).toBe(prompt);
  });
});

describe("Column width and prompt box size", () => {
  test("`otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only", async () => {
    // The preferences are written under the names the behaviours give them.
    localStorage.setItem("otis_dio_wide_column", "true");
    localStorage.setItem("otis_dio_prompt_box_maximized", "true");
    const { navigate } = await open_conversation_through_router();
    // Each effect is read on its own, so that one preference cannot stand in for the other.
    const effects_of_both_preferences = () => ({
      wide_column: wide_column_attribute_is_set(),
      maximized_prompt_box: document.querySelector(".prompt-box-maximized") !== null,
    });

    const on_the_conversation = effects_of_both_preferences();
    navigate({ name: "conversation_start" });
    const on_conversation_start = effects_of_both_preferences();
    navigate({ name: "home" });

    expect({ on_the_conversation, on_conversation_start, on_home: effects_of_both_preferences() }).toEqual({
      on_the_conversation: { wide_column: true, maximized_prompt_box: true },
      on_conversation_start: { wide_column: true, maximized_prompt_box: true },
      on_home: { wide_column: false, maximized_prompt_box: false },
    });
  });
});
