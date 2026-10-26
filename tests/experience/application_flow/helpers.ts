import { IDBFactory } from "fake-indexeddb";

import type { Message_param } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { create_navigate, type Navigate, type Route } from "@src/app_router";
import { act_on_database_versions } from "@src/database_version_check";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_conversation } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { read_database_versions, type Database_versions } from "@src/storage/indexed_db";
import { set_onboarding_completion_flag } from "@src/storage/onboarding_completion_flag_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { fixed_action_slot, type Fixed_action_position } from "@src/ui/fixed_actions";

// The helpers that the tests of more than one chapter of documentation/experience/application_flow.md need.

const fixed_action_positions: readonly Fixed_action_position[] = [
  "top_left",
  "top_right",
  "bottom_left",
  "bottom_centre",
  "bottom_right",
];

const fake_API_key_length = 108;
export const well_formed_API_key =
  anthropic_API_key_prefix + "x".repeat(fake_API_key_length - anthropic_API_key_prefix.length);

export function UI_text() {
  return current_UI_strings();
}

export function reset_document(): void {
  for (const child of Array.from(document.body.children)) {
    if (!child.classList.contains("fixed-actions")) child.remove();
  }
  for (const position of fixed_action_positions) fixed_action_slot(position).replaceChildren();
  for (const attribute_name of document.documentElement.getAttributeNames()) {
    document.documentElement.removeAttribute(attribute_name);
  }
  document.documentElement.scrollTop = 0;
}

export function create_mount_point(): HTMLElement {
  const mount_point = document.createElement("div");
  mount_point.id = "app";
  document.body.append(mount_point);
  return mount_point;
}

export function start_router(): { mount_point: HTMLElement; navigate: Navigate } {
  const mount_point = create_mount_point();
  return { mount_point, navigate: create_navigate(mount_point) };
}

export function required_element<Element_type extends Element>(root: ParentNode, selector: string): Element_type {
  const element = root.querySelector<Element_type>(selector);
  if (element === null) throw new Error(`No element matches "${selector}".`);
  return element;
}

export function button_labelled(root: ParentNode, label: string): HTMLButtonElement {
  const match = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find(
    (button) => button.textContent?.trim() === label,
  );
  if (match === undefined) throw new Error(`No button is labelled "${label}".`);
  return match;
}

function yield_to_event_loop(): Promise<void> {
  return vi.isFakeTimers()
    ? new Promise((resolve) => setImmediate(resolve))
    : new Promise((resolve) => setTimeout(resolve, 0));
}

// Storage and the pages answer through IndexedDB, which takes several turns of the event loop; a test waits for the observable condition instead of for a fixed time.
export async function until(condition: () => boolean | Promise<boolean>, description: string): Promise<void> {
  for (let attempt = 0; attempt < 4000; attempt += 1) {
    if (await condition()) return;
    await yield_to_event_loop();
  }
  throw new Error(`The condition never became true: ${description}`);
}

// Gives work that is already under way the time to finish when the test expects it to change nothing.
export async function let_pending_work_finish(): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) await yield_to_event_loop();
}

export function type_into(textarea: HTMLTextAreaElement | HTMLInputElement, value: string): void {
  textarea.value = value;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

export function store_API_key(): void {
  write_stored_api_key(well_formed_API_key);
}

export function become_onboarded_install(): void {
  store_API_key();
  set_onboarding_completion_flag();
}

interface Planned_turn {
  user_prompt: string;
  reply_text: string;
}

export interface Planned_conversation {
  turns?: Planned_turn[];
  unsent_prompt?: string;
}

function transcript_of(planned_turn: Planned_turn): Message_param[] {
  const user_message: Message_param = { role: "user", content: planned_turn.user_prompt };
  return [user_message, { role: "assistant", content: [{ type: "text", text: planned_turn.reply_text }] }];
}

// The stored state is written through the stores themselves, the way the app writes it, so the validators accept it.
export async function store_conversation(plan: Planned_conversation = {}): Promise<string> {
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

export type Navigate_spy = ReturnType<typeof vi.fn<Navigate>>;

// The page is entered through the router, so the fixed actions of its route are mounted as well.
export async function open_conversation_through_router(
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

export interface Conversation_elements {
  prompt_text: HTMLElement;
  failure_line: HTMLElement;
  textarea: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
  state_line: HTMLElement;
  reveal_button: HTMLButtonElement;
}

export function conversation_elements(mount_point: HTMLElement): Conversation_elements {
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

export function page_of_route_is_shown(route: Route, mount_point: HTMLElement): boolean {
  switch (route.name) {
    case "first_startup_question":
      return Array.from(mount_point.querySelectorAll("button")).some(
        (button) => button.textContent === UI_text().first_startup_question.new_here,
      );
    case "conversation":
      return mount_point.querySelector(".conversation-view") !== null;
    default:
      throw new Error(`The test cannot tell whether the page of the route "${route.name}" is shown.`);
  }
}

export const personal_data_database_name = "otis_dio_personal_data";

// The build's `database_version` is 1, so no start meets a raise yet: the check is handed one, from the version the browser holds to a version above it.
export async function store_before_a_raise(): Promise<Database_versions> {
  await store_conversation({ turns: [{ user_prompt: "A question worth keeping.", reply_text: "A reply worth keeping." }] });
  const { stored_version } = await read_database_versions();
  if (stored_version === null) throw new Error("The test stored no personal data database.");
  return { stored_version, opened_version: stored_version + 1 };
}

// jsdom downloads nothing: the file the Backup hands to the browser is taken from the object URL it asks for, and the click that would start the download does nothing. A failure given makes the hand-over fail with it.
export function capture_the_downloads(failure?: Error): void {
  vi.spyOn(URL, "createObjectURL").mockImplementation((): string => {
    if (failure !== undefined) throw failure;
    return "blob:backup";
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
}

export type Course_of_the_check = "waiting" | "resolved" | "rejected";

interface Running_check {
  course: () => Course_of_the_check;
  // Settles once the check has ended, whichever way.
  ended: Promise<void>;
}

export function start_the_check(mount_point: HTMLElement, versions: Database_versions): Running_check {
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

export async function until_the_update_notice_is_shown(): Promise<HTMLButtonElement> {
  await until(() => now_button() !== null, "the update notice holds its button");
  const button = now_button();
  if (button === null) throw new Error("The update notice holds no button.");
  return button;
}

// Each test starts in a fresh browser: empty storage, an empty document, timers the test moves itself, and no network.
export function prepare_a_fresh_browser(): void {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  reset_document();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("fetch", async () => {
    throw new Error("The test environment has no network.");
  });
}

export async function clean_up_after_the_test(): Promise<void> {
  window.dispatchEvent(new Event("pagehide"));
  // A turn the test started and did not wait for reaches the stub now, not during the next test.
  await let_pending_work_finish();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
}
