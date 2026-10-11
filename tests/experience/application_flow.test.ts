import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import {
  run_otis_tool_turn,
  verify_api_key_connection,
  type Otis_reply_outcome,
  type Tool_dispatch,
} from "@src/anthropic/anthropic_client_seam";
import type { Message_param, Tool_use_block } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_length, anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { create_navigate, type Navigate, type Onboarding_step, type Route } from "@src/app_router";
import { build_backup_archive } from "@src/backup/backup_archive";
import { is_any_personal_data_stored } from "@src/backup/personal_data_check";
import { read_all_object_stores, read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { is_log_export_overlay_open } from "@src/diagnostics/log_export_overlay";
import { bundled_font_families, size_steps } from "@src/fonts/font_catalog";
import { determine_initial_route } from "@src/initial_route";
import { install_submit_shortcuts } from "@src/input_shortcuts";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { locale_options } from "@src/localisation/locale";
import { install_model_selection_hotkey, model_selection_section_id } from "@src/model_selection_hotkey";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { registered_conversation_turn } from "@src/otis/conversation_turn";
import { available_intents } from "@src/otis/otis_prose_layers";
import { render_conversation_page } from "@src/pages/conversation_page";
import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { render_config_hub_page } from "@src/pages/config_hub_page";
import { render_home_page } from "@src/pages/home_page";
import { render_onboarding_step } from "@src/pages/onboarding/onboarding";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { render_appearance_page } from "@src/pages/appearance_page";
import { preload_then_enter } from "@src/preload/asset_preloading";
import { read_active_conversation_id, set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_category } from "@src/storage/conversation_category_store";
import {
  create_conversation,
  read_active_conversation,
  read_all_conversations,
  read_conversation_by_id,
  sort_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { commit_meeting_turn } from "@src/storage/meeting_turn_commit";
import {
  read_onboarding_completion_flag,
  set_onboarding_completion_flag,
} from "@src/storage/onboarding_completion_flag_store";
import { save_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";
import { read_person_information } from "@src/storage/person_information_store";
import {
  read_prompt_box_maximized,
  read_wide_column,
  write_code_font,
  write_font_size,
  write_language,
  write_reading_font,
  write_theme,
  write_visual_representation,
  write_wide_column,
} from "@src/storage/preference_store";
import {
  anthropic_api_key_storage_key,
  clear_stored_api_key,
  read_model_selection_revealed,
  set_API_key_removal_flag,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { install_thinking_visual_hotkeys } from "@src/thinking_visuals/thinking_visual_hotkey_listener";
import { create_thinking_visual_overlay } from "@src/thinking_visuals/thinking_visual_overlay";
import type { Thinking_visual } from "@src/thinking_visuals/thinking_visual";
import { fixed_action_slot, place_forward_step, type Fixed_action_position } from "@src/ui/fixed_actions";
import { visual_representations } from "@src/visual_representation/visual_representation_catalog";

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

const fixed_action_positions: readonly Fixed_action_position[] = [
  "top_left",
  "top_right",
  "bottom_left",
  "bottom_centre",
  "bottom_right",
];

const well_formed_API_key =
  anthropic_API_key_prefix + "x".repeat(anthropic_API_key_length - anthropic_API_key_prefix.length);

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

function slot_buttons(position: Fixed_action_position): HTMLButtonElement[] {
  return Array.from(fixed_action_slot(position).querySelectorAll<HTMLButtonElement>("button"));
}

function slot_labels(position: Fixed_action_position): string[] {
  return slot_buttons(position).map((button) => button.textContent?.trim() ?? "");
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

function press_key(target: EventTarget, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

function pick_file(file_input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(file_input, "files", { value: files, configurable: true });
  file_input.dispatchEvent(new Event("change", { bubbles: true }));
}

function PDF_file(name: string, content: string): File {
  return new File([content], name, { type: "application/pdf" });
}

function store_API_key(): void {
  write_stored_api_key(well_formed_API_key);
}

function become_onboarded_install(): void {
  store_API_key();
  set_onboarding_completion_flag();
}

async function snapshot_of_storage(): Promise<{
  local_storage: Record<string, string>;
  object_stores: Record<string, unknown[]>;
  active_conversation_id: string | null;
}> {
  return {
    local_storage: read_backed_up_local_storage(),
    object_stores: await read_all_object_stores(),
    active_conversation_id: read_active_conversation_id(),
  };
}

function user_message_of(request: { messages: Message_param[] }): Message_param {
  const last_message = request.messages.at(-1);
  if (last_message === undefined) throw new Error("The request carries no message.");
  return last_message;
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

function documents_of(message: Message_param): Array<{ title: string | null | undefined; data: string }> {
  if (typeof message.content === "string") return [];
  return message.content.flatMap((block) =>
    block.type === "document" && block.source.type === "base64"
      ? [{ title: block.title, data: block.source.data }]
      : [],
  );
}

function tool_use(name: string, input: Record<string, unknown>): Tool_use_block {
  return { type: "tool_use", id: `tool_use_of_${name}`, name, input } as Tool_use_block;
}

interface Planned_turn {
  user_prompt: string;
  reply_text: string;
  turn_status?: Stored_turn["turn_status"];
  document_titles?: string[];
}

interface Planned_conversation {
  intent_id?: string;
  turns?: Planned_turn[];
  title?: string;
  category_name?: string;
  category_id_without_category?: string;
  unsent_prompt?: string;
}

function transcript_of(planned_turn: Planned_turn): Message_param[] {
  const document_blocks = (planned_turn.document_titles ?? []).map((title) => ({
    type: "document" as const,
    source: { type: "base64" as const, media_type: "application/pdf" as const, data: "JVBERg==" },
    title,
  }));
  const user_message: Message_param =
    document_blocks.length === 0
      ? { role: "user", content: planned_turn.user_prompt }
      : { role: "user", content: [...document_blocks, { type: "text", text: planned_turn.user_prompt }] };
  return [user_message, { role: "assistant", content: [{ type: "text", text: planned_turn.reply_text }] }];
}

// The stored state is written through the stores themselves, the way the app writes it, so the validators accept it.
async function store_conversation(plan: Planned_conversation = {}): Promise<string> {
  const conversation_id = crypto.randomUUID();
  const intent_id = plan.intent_id ?? "learn_about";
  await create_conversation({ conversation_id, intent_id, conversation_opening: render_conversation_opening() });
  for (const [index, planned_turn] of (plan.turns ?? []).entries()) {
    await commit_conversation_turn({
      conversation_id,
      turn: {
        turn_id: `turn_${index}_of_${conversation_id}`,
        intent_id,
        user_prompt: planned_turn.user_prompt,
        turn_status: planned_turn.turn_status ?? "complete",
        created_at: new Date().toISOString(),
        messages: transcript_of(planned_turn),
        message_id: `message_${index}`,
      },
      tool_results: [],
      staged_steps: [],
    });
  }
  if (plan.unsent_prompt !== undefined) save_unsent_prompt(conversation_id, plan.unsent_prompt);
  if (plan.title !== undefined) {
    const category_id =
      plan.category_id_without_category ?? (await create_category(plan.category_name ?? "A category")).category_id;
    await sort_conversation(conversation_id, { title: plan.title, summary: "A summary.", category_id });
  }
  return conversation_id;
}

async function store_wrapped_meeting(): Promise<void> {
  await commit_meeting_turn({
    meeting_kind: "meet_otis",
    turn: {
      turn_id: "meeting_turn_of_the_test",
      user_message: "A message from the person.",
      wraps: true,
      created_at: new Date().toISOString(),
      messages: [
        { role: "user", content: "A message from the person." },
        { role: "assistant", content: [{ type: "text", text: "A closing line." }] },
      ],
      message_id: "meeting_message_of_the_test",
    },
    closes_meeting: true,
    staged_steps: [],
  });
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
  heading: HTMLElement;
  presence: HTMLElement;
  category_line: HTMLElement;
  title_line: HTMLElement;
  flip_controls: HTMLElement;
  flip_back_button: HTMLButtonElement;
  flip_forward_button: HTMLButtonElement;
  position_label: HTMLElement;
  conversation_view: HTMLElement;
  turn_prompt: HTMLElement;
  prompt_text: HTMLElement;
  prompt_documents: HTMLElement;
  prompt_toggle: HTMLButtonElement;
  reply: HTMLElement;
  waiting_area: HTMLElement;
  thinking_visual_shelf: HTMLElement;
  failure_line: HTMLElement;
  prompt_box: HTMLElement;
  textarea: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
  attach_button: HTMLButtonElement;
  file_input: HTMLInputElement;
  size_toggle: HTMLButtonElement;
  status_line: HTMLElement;
  state_line: HTMLElement;
  reveal_button: HTMLButtonElement;
  sort_button: HTMLButtonElement;
  overlay: HTMLElement;
}

function conversation_elements(mount_point: HTMLElement): Conversation_elements {
  const prompt_box = required_element<HTMLElement>(mount_point, ".prompt-box");
  return {
    heading: required_element(mount_point, "h1"),
    presence: required_element(mount_point, ".otis-presence"),
    category_line: required_element(mount_point, ".conversation-category"),
    title_line: required_element(mount_point, ".conversation-title"),
    flip_controls: required_element(mount_point, ".conversation-flip-controls"),
    flip_back_button: required_element(mount_point, ".conversation-flip-controls button:first-of-type"),
    flip_forward_button: required_element(mount_point, ".conversation-flip-controls button:last-of-type"),
    position_label: required_element(mount_point, ".conversation-flip-controls span"),
    conversation_view: required_element(mount_point, ".conversation-view"),
    turn_prompt: required_element(mount_point, ".turn-prompt"),
    prompt_text: required_element(mount_point, ".turn-prompt-text"),
    prompt_documents: required_element(mount_point, ".turn-prompt-documents"),
    prompt_toggle: required_element(mount_point, ".turn-prompt-toggle"),
    reply: required_element(mount_point, ".otis-reply"),
    waiting_area: required_element(mount_point, ".waiting-area"),
    thinking_visual_shelf: required_element(mount_point, ".thinking-visual-shelf"),
    failure_line: required_element(mount_point, ".waiting-area > p"),
    prompt_box,
    textarea: required_element(prompt_box, "textarea"),
    send_button: required_element(prompt_box, "button[data-send-shortcut]"),
    attach_button: required_element(prompt_box, ".prompt-box-attach"),
    file_input: required_element(prompt_box, "input[type=file]"),
    size_toggle: required_element(prompt_box, ".prompt-box-size-toggle"),
    status_line: required_element(prompt_box, ":scope > p"),
    state_line: required_element(fixed_action_slot("bottom_centre"), ".fixed-action-state-line"),
    reveal_button: required_element(fixed_action_slot("bottom_centre"), ".fixed-action-reveal"),
    sort_button: button_labelled(fixed_action_slot("top_right"), UI_text().conversation.sort_conversation),
    overlay: required_element(mount_point, ".thinking-visual-overlay"),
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

// What the seam does when Anthropic answers 401: the stored API key goes and the removal is marked.
function clear_stored_API_key_as_the_seam_does(): void {
  clear_stored_api_key();
  set_API_key_removal_flag();
}

function displayed_onboarding_step(mount_point: HTMLElement): Onboarding_step | null {
  const text = UI_text();
  const heading = mount_point.querySelector("h1")?.textContent ?? null;
  if (heading === null) {
    const labels = Array.from(mount_point.querySelectorAll("button")).map((button) => button.textContent);
    return locale_options.every((option) => labels.includes(option.endonym)) ? "language" : null;
  }
  const steps_by_heading = new Map<string, Onboarding_step>([
    [text.onboarding.appearance.page_heading, "appearance"],
    [text.onboarding.visual_representation.page_heading, "visual_representation"],
    [text.onboarding.welcome.page_heading, "welcome"],
    [text.onboarding.meet_otis.page_heading, "meet_otis"],
  ]);
  return steps_by_heading.get(heading) ?? null;
}

function page_of_route_is_shown(route: Route, mount_point: HTMLElement): boolean {
  const text = UI_text();
  const heading = mount_point.querySelector("h1")?.textContent ?? null;
  switch (route.name) {
    case "technical_config":
      return mount_point.querySelector("#anthropic_api_key_input") !== null;
    case "preload":
      return mount_point.querySelector(".preload-screen") !== null;
    case "onboarding":
      return displayed_onboarding_step(mount_point) === route.step;
    case "home":
      return mount_point.querySelector(".home-header") !== null;
    case "config_hub":
      return heading === text.config_hub.page_heading;
    case "appearance":
      return heading === text.appearance.page_heading;
    case "reread_intro":
      return heading === text.onboarding.welcome.page_heading;
    case "backup_restore":
      return heading === text.backup_restore.page_heading;
    case "conversation_start":
      return heading === text.conversation_start.page_heading;
    case "conversation":
      return mount_point.querySelector(".conversation-view") !== null;
  }
}

beforeAll(() => {
  install_submit_shortcuts();
  install_model_selection_hotkey();
  install_thinking_visual_hotkeys();
});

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
});

afterEach(async () => {
  press_key(document, { key: "Escape" });
  window.dispatchEvent(new Event("pagehide"));
  // A turn the test started and did not wait for reaches the stub now, not during the next test.
  await let_pending_work_finish();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const onboarding_steps_in_order: readonly Onboarding_step[] = [
  "language",
  "appearance",
  "visual_representation",
  "welcome",
  "meet_otis",
];

const every_route: readonly Route[] = [
  { name: "technical_config" },
  { name: "preload" },
  ...onboarding_steps_in_order.map((step): Route => ({ name: "onboarding", step })),
  { name: "home" },
  { name: "config_hub" },
  { name: "appearance" },
  { name: "reread_intro" },
  { name: "backup_restore" },
  { name: "conversation_start" },
  { name: "conversation" },
];

function route_label(route: Route): string {
  return route.name === "onboarding" ? `onboarding/${route.step}` : route.name;
}

async function page_appears(route: Route, mount_point: HTMLElement): Promise<boolean> {
  try {
    await until(() => page_of_route_is_shown(route, mount_point), `the page of ${route_label(route)} has rendered`);
    return true;
  } catch {
    return false;
  }
}

// A route whose page needs stored state gets it here, so every route can be entered the way a person enters it.
async function prepare_state_for_every_route(parts: { onboarding_completed: boolean }): Promise<void> {
  store_API_key();
  if (parts.onboarding_completed) set_onboarding_completion_flag();
  set_active_conversation_id(
    await store_conversation({ turns: [{ user_prompt: "A question of the test.", reply_text: "A reply of the test." }] }),
  );
}

async function labels_by_route_in_a_slot(
  routes: readonly Route[],
  position: Fixed_action_position,
): Promise<Record<string, string[]>> {
  const { mount_point, navigate } = start_router();
  const labels: Record<string, string[]> = {};
  for (const route of routes) {
    navigate(route);
    await until(() => page_of_route_is_shown(route, mount_point), `the page of ${route_label(route)} has rendered`);
    labels[route_label(route)] = slot_labels(position);
  }
  return labels;
}

function render_config_hub(): { mount_point: HTMLElement; navigate: Navigate_spy } {
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_config_hub_page(mount_point, navigate);
  return { mount_point, navigate };
}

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

function enter_API_key_and_test(mount_point: HTMLElement): void {
  type_into(required_element<HTMLTextAreaElement>(mount_point, "#anthropic_api_key_input"), well_formed_API_key);
  button_labelled(mount_point, UI_text().technical_config.test).click();
}

function wide_narrow_toggle_label(): string {
  return `${UI_text().common.wide_column}${UI_text().common.narrow_column}`;
}

function routes_other_than(excluded_names: readonly Route["name"][]): Route[] {
  return every_route.filter((route) => !excluded_names.includes(route.name));
}

const an_earlier_turn: Planned_turn = { user_prompt: "An earlier question.", reply_text: "An earlier reply." };

function listed_document_names(elements: Conversation_elements): string[] {
  return Array.from(elements.prompt_box.querySelectorAll(".prompt-box-documents li span"), (name) => name.textContent ?? "");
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

// What a reload leaves of the application: the storage, and a router that starts from the initial route with no memory of what the page held. The modules are loaded again, so the registry of running turns starts empty.
async function reload_application(): Promise<{
  mount_point: HTMLElement;
  turns_sent_since_the_reload: () => number;
  leave: () => void;
}> {
  const layers_of_the_old_modules = Array.from(document.querySelectorAll(".fixed-actions"));
  for (const child of Array.from(document.body.children)) child.remove();
  vi.resetModules();
  const [router, initial_route, seam] = await Promise.all([
    import("@src/app_router"),
    import("@src/initial_route"),
    import("@src/anthropic/anthropic_client_seam"),
  ]);
  const turns_sent_when_loaded = vi.mocked(seam.run_otis_tool_turn).mock.calls.length;
  const mount_point = create_mount_point();
  router.create_navigate(mount_point)(initial_route.determine_initial_route());
  return {
    mount_point,
    turns_sent_since_the_reload: () => vi.mocked(seam.run_otis_tool_turn).mock.calls.length - turns_sent_when_loaded,
    leave: () => {
      for (const child of Array.from(document.body.children)) child.remove();
      document.body.append(...layers_of_the_old_modules);
    },
  };
}

const three_turns: Planned_turn[] = [
  { user_prompt: "The first question.", reply_text: "The first reply." },
  { user_prompt: "The second question.", reply_text: "The second reply." },
  { user_prompt: "The third question.", reply_text: "The third reply." },
];

function scenes_shown(mount_point: HTMLElement): string[] {
  const text = UI_text().conversation;
  return Array.from(mount_point.querySelectorAll<HTMLImageElement>(".otis-presence img"))
    .filter(is_shown)
    .map((image) => {
      if (image.alt === text.turning_to_you_alt) return "turning_to_you";
      if (image.alt === text.looking_into_the_distance_alt) return "looking_into_the_distance";
      return image.alt;
    });
}

function position_of(elements: Conversation_elements): string {
  return elements.position_label.textContent?.trim() ?? "";
}

function reply_text_of_page(elements: Conversation_elements): string {
  return elements.reply.textContent?.trim() ?? "";
}

async function until_revealed(elements: Conversation_elements, position: string): Promise<void> {
  await until_waiting_state(elements, "idle");
  await until(() => position_of(elements) === position, `the page shows the turn ${position}`);
}

async function converse_one_turn(elements: Conversation_elements, prompt: string, reply: string, position: string): Promise<void> {
  const model_turn = hold_next_model_turn();
  await send_prompt(elements, prompt);
  model_turn.reply(reply);
  await until_waiting_state(elements, "ready");
  elements.reveal_button.click();
  await until_revealed(elements, position);
}

function column_width_toggle(): HTMLButtonElement {
  return required_element(fixed_action_slot("bottom_left"), ".fixed-action-toggle");
}

function active_toggle_labels(toggle: HTMLElement): string[] {
  return Array.from(toggle.querySelectorAll(".fixed-action-toggle-label"))
    .filter((label) => !label.classList.contains("is-inactive"))
    .map((label) => label.textContent ?? "");
}

function wide_column_attribute_is_set(): boolean {
  return document.documentElement.hasAttribute("data-wide-column");
}

// The preferences are written under the names the behaviours give them.
function switch_on_both_preferences(): void {
  localStorage.setItem("otis_dio_wide_column", "true");
  localStorage.setItem("otis_dio_prompt_box_maximized", "true");
}

async function effects_of_both_preferences_by_route(): Promise<Record<string, { wide_column: boolean; maximized_prompt_boxes: number }>> {
  await prepare_state_for_every_route({ onboarding_completed: true });
  switch_on_both_preferences();
  const { mount_point, navigate } = start_router();
  const effects: Record<string, { wide_column: boolean; maximized_prompt_boxes: number }> = {};
  for (const route of every_route) {
    navigate(route);
    await until(() => page_of_route_is_shown(route, mount_point), `the page of ${route_label(route)} has rendered`);
    effects[route_label(route)] = {
      wide_column: wide_column_attribute_is_set(),
      maximized_prompt_boxes: document.querySelectorAll(".prompt-box-maximized").length,
    };
  }
  return effects;
}

describe("The whole journey", () => {
  test("At first startup, the technical configuration comes first and is separate from onboarding", async () => {
    const { mount_point, navigate } = start_router();

    const entry = determine_initial_route();
    navigate(entry);
    await until(() => page_of_route_is_shown(entry, mount_point), "the entry page has rendered");

    expect({ entry, onboarding_step_shown: displayed_onboarding_step(mount_point) }).toEqual({
      entry: { name: "technical_config" },
      onboarding_step_shown: null,
    });
  });

  test("Onboarding runs once per install", () => {
    store_API_key();
    save_onboarding_resume_step("welcome");
    set_onboarding_completion_flag();

    expect(determine_initial_route()).toEqual({ name: "home" });
  });

  test("Onboarding runs its steps in this order: Language, Appearance, Visual representation, Welcome, Meet Otis", async () => {
    store_API_key();
    const { mount_point, navigate } = start_router();
    const text = UI_text();
    const steps_in_order: Array<Onboarding_step | null> = [];

    navigate({ name: "onboarding", step: "language" });
    steps_in_order.push(displayed_onboarding_step(mount_point));

    button_labelled(mount_point, locale_options[0].endonym).click();
    steps_in_order.push(displayed_onboarding_step(mount_point));

    button_labelled(fixed_action_slot("bottom_right"), text.common.continue).click();
    steps_in_order.push(displayed_onboarding_step(mount_point));

    button_labelled(mount_point, text.appearance.visual_none_label).click();
    await until(() => displayed_onboarding_step(mount_point) === "welcome", "the Welcome step has rendered");
    steps_in_order.push(displayed_onboarding_step(mount_point));

    await until(
      () => slot_labels("bottom_right").includes(text.onboarding.welcome.take_a_seat),
      "the Welcome step offers its forward step",
    );
    button_labelled(fixed_action_slot("bottom_right"), text.onboarding.welcome.take_a_seat).click();
    await until(() => displayed_onboarding_step(mount_point) === "meet_otis", "the Meet Otis step has rendered");
    steps_in_order.push(displayed_onboarding_step(mount_point));

    expect(steps_in_order).toEqual(["language", "appearance", "visual_representation", "welcome", "meet_otis"]);
  });

  test("At Meet Otis, the person information is written for the first time", async () => {
    store_API_key();
    const person_information_before = await read_person_information();
    const { mount_point, navigate } = start_router();

    navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => displayed_onboarding_step(mount_point) === "meet_otis", "the Meet Otis step has rendered");

    expect({ before: person_information_before, after: await read_person_information() }).toEqual({
      before: null,
      after: "",
    });
  });

  test("Onboarding ends with Continue, which sets the onboarding completion flag", async () => {
    store_API_key();
    await store_wrapped_meeting();
    const { mount_point, navigate } = start_router();
    navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => displayed_onboarding_step(mount_point) === "meet_otis", "the Meet Otis step has rendered");
    await until(
      () => slot_buttons("bottom_right").some(is_shown),
      "the closed meeting offers its forward step",
    );
    const flag_before = read_onboarding_completion_flag();

    button_labelled(fixed_action_slot("bottom_right"), UI_text().common.continue).click();

    expect({ before: flag_before, after: read_onboarding_completion_flag() }).toEqual({
      before: false,
      after: true,
    });
  });

  test("After Continue ends onboarding, the person arrives at Home", async () => {
    store_API_key();
    await store_wrapped_meeting();
    const { mount_point, navigate } = start_router();
    navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => slot_buttons("bottom_right").some(is_shown), "the closed meeting offers its forward step");

    button_labelled(fixed_action_slot("bottom_right"), UI_text().common.continue).click();

    expect(await page_appears({ name: "home" }, mount_point)).toBe(true);
  });

  test("When the API key is removed at Meet Otis, the app goes to the technical configuration", async () => {
    store_API_key();
    const { mount_point, navigate } = start_router();
    vi.mocked(run_otis_tool_turn).mockImplementationOnce(async () => {
      clear_stored_API_key_as_the_seam_does();
      return { status: "access_rejected", http_status: 401, message: "The key of the test is invalid." };
    });
    navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => displayed_onboarding_step(mount_point) === "meet_otis", "the Meet Otis step has rendered");
    type_into(required_element<HTMLTextAreaElement>(mount_point, "textarea"), "A first message.");

    button_labelled(mount_point, UI_text().prompt_box.send).click();

    expect(await page_appears({ name: "technical_config" }, mount_point)).toBe(true);
  });

  test("On Home, Start new conversation leads to Conversation start", async () => {
    const mount_point = create_mount_point();
    const navigate = vi.fn<Navigate>();
    render_home_page(mount_point, navigate);
    await until(() => page_of_route_is_shown({ name: "home" }, mount_point), "Home has rendered");

    button_labelled(mount_point, UI_text().home.start_new_conversation).click();

    expect(navigate.mock.calls).toEqual([[{ name: "conversation_start" }]]);
  });

  test("On Home, Continue a conversation leads to the Conversation", async () => {
    const conversation_id = await store_conversation({ turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }] });
    const mount_point = create_mount_point();
    const navigate = vi.fn<Navigate>();
    render_home_page(mount_point, navigate);
    await until(() => mount_point.querySelector(".home-shelf__entry") !== null, "the shelf has rendered");

    required_element<HTMLButtonElement>(mount_point, ".home-shelf__entry").click();

    expect({ navigations: navigate.mock.calls, active_conversation_id: read_active_conversation_id() }).toEqual({
      navigations: [[{ name: "conversation" }]],
      active_conversation_id: conversation_id,
    });
  });
});

describe("The pages and the router", () => {
  test("`create_navigate` applies the theme", () => {
    write_theme("dark");
    const { navigate } = start_router();

    navigate({ name: "preload" });

    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  test("`create_navigate` applies the font", () => {
    write_reading_font("dejavu_serif");
    write_code_font("fira_code");
    write_font_size("large");
    const { navigate } = start_router();

    navigate({ name: "preload" });

    const root_style = document.documentElement.style;
    expect({
      reading_font: root_style.getPropertyValue("--font-body").startsWith('"DejaVu Serif"'),
      code_font: root_style.getPropertyValue("--font-mono").startsWith('"Fira Code"'),
      text_size: root_style.fontSize,
    }).toEqual({
      reading_font: true,
      code_font: true,
      text_size: `${size_steps.find((step) => step.id === "large")?.root_percent}%`,
    });
  });

  test("`create_navigate` applies the document language", () => {
    write_language("deutsch");
    const { navigate } = start_router();

    navigate({ name: "preload" });

    expect(document.documentElement.lang).toBe("de");
  });

  test("`create_navigate` renders one page into the mount point after it applies the theme, the font and the document language", () => {
    write_theme("dark");
    write_reading_font("dejavu_serif");
    write_language("deutsch");
    const { mount_point, navigate } = start_router();
    // The finished page cannot show which change came first; the mutation records keep their order.
    const observer = new MutationObserver(() => {});
    observer.observe(document.documentElement, { attributes: true });
    observer.observe(mount_point, { childList: true });

    navigate({ name: "preload" });

    const records = observer.takeRecords();
    observer.disconnect();
    const index_of_first = (matches: (record: MutationRecord) => boolean): number => records.findIndex(matches);
    const page_rendered = index_of_first((record) => record.target === mount_point && record.addedNodes.length > 0);
    const applied = ["data-theme", "style", "lang"].map((attribute_name) =>
      index_of_first((record) => record.type === "attributes" && record.attributeName === attribute_name),
    );
    expect({
      everything_was_applied: applied.every((index) => index >= 0),
      all_before_the_page: applied.every((index) => index < page_rendered),
      pages_in_mount_point: mount_point.children.length,
    }).toEqual({ everything_was_applied: true, all_before_the_page: true, pages_in_mount_point: 1 });
  });

  test("The routes are `technical_config`, `preload`, `onboarding` with its step, `home`, `config_hub`, `appearance`, `reread_intro`, `backup_restore`, `conversation_start` and `conversation`", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });
    const { mount_point, navigate } = start_router();
    const page_rendered_by_route: Record<string, boolean> = {};

    for (const route of every_route) {
      navigate(route);
      page_rendered_by_route[route_label(route)] = await page_appears(route, mount_point);
    }

    expect(page_rendered_by_route).toEqual(
      Object.fromEntries(every_route.map((route) => [route_label(route), true])),
    );
  });

  test("The router resets the viewport to the top on every navigation", () => {
    const { navigate } = start_router();
    const offsets_after_navigation: number[] = [];

    for (const route of [{ name: "preload" }, { name: "config_hub" }] satisfies Route[]) {
      document.documentElement.scrollTop = 400;
      navigate(route);
      offsets_after_navigation.push(document.documentElement.scrollTop);
    }

    expect(offsets_after_navigation).toEqual([0, 0]);
  });

  test("When no API key is stored (first startup), `determine_initial_route` decides the technical configuration as the entry", () => {
    expect(determine_initial_route()).toEqual({ name: "technical_config" });
  });

  test("When an API key is stored, the onboarding completion flag is not set and a resume step is saved, `determine_initial_route` decides onboarding at the saved resume step as the entry", () => {
    store_API_key();
    save_onboarding_resume_step("welcome");

    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "welcome" });
  });

  test("When an API key is stored, the onboarding completion flag is not set and no resume step is saved, `determine_initial_route` decides onboarding at the language step as the entry", () => {
    store_API_key();

    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  test("When an API key is stored, the onboarding completion flag is set and an active conversation is stored, `determine_initial_route` decides that conversation as the entry", () => {
    become_onboarded_install();
    set_active_conversation_id("a-conversation-of-the-test");

    expect(determine_initial_route()).toEqual({ name: "conversation" });
  });

  test("When an API key is stored, the onboarding completion flag is set and no active conversation is stored, `determine_initial_route` decides Home as the entry", () => {
    become_onboarded_install();

    expect(determine_initial_route()).toEqual({ name: "home" });
  });

  test("Home shows the shelf of previous conversations", async () => {
    await store_conversation({ turns: [{ user_prompt: "The first earlier question.", reply_text: "A reply." }] });
    await store_conversation({ turns: [{ user_prompt: "The second earlier question.", reply_text: "A reply." }] });
    const mount_point = create_mount_point();

    render_home_page(mount_point, vi.fn<Navigate>());
    await until(() => mount_point.querySelectorAll(".home-shelf__entry").length === 2, "the shelf lists both conversations");

    expect({
      heading: required_element(mount_point, "h2").textContent,
      titles: Array.from(mount_point.querySelectorAll(".home-shelf__title"), (title) => title.textContent).sort(),
    }).toEqual({
      heading: UI_text().home.previous_conversations_heading,
      titles: ["The first earlier question.", "The second earlier question."],
    });
  });

  test("Home shows the Start new conversation button", async () => {
    const mount_point = create_mount_point();

    render_home_page(mount_point, vi.fn<Navigate>());
    await until(() => page_of_route_is_shown({ name: "home" }, mount_point), "Home has rendered");

    expect(is_shown(button_labelled(mount_point, UI_text().home.start_new_conversation))).toBe(true);
  });

  test("Home is the only place a conversation is started or continued", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });
    const { mount_point, navigate } = start_router();
    const pages_around_home = every_route.filter(
      (route) => !["home", "conversation_start", "conversation"].includes(route.name),
    );
    const offers_by_route: Record<string, boolean> = {};

    for (const route of pages_around_home) {
      navigate(route);
      await until(() => page_of_route_is_shown(route, mount_point), `the page of ${route_label(route)} has rendered`);
      const offers_start = Array.from(document.body.querySelectorAll("button")).some(
        (button) => button.textContent?.trim() === UI_text().home.start_new_conversation,
      );
      const offers_continue = document.body.querySelector(".home-shelf__entry") !== null;
      offers_by_route[route_label(route)] = offers_start || offers_continue;
    }

    expect(offers_by_route).toEqual(
      Object.fromEntries(pages_around_home.map((route) => [route_label(route), false])),
    );
  });

  test("The Configuration hub leads to Appearance", () => {
    const { mount_point, navigate } = render_config_hub();

    button_labelled(mount_point, UI_text().config_hub.appearance).click();

    expect(navigate.mock.calls).toEqual([[{ name: "appearance" }]]);
  });

  test("Appearance covers language, theme, visual representation, fonts and text size", () => {
    const mount_point = create_mount_point();

    render_appearance_page(mount_point, vi.fn<Navigate>());

    const text = UI_text().appearance;
    const headings = Array.from(mount_point.querySelectorAll(".appearance-rail h2"), (heading) => heading.textContent);
    expect(headings.sort()).toEqual(
      [text.language_heading, text.theme_heading, text.reading_font_heading, text.code_font_heading, text.size_heading, text.visual_representation_heading].sort(),
    );
  });

  test("The Configuration hub leads to the technical configuration", () => {
    const { mount_point, navigate } = render_config_hub();

    button_labelled(mount_point, UI_text().config_hub.technical_config).click();

    expect(navigate.mock.calls).toEqual([[{ name: "technical_config" }]]);
  });

  test("The Configuration hub leads to Backup and restore", () => {
    const { mount_point, navigate } = render_config_hub();

    button_labelled(mount_point, UI_text().config_hub.backup_restore).click();

    expect(navigate.mock.calls).toEqual([[{ name: "backup_restore" }]]);
  });

  test("The Configuration hub leads to the re-read of the welcome text", () => {
    const { mount_point, navigate } = render_config_hub();

    button_labelled(mount_point, UI_text().config_hub.reread_intro).click();

    expect(navigate.mock.calls).toEqual([[{ name: "reread_intro" }]]);
  });

  test("The Configuration hub leads to the Manual", () => {
    const { mount_point } = render_config_hub();

    expect(required_element(mount_point, "a").textContent).toBe(UI_text().config_hub.manual);
  });

  test("The Manual opens the rendered `Otis_Manual.html` in a new tab", () => {
    const { mount_point } = render_config_hub();

    const manual_link = required_element<HTMLAnchorElement>(mount_point, "a");

    expect({ file: manual_link.getAttribute("href"), target: manual_link.target }).toEqual({
      file: "Otis_Manual.html",
      target: "_blank",
    });
  });

  test("The Manual is the one entry of the Configuration hub that leaves the app", () => {
    const { mount_point } = render_config_hub();

    const entries = Array.from(mount_point.children).filter((child) => child.tagName !== "H1");

    expect(entries.filter((entry) => entry.tagName === "A").map((entry) => entry.textContent)).toEqual([
      UI_text().config_hub.manual,
    ]);
    expect(entries.filter((entry) => entry.tagName !== "A").every((entry) => entry.tagName === "BUTTON")).toBe(true);
  });

  test("The Configuration hub leads to the Diagnostics log", async () => {
    const { mount_point } = render_config_hub();

    button_labelled(mount_point, UI_text().config_hub.diagnostics_log).click();

    const log_overlay = required_element(document.body, ".log-export-overlay");
    await until(
      () => required_element<HTMLTextAreaElement>(log_overlay, "textarea").value !== "",
      "the Diagnostics log has been read",
    );
    expect({
      heading: required_element(log_overlay, "h1").textContent,
      is_open: is_log_export_overlay_open(),
    }).toEqual({ heading: UI_text().log_export.page_heading, is_open: true });
  });

  test("The technical configuration is per install and holds the API key field and its connection test", async () => {
    store_API_key();
    write_language("english");

    const { mount_point } = await render_technical_config();

    expect({
      holds_the_API_key_field: mount_point.querySelector("#anthropic_api_key_input") !== null,
      holds_the_connection_test: Array.from(mount_point.querySelectorAll("button")).some(
        (button) => button.textContent === UI_text().technical_config.test,
      ),
      key_is_left_out_of_a_backup: !(anthropic_api_key_storage_key in read_backed_up_local_storage()),
    }).toEqual({ holds_the_API_key_field: true, holds_the_connection_test: true, key_is_left_out_of_a_backup: true });
  });

  test("After a confirmed-invalid API key was removed, the technical configuration shows the removal notice under the empty field", async () => {
    set_API_key_removal_flag();

    const { mount_point } = await render_technical_config();

    const field = required_element<HTMLTextAreaElement>(mount_point, "#anthropic_api_key_input");
    const notice = button_labelled(mount_point, UI_text().technical_config.test).nextElementSibling;
    expect({ field: field.value, notice: notice?.textContent }).toEqual({
      field: "",
      notice: UI_text().technical_config.API_key_removal_notice,
    });
  });

  test("After a successful test, a technical configuration page opened without a stored API key runs the preload and enters at the initial route", async () => {
    vi.mocked(verify_api_key_connection).mockResolvedValue({ status: "connection_ok" });
    const { mount_point, navigate } = await render_technical_config();

    enter_API_key_and_test(mount_point);

    await until(() => navigate.mock.calls.length === 2, "the preload has handed over to the initial route");
    expect(navigate.mock.calls).toEqual([[{ name: "preload" }], [{ name: "onboarding", step: "language" }]]);
  });

  test("After a successful test, a technical configuration page opened with a stored API key returns to the Configuration hub", async () => {
    vi.mocked(verify_api_key_connection).mockResolvedValue({ status: "connection_ok" });
    store_API_key();
    const { mount_point, navigate } = await render_technical_config();

    button_labelled(mount_point, UI_text().technical_config.test).click();

    await until(() => navigate.mock.calls.length > 0, "the page has navigated");
    await let_pending_work_finish();
    expect(navigate.mock.calls).toEqual([[{ name: "config_hub" }]]);
  });

  test("While no personal data is stored (`Terminology.md`, Personal data), the technical configuration also offers Restore a backup, so a fresh install can be restored before any API key is entered", async () => {
    const { mount_point } = await render_technical_config();

    expect({
      heading: Array.from(mount_point.querySelectorAll("h2"), (heading) => heading.textContent).includes(
        UI_text().technical_config.restore_backup_heading,
      ),
      restore_button: Array.from(mount_point.querySelectorAll("button")).some(
        (button) => button.textContent === UI_text().backup_restore.restore_from_file,
      ),
    }).toEqual({ heading: true, restore_button: true });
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
    let answer: (personal_data_is_stored: boolean) => void = () => {};
    vi.mocked(is_any_personal_data_stored).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        answer = resolve;
      }),
    );
    const mount_point = create_mount_point();

    render_technical_config_page(mount_point, vi.fn<Navigate>());
    await let_pending_work_finish();
    const page_before_the_answer = mount_point.querySelector("h1") !== null;
    answer(false);
    await until(() => mount_point.querySelector("h1") !== null, "the technical configuration has appeared");

    expect({ before_the_answer: page_before_the_answer, after_the_answer: mount_point.querySelector("h1") !== null }).toEqual({
      before_the_answer: false,
      after_the_answer: true,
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

  test("`Ctrl+Shift+L` opens a hidden Model section on the technical configuration", async () => {
    const { mount_point } = await render_technical_config();
    const model_section = required_element<HTMLElement>(mount_point, `#${model_selection_section_id}`);
    const hidden_before = model_section.hidden;

    press_key(document, { code: "KeyL", ctrlKey: true, shiftKey: true });

    expect({ hidden_before, hidden_after: model_section.hidden, revealed: read_model_selection_revealed() }).toEqual({
      hidden_before: true,
      hidden_after: false,
      revealed: true,
    });
  });

  test("The preload is a transient first-startup screen", async () => {
    const { mount_point, navigate } = start_router();

    const entering = preload_then_enter(navigate, { name: "config_hub" });
    const preload_shown_while_warming = page_of_route_is_shown({ name: "preload" }, mount_point);
    await entering;

    expect({
      preload_shown_while_warming,
      preload_shown_afterwards: page_of_route_is_shown({ name: "preload" }, mount_point),
      entered_route_shown: page_of_route_is_shown({ name: "config_hub" }, mount_point),
    }).toEqual({ preload_shown_while_warming: true, preload_shown_afterwards: false, entered_route_shown: true });
  });

  test("The preload warms the bundled fonts before the initial route is entered", async () => {
    const fonts_requested: string[] = [];
    const load = vi.fn(async (font_query: string) => {
      fonts_requested.push(font_query);
      return [];
    });
    // jsdom has no font loading API; the preload asks for one only where it exists.
    Object.defineProperty(document, "fonts", { value: { load }, configurable: true });
    let fonts_requested_at_entry: string[] = [];
    const navigate = vi.fn<Navigate>((route) => {
      if (route.name === "home") fonts_requested_at_entry = [...fonts_requested];
    });
    try {
      await preload_then_enter(navigate, { name: "home" });
    } finally {
      Reflect.deleteProperty(document, "fonts");
    }

    expect(
      bundled_font_families.map((family) => fonts_requested_at_entry.some((font_query) => font_query.includes(`"${family}"`))),
    ).toEqual(bundled_font_families.map(() => true));
  });

  test("The preload decodes the visual representations' mugshots before the initial route is entered", async () => {
    const decoded_sources: string[] = [];
    // jsdom decodes no images; the preload asks an image to decode only where it can.
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      value: async function decode(this: HTMLImageElement): Promise<void> {
        decoded_sources.push(this.src);
      },
      configurable: true,
    });
    let sources_decoded_at_entry: string[] = [];
    const navigate = vi.fn<Navigate>((route) => {
      if (route.name === "home") sources_decoded_at_entry = [...decoded_sources];
    });
    try {
      await preload_then_enter(navigate, { name: "home" });
    } finally {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    }

    expect(
      visual_representations.map((representation) =>
        sources_decoded_at_entry.some((source) => source.endsWith(`/${representation.id}/Mugshot.avif`)),
      ),
    ).toEqual(visual_representations.map(() => true));
  });
});

describe("Fixed actions and inline controls", () => {
  test("Every button is one of two kinds: a fixed action or an inline control", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });
    const { mount_point, navigate } = start_router();
    const buttons_of_neither_kind: Record<string, number> = {};

    for (const route of every_route) {
      navigate(route);
      await until(() => page_of_route_is_shown(route, mount_point), `the page of ${route_label(route)} has rendered`);
      buttons_of_neither_kind[route_label(route)] = Array.from(document.body.querySelectorAll("button")).filter(
        (button) => button.closest(".fixed-actions") === null && !mount_point.contains(button),
      ).length;
    }

    expect(buttons_of_neither_kind).toEqual(
      Object.fromEntries(every_route.map((route) => [route_label(route), 0])),
    );
  });

  test("A fixed action appears at its one fixed viewport position on every page it applies to, never in the page flow", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });
    await store_wrapped_meeting();
    const { mount_point, navigate } = start_router();
    const positions_by_label = new Map<string, Set<Fixed_action_position>>();
    const labels_in_the_page_flow = new Set<string>();

    for (const route of every_route) {
      navigate(route);
      await until(() => page_of_route_is_shown(route, mount_point), `the page of ${route_label(route)} has rendered`);
      for (const position of fixed_action_positions) {
        for (const label of slot_labels(position)) {
          positions_by_label.set(label, (positions_by_label.get(label) ?? new Set()).add(position));
        }
      }
      for (const button of mount_point.querySelectorAll("button")) {
        if (button.closest(".thinking-visual-overlay") === null) labels_in_the_page_flow.add(button.textContent?.trim() ?? "");
      }
    }

    const text = UI_text();
    expect({
      positions_by_label: Object.fromEntries(
        Array.from(positions_by_label, ([label, positions]) => [label, Array.from(positions)]),
      ),
      fixed_actions_in_the_page_flow: Array.from(positions_by_label.keys()).filter((label) =>
        labels_in_the_page_flow.has(label),
      ),
    }).toEqual({
      positions_by_label: {
        [text.common.home]: ["top_left"],
        [text.home.configuration]: ["top_right"],
        [text.conversation.sort_conversation]: ["top_right"],
        [wide_narrow_toggle_label()]: ["bottom_left"],
        [text.conversation.reveal_button]: ["bottom_centre"],
        [text.common.continue]: ["bottom_right"],
        [text.onboarding.welcome.take_a_seat]: ["bottom_right"],
      },
      fixed_actions_in_the_page_flow: [],
    });
  });

  test("The option buttons, the shelf, the visual shelf, the flip controls, Send and Test are inline controls, which sit in the page flow", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });
    const { mount_point, navigate } = start_router();
    const text = UI_text();
    const sits_in_the_page_flow = (element: Element | null): boolean =>
      element !== null && mount_point.contains(element) && element.closest(".fixed-actions") === null;
    const in_the_page_flow: Record<string, boolean> = {};

    navigate({ name: "onboarding", step: "language" });
    in_the_page_flow.language_options = sits_in_the_page_flow(button_labelled(mount_point, locale_options[0].endonym));

    navigate({ name: "home" });
    await until(() => mount_point.querySelector(".home-shelf__entry") !== null, "the shelf has rendered");
    in_the_page_flow.shelf = sits_in_the_page_flow(mount_point.querySelector(".home-shelf__entry"));

    navigate({ name: "conversation_start" });
    in_the_page_flow.intent_options = sits_in_the_page_flow(
      button_labelled(mount_point, text.conversation_start.intent_questions.learn_about),
    );
    in_the_page_flow.send = sits_in_the_page_flow(button_labelled(mount_point, text.prompt_box.send));

    navigate({ name: "conversation" });
    await until(() => page_of_route_is_shown({ name: "conversation" }, mount_point), "the Conversation has rendered");
    in_the_page_flow.visual_shelf = sits_in_the_page_flow(mount_point.querySelector(".thinking-visual-shelf"));
    in_the_page_flow.flip_controls = sits_in_the_page_flow(mount_point.querySelector(".conversation-flip-controls"));

    navigate({ name: "technical_config" });
    await until(() => page_of_route_is_shown({ name: "technical_config" }, mount_point), "the technical configuration has rendered");
    in_the_page_flow.test = sits_in_the_page_flow(button_labelled(mount_point, text.technical_config.test));

    expect(in_the_page_flow).toEqual({
      language_options: true,
      shelf: true,
      intent_options: true,
      send: true,
      visual_shelf: true,
      flip_controls: true,
      test: true,
    });
  });

  test("A running thinking visual locks the document's scrolling", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }],
    });
    const elements = conversation_elements(mount_point);
    hold_next_model_turn();
    await send_prompt(elements, "A question that takes a while.");
    const overflow_before = document.documentElement.style.overflow;

    required_element<HTMLButtonElement>(elements.thinking_visual_shelf, ".thinking-visual-shelf__button").click();
    const overflow_while_running = document.documentElement.style.overflow;
    press_key(document, { key: "Escape" });

    expect({
      before: overflow_before,
      while_running: overflow_while_running,
      after_leaving: document.documentElement.style.overflow,
    }).toEqual({ before: "", while_running: "hidden", after_leaving: "" });
  });

  test("The router mounts the fixed actions before each page renders", () => {
    const { mount_point, navigate } = start_router();
    // The finished page cannot show which change came first; the mutation records keep their order.
    const observer = new MutationObserver(() => {});
    observer.observe(document.body, { childList: true, subtree: true });

    navigate({ name: "config_hub" });

    const additions = observer.takeRecords().filter((record) => record.addedNodes.length > 0);
    observer.disconnect();
    const fixed_action_mounted = additions.findIndex((record) => record.target === fixed_action_slot("top_left"));
    const page_rendered = additions.findIndex((record) => record.target === mount_point);
    expect(fixed_action_mounted >= 0 && page_rendered >= 0 && fixed_action_mounted < page_rendered).toBe(true);
  });

  test("A page's own actions never outlive the page", async () => {
    const { navigate } = await open_conversation_through_router({
      turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }],
    });
    const text = UI_text();
    const actions_while_on_the_page = {
      top_right: slot_labels("top_right"),
      bottom_centre: slot_labels("bottom_centre"),
    };

    navigate({ name: "home" });

    expect({
      while_on_the_page: actions_while_on_the_page,
      after_leaving: {
        top_right: slot_labels("top_right"),
        bottom_centre: slot_labels("bottom_centre"),
        bottom_centre_elements: fixed_action_slot("bottom_centre").children.length,
      },
    }).toEqual({
      while_on_the_page: {
        top_right: [text.conversation.sort_conversation],
        bottom_centre: [text.conversation.reveal_button],
      },
      after_leaving: { top_right: [text.home.configuration], bottom_centre: [], bottom_centre_elements: 0 },
    });
  });

  test("The Home fixed action sits at the top-left on every page except Home, onboarding, preload and the technical configuration", async () => {
    await prepare_state_for_every_route({ onboarding_completed: false });

    const home_actions = await labels_by_route_in_a_slot(every_route, "top_left");

    const routes_with_the_home_action = routes_other_than(["home", "onboarding", "preload", "technical_config"]);
    expect(home_actions).toEqual(
      Object.fromEntries(
        every_route.map((route) => [
          route_label(route),
          routes_with_the_home_action.includes(route) ? [UI_text().common.home] : [],
        ]),
      ),
    );
  });

  test("On the technical configuration, the Home fixed action sits at the top-left only while the onboarding completion flag is set", async () => {
    store_API_key();
    const home_actions: Record<string, string[]> = {};

    home_actions.flag_not_set = (await labels_by_route_in_a_slot([{ name: "technical_config" }], "top_left")).technical_config;
    reset_document();
    set_onboarding_completion_flag();
    home_actions.flag_set = (await labels_by_route_in_a_slot([{ name: "technical_config" }], "top_left")).technical_config;

    expect(home_actions).toEqual({ flag_not_set: [], flag_set: [UI_text().common.home] });
  });

  test("A person inside onboarding reaches Home only through the meeting's forward step", async () => {
    store_API_key();
    await store_wrapped_meeting();
    const places_inside_onboarding: Route[] = [
      ...onboarding_steps_in_order.map((step): Route => ({ name: "onboarding", step })),
      { name: "technical_config" },
    ];

    const home_actions = await labels_by_route_in_a_slot(places_inside_onboarding, "top_left");

    reset_document();
    const { mount_point, navigate } = start_router();
    navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => slot_buttons("bottom_right").some(is_shown), "the closed meeting offers its forward step");
    button_labelled(fixed_action_slot("bottom_right"), UI_text().common.continue).click();
    expect({
      home_actions,
      home_is_reached_through_the_forward_step: await page_appears({ name: "home" }, mount_point),
    }).toEqual({
      home_actions: Object.fromEntries(places_inside_onboarding.map((route) => [route_label(route), []])),
      home_is_reached_through_the_forward_step: true,
    });
  });

  test("From Conversation start and the Conversation, the Home fixed action also clears the active conversation's id", async () => {
    become_onboarded_install();
    const conversation_id = await store_conversation({
      turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }],
    });
    const { mount_point, navigate } = start_router();
    const active_ids_after_home: Array<string | null> = [];

    for (const route of [{ name: "conversation_start" }, { name: "conversation" }] satisfies Route[]) {
      set_active_conversation_id(conversation_id);
      navigate(route);
      await until(() => page_of_route_is_shown(route, mount_point), `the page of ${route_label(route)} has rendered`);
      button_labelled(fixed_action_slot("top_left"), UI_text().common.home).click();
      active_ids_after_home.push(read_active_conversation_id());
    }

    expect(active_ids_after_home).toEqual([null, null]);
  });

  test("When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation", async () => {
    const { conversation_id } = await open_conversation_through_router();
    save_unsent_prompt(conversation_id, "A draft that is not sent.");

    button_labelled(fixed_action_slot("top_left"), UI_text().common.home).click();

    expect({ active_id: read_active_conversation_id(), unsent_prompt: read_unsent_prompt(conversation_id) }).toEqual({
      active_id: null,
      unsent_prompt: "A draft that is not sent.",
    });
  });

  test("The Configuration fixed action sits at the top-right on Home and on the configuration sub-pages, never on the Configuration hub itself", async () => {
    await prepare_state_for_every_route({ onboarding_completed: false });
    const routes_to_look_at: Route[] = [
      { name: "home" },
      { name: "config_hub" },
      { name: "appearance" },
      { name: "reread_intro" },
      { name: "backup_restore" },
    ];

    const configuration_actions = await labels_by_route_in_a_slot(routes_to_look_at, "top_right");

    expect(configuration_actions).toEqual({
      home: [UI_text().home.configuration],
      config_hub: [],
      appearance: [UI_text().home.configuration],
      reread_intro: [UI_text().home.configuration],
      backup_restore: [UI_text().home.configuration],
    });
  });

  test("On the technical configuration, the Configuration fixed action sits at the top-right under the same condition as the Home fixed action: only while the onboarding completion flag is set", async () => {
    store_API_key();
    const configuration_actions: Record<string, string[]> = {};

    configuration_actions.flag_not_set = (
      await labels_by_route_in_a_slot([{ name: "technical_config" }], "top_right")
    ).technical_config;
    reset_document();
    set_onboarding_completion_flag();
    configuration_actions.flag_set = (
      await labels_by_route_in_a_slot([{ name: "technical_config" }], "top_right")
    ).technical_config;

    expect(configuration_actions).toEqual({ flag_not_set: [], flag_set: [UI_text().home.configuration] });
  });

  test("On the Conversation, the top-right corner holds Sort conversation instead of Configuration", async () => {
    await open_conversation_through_router({
      turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }],
    });

    expect(slot_labels("top_right")).toEqual([UI_text().conversation.sort_conversation]);
  });

  test("On the Conversation, Sort conversation is shown while no turn is in flight, no reply waits behind Show me, and at least one complete turn exists", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }],
    });
    const elements = conversation_elements(mount_point);
    const sort_is_shown: Record<string, boolean> = { idle_with_a_complete_turn: is_shown(elements.sort_button) };
    const model_turn = hold_next_model_turn();

    await send_prompt(elements, "A new question.");
    sort_is_shown.turn_in_flight = is_shown(elements.sort_button);
    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    sort_is_shown.reply_waits_behind_show_me = is_shown(elements.sort_button);
    elements.reveal_button.click();
    await until_revealed(elements, "2 / 2");
    sort_is_shown.revealed = is_shown(elements.sort_button);
    const failing_turn = hold_next_model_turn();
    await send_prompt(elements, "Another question.");
    failing_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");
    sort_is_shown.after_a_failure = is_shown(elements.sort_button);

    reset_document();
    const { mount_point: mount_point_without_turn } = await open_conversation_page();
    sort_is_shown.without_a_complete_turn = is_shown(conversation_elements(mount_point_without_turn).sort_button);

    expect(sort_is_shown).toEqual({
      idle_with_a_complete_turn: true,
      turn_in_flight: false,
      reply_waits_behind_show_me: false,
      revealed: true,
      after_a_failure: true,
      without_a_complete_turn: false,
    });
  });

  test("The forward step sits at the bottom-right, placed through `place_forward_step`", () => {
    const placed = place_forward_step("A forward step", () => {});
    const slot_after_placing = Array.from(fixed_action_slot("bottom_right").children);
    reset_document();
    render_onboarding_step(create_mount_point(), vi.fn<Navigate>(), "appearance");

    expect({ slot_after_placing, forward_step_of_a_page: slot_labels("bottom_right") }).toEqual({
      slot_after_placing: [placed],
      forward_step_of_a_page: [UI_text().common.continue],
    });
  });

  test("The forward step is the one action that moves the current page on", () => {
    const mount_point = create_mount_point();
    const navigate = vi.fn<Navigate>();
    render_onboarding_step(mount_point, navigate, "appearance");
    const forward_step = button_labelled(fixed_action_slot("bottom_right"), UI_text().common.continue);
    const other_buttons = [
      ...Array.from(mount_point.querySelectorAll("button")),
      ...fixed_action_positions.flatMap((position) => slot_buttons(position)),
    ].filter((button) => button !== forward_step);

    for (const button of other_buttons) button.click();
    const navigations_by_the_others = navigate.mock.calls.length;
    forward_step.click();

    expect({ navigations_by_the_others, navigations_after_the_forward_step: navigate.mock.calls }).toEqual({
      navigations_by_the_others: 0,
      navigations_after_the_forward_step: [[{ name: "onboarding", step: "visual_representation" }]],
    });
  });

  test("The forward step is labelled per page (Continue, Take a seat)", async () => {
    store_API_key();
    await store_wrapped_meeting();
    const { mount_point, navigate } = start_router();
    const labels_of_the_forward_step: string[][] = [];

    for (const step of ["appearance", "welcome", "meet_otis"] satisfies Onboarding_step[]) {
      navigate({ name: "onboarding", step });
      await until(() => displayed_onboarding_step(mount_point) === step, `the ${step} step has rendered`);
      await until(() => slot_buttons("bottom_right").some(is_shown), `the ${step} step offers its forward step`);
      labels_of_the_forward_step.push(slot_labels("bottom_right"));
    }

    expect(labels_of_the_forward_step).toEqual([
      [UI_text().common.continue],
      [UI_text().onboarding.welcome.take_a_seat],
      [UI_text().common.continue],
    ]);
  });

  test("On the Conversation, while a turn is thinking or ready, the state line sits at the bottom-centre", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }],
    });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    const state_line_shown: Record<string, boolean> = { idle: is_shown(elements.state_line) };

    await send_prompt(elements, "A new question.");
    state_line_shown.thinking = is_shown(elements.state_line);
    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    state_line_shown.ready = is_shown(elements.state_line);

    expect({
      in_the_bottom_centre_slot: fixed_action_slot("bottom_centre").contains(elements.state_line),
      state_line_shown,
    }).toEqual({
      in_the_bottom_centre_slot: true,
      state_line_shown: { idle: false, thinking: true, ready: true },
    });
  });

  test("On the Conversation, Show me sits beneath the state line once the reply is ready", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "An earlier question.", reply_text: "An earlier reply." }],
    });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A new question.");
    const show_me_shown_while_thinking = is_shown(elements.reveal_button);

    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");

    expect({
      show_me_shown_while_thinking,
      show_me_shown_when_ready: is_shown(elements.reveal_button),
      slot_order: Array.from(fixed_action_slot("bottom_centre").children),
    }).toEqual({
      show_me_shown_while_thinking: false,
      show_me_shown_when_ready: true,
      slot_order: [elements.state_line, elements.reveal_button],
    });
  });

  test("The Wide / Narrow fixed action, the column-width toggle, sits at the bottom-left on Conversation start and the Conversation", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });

    const toggles = await labels_by_route_in_a_slot(every_route, "bottom_left");

    expect(toggles).toEqual(
      Object.fromEntries(
        every_route.map((route) => [
          route_label(route),
          ["conversation_start", "conversation"].includes(route.name) ? [wide_narrow_toggle_label()] : [],
        ]),
      ),
    );
  });
});

describe("The prompt box", () => {
  test("The prompt box holds the unsent prompt", async () => {
    const { mount_point } = await open_conversation_page({ unsent_prompt: "A draft that was left unsent." });

    expect(conversation_elements(mount_point).textarea.value).toBe("A draft that was left unsent.");
  });

  test("The prompt box holds Send", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);

    expect({ label: elements.send_button.textContent, inside_the_prompt_box: elements.prompt_box.contains(elements.send_button) }).toEqual({
      label: UI_text().prompt_box.send,
      inside_the_prompt_box: true,
    });
  });

  test("The prompt box starts the turn", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();

    await send_prompt(elements, "A question for Otis.");
    await until(() => model_turn.was_asked(), "the turn has asked the model");

    expect({
      requests_to_the_model: model_turn.requests.length,
      last_message: user_message_of(model_turn.requests[0]),
    }).toEqual({ requests_to_the_model: 1, last_message: { role: "user", content: "A question for Otis." } });
  });

  test("The prompt box has its own size toggle", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const maximized_before = elements.prompt_box.classList.contains("prompt-box-maximized");

    elements.size_toggle.click();

    expect({
      inside_the_prompt_box: elements.prompt_box.contains(elements.size_toggle),
      maximized_before,
      maximized_after: elements.prompt_box.classList.contains("prompt-box-maximized"),
    }).toEqual({ inside_the_prompt_box: true, maximized_before: false, maximized_after: true });
  });

  test("The prompt box takes PDF files for the next prompt, through Attach PDF", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const file_input_clicks = vi.spyOn(elements.file_input, "click");

    elements.attach_button.click();

    expect({
      label: elements.attach_button.textContent,
      accepts: elements.file_input.accept,
      takes_several_files: elements.file_input.multiple,
      opens_the_file_picker: file_input_clicks.mock.calls.length,
    }).toEqual({
      label: UI_text().prompt_box.attach_pdf,
      accepts: ".pdf,application/pdf",
      takes_several_files: true,
      opens_the_file_picker: 1,
    });
  });

  test("The chosen files are listed above the actions row", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);

    pick_file(elements.file_input, [PDF_file("first.pdf", "%PDF first"), PDF_file("second.pdf", "%PDF second")]);

    const documents_list = required_element(elements.prompt_box, ".prompt-box-documents");
    const actions_row = required_element(elements.prompt_box, ".prompt-box-actions");
    expect({
      names: listed_document_names(elements),
      list_comes_before_the_actions_row: Boolean(
        documents_list.compareDocumentPosition(actions_row) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    }).toEqual({ names: ["first.pdf", "second.pdf"], list_comes_before_the_actions_row: true });
  });

  test("Each listed file is removable", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    pick_file(elements.file_input, [PDF_file("first.pdf", "%PDF first"), PDF_file("second.pdf", "%PDF second")]);

    required_element<HTMLButtonElement>(elements.prompt_box, ".prompt-box-document-remove").click();

    expect(listed_document_names(elements)).toEqual(["second.pdf"]);
  });

  test("The chosen files are kept in memory only", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    pick_file(elements.file_input, [PDF_file("kept-in-memory.pdf", "%PDF memory")]);
    type_into(elements.textarea, "A prompt with a file.");
    vi.advanceTimersByTime(autosave_idle_milliseconds);

    const stored_text = JSON.stringify({
      local_storage: read_backed_up_local_storage(),
      object_stores: await read_all_object_stores(),
    });
    const reopened = await open_stored_conversation_page(conversation_id);

    expect({
      name_is_stored_anywhere: stored_text.includes("kept-in-memory.pdf"),
      prompt_text_is_stored: read_unsent_prompt(conversation_id),
      listed_after_reopening: listed_document_names(conversation_elements(reopened.mount_point)),
    }).toEqual({
      name_is_stored_anywhere: false,
      prompt_text_is_stored: "A prompt with a file.",
      listed_after_reopening: [],
    });
  });

  test("The chosen files are cleared when the turn starts", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    hold_next_model_turn();
    pick_file(elements.file_input, [PDF_file("cleared.pdf", "%PDF cleared")]);

    await send_prompt(elements, "A prompt with a file.");

    expect(listed_document_names(elements)).toEqual([]);
  });

  test("At Send, each chosen file is read as base64 and handed to the turn as a `Prompt_document`", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    pick_file(elements.file_input, [PDF_file("report.pdf", "%PDF-1.4 the report")]);

    await send_prompt(elements, "A prompt with a file.");
    await until(() => model_turn.was_asked(), "the turn has asked the model");

    expect(documents_of(user_message_of(model_turn.requests[0]))).toEqual([
      { title: "report.pdf", data: btoa("%PDF-1.4 the report") },
    ]);
  });

  test("When a chosen file cannot be read at Send, the text and the list stay as they were", async () => {
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) {
      setImmediate(() => this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>));
    });
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    pick_file(elements.file_input, [PDF_file("unreadable.pdf", "%PDF unreadable")]);
    type_into(elements.textarea, "A prompt with a file.");

    elements.send_button.click();
    await until(() => elements.status_line.textContent !== "", "the page has answered the failed read");

    expect({
      text: elements.textarea.value,
      listed: listed_document_names(elements),
      turns_started: vi.mocked(run_otis_tool_turn).mock.calls.length,
    }).toEqual({ text: "A prompt with a file.", listed: ["unreadable.pdf"], turns_started: 0 });
  });

  test("When a chosen file cannot be read at Send, a line saying so is shown", async () => {
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) {
      setImmediate(() => this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>));
    });
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    pick_file(elements.file_input, [PDF_file("unreadable.pdf", "%PDF unreadable")]);
    type_into(elements.textarea, "A prompt with a file.");

    elements.send_button.click();
    await until(() => elements.status_line.textContent !== "", "the page has answered the failed read");

    expect(elements.status_line.textContent).toBe(UI_text().prompt_box.document_read_failed);
  });

  test("Send is disabled while the textarea holds only whitespace (`send_button_disabled`)", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const send_disabled: Record<string, boolean> = { empty: elements.send_button.disabled };

    type_into(elements.textarea, " \n\t ");
    send_disabled.whitespace_only = elements.send_button.disabled;
    type_into(elements.textarea, "A word.");
    send_disabled.with_a_word = elements.send_button.disabled;

    expect(send_disabled).toEqual({ empty: true, whitespace_only: true, with_a_word: false });
  });

  test("Send is disabled while a send runs (`send_button_disabled`)", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    hold_next_model_turn();
    type_into(elements.textarea, "A word.");
    const disabled_before_send = elements.send_button.disabled;

    elements.send_button.click();

    expect({ before: disabled_before_send, while_the_send_runs: elements.send_button.disabled }).toEqual({
      before: false,
      while_the_send_runs: true,
    });
  });

  test("meet-Otis's Send is disabled by the same rule, `send_button_disabled`", async () => {
    store_API_key();
    const { mount_point, navigate } = start_router();
    navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => displayed_onboarding_step(mount_point) === "meet_otis", "the Meet Otis step has rendered");
    const textarea = required_element<HTMLTextAreaElement>(mount_point, "textarea");
    const send_button = button_labelled(mount_point, UI_text().prompt_box.send);
    const send_disabled: Record<string, boolean> = { empty: send_button.disabled };

    type_into(textarea, " \n\t ");
    send_disabled.whitespace_only = send_button.disabled;
    type_into(textarea, "A word.");
    send_disabled.with_a_word = send_button.disabled;

    expect(send_disabled).toEqual({ empty: true, whitespace_only: true, with_a_word: false });
  });

  test("The submit shortcut skips a disabled Send", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const presses_of_send: number[] = [];
    elements.send_button.addEventListener("click", () => presses_of_send.push(1));
    hold_next_model_turn();

    type_into(elements.textarea, "   ");
    press_key(elements.textarea, { key: "Enter", ctrlKey: true });
    const presses_while_disabled = presses_of_send.length;
    type_into(elements.textarea, "A word.");
    press_key(elements.textarea, { key: "Enter", ctrlKey: true });

    expect({ while_disabled: presses_while_disabled, while_enabled: presses_of_send.length }).toEqual({
      while_disabled: 0,
      while_enabled: 1,
    });
  });

  test("Ctrl+Enter outside a text field presses the page's send button, the prompt box's or meet-Otis's, while it is visible and enabled and no dialog is open", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [an_earlier_turn, { user_prompt: "A later question.", reply_text: "A later reply." }],
      unsent_prompt: "A draft that is ready to go.",
    });
    const elements = conversation_elements(mount_point);
    hold_next_model_turn();
    let presses = 0;
    elements.send_button.addEventListener("click", () => {
      presses += 1;
    });
    const presses_after: Record<string, number> = {};

    const dialog = document.createElement("dialog");
    document.body.append(dialog);
    dialog.showModal();
    press_key(document.body, { key: "Enter", ctrlKey: true });
    presses_after.dialog_open = presses;
    dialog.remove();

    elements.flip_back_button.click();
    press_key(document.body, { key: "Enter", ctrlKey: true });
    presses_after.prompt_box_hidden = presses;
    elements.flip_forward_button.click();

    type_into(elements.textarea, "");
    press_key(document.body, { key: "Enter", ctrlKey: true });
    presses_after.send_disabled = presses;

    type_into(elements.textarea, "A draft that is ready to go.");
    press_key(document.body, { key: "Enter", ctrlKey: true });
    presses_after.visible_and_enabled = presses;

    reset_document();
    const meeting = start_router();
    const meeting_turn = hold_next_model_turn();
    meeting.navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => displayed_onboarding_step(meeting.mount_point) === "meet_otis", "the Meet Otis step has rendered");
    type_into(required_element<HTMLTextAreaElement>(meeting.mount_point, "textarea"), "A first message.");
    press_key(document.body, { key: "Enter", ctrlKey: true });
    await until(() => meeting_turn.was_asked(), "the meeting has asked the model");

    expect({ prompt_box: presses_after, meeting_turns_asked: meeting_turn.requests.length }).toEqual({
      prompt_box: { dialog_open: 0, prompt_box_hidden: 0, send_disabled: 0, visible_and_enabled: 1 },
      meeting_turns_asked: 1,
    });
  });

  test("The prompt box's send button and meet-Otis's send button are both marked `data-send-shortcut`", async () => {
    store_API_key();
    const { mount_point } = await open_conversation_page();
    const prompt_box_marked = conversation_elements(mount_point).send_button.dataset.sendShortcut !== undefined;
    reset_document();
    const meeting = start_router();
    meeting.navigate({ name: "onboarding", step: "meet_otis" });
    await until(() => displayed_onboarding_step(meeting.mount_point) === "meet_otis", "the Meet Otis step has rendered");

    expect({
      prompt_box: prompt_box_marked,
      meet_otis: button_labelled(meeting.mount_point, UI_text().prompt_box.send).dataset.sendShortcut !== undefined,
    }).toEqual({ prompt_box: true, meet_otis: true });
  });

  test("A focused text field keeps its own Ctrl+Enter", () => {
    const field = document.createElement("input");
    field.type = "text";
    const own_submit_button = document.createElement("button");
    own_submit_button.dataset.submitShortcut = "";
    const form = document.createElement("div");
    form.append(field, own_submit_button);
    const send_button_of_the_page = document.createElement("button");
    send_button_of_the_page.dataset.sendShortcut = "";
    document.body.append(form, send_button_of_the_page);
    const presses = { own_button: 0, page_send_button: 0 };
    own_submit_button.addEventListener("click", () => {
      presses.own_button += 1;
    });
    send_button_of_the_page.addEventListener("click", () => {
      presses.page_send_button += 1;
    });

    press_key(field, { key: "Enter", ctrlKey: true });

    expect(presses).toEqual({ own_button: 1, page_send_button: 0 });
  });
});

describe("Conversation start", () => {
  test("The intent buttons are shown with none selected", () => {
    const page = open_conversation_start_page();

    expect({
      shown: page.intent_buttons.filter(is_shown).length,
      selected: page.intent_buttons.filter((button) => button.classList.contains("selected")).length,
    }).toEqual({ shown: available_intents.length, selected: 0 });
  });

  test("The prompt box is hidden until an intent button is clicked", () => {
    const page = open_conversation_start_page();

    expect(page.prompt_box.hidden).toBe(true);
  });

  test("Clicking an intent button, with none selected, creates a new conversation in memory with the intent set, and the click itself persists nothing", async () => {
    const page = open_conversation_start_page();
    const storage_before_the_click = await snapshot_of_storage();

    page.intent_buttons[intent_index_of("discuss")].click();
    await let_pending_work_finish();

    expect({
      selected_intents: page.intent_buttons
        .map((button, index) => (button.classList.contains("selected") ? available_intents[index].intent_id : null))
        .filter((intent_id) => intent_id !== null),
      storage: await snapshot_of_storage(),
    }).toEqual({ selected_intents: ["discuss"], storage: storage_before_the_click });
  });

  test("Clicking an intent button then reveals the prompt box", () => {
    const page = open_conversation_start_page();

    page.intent_buttons[0].click();

    expect(page.prompt_box.hidden).toBe(false);
  });

  test("Clicking an intent button then focuses the prompt box", () => {
    const page = open_conversation_start_page();

    page.intent_buttons[0].click();

    expect(document.activeElement).toBe(page.textarea);
  });

  test("Clicking another intent button switches the intent", async () => {
    const page = open_conversation_start_page();

    page.intent_buttons[intent_index_of("learn_about")].click();
    page.intent_buttons[intent_index_of("discuss")].click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();

    expect({
      selected_buttons: page.intent_buttons.filter((button) => button.classList.contains("selected")),
      stored_intent: (await read_all_conversations())[0].intent_id,
    }).toEqual({ selected_buttons: [page.intent_buttons[intent_index_of("discuss")]], stored_intent: "discuss" });
  });

  test("The first non-whitespace input persists the conversation", async () => {
    const page = open_conversation_start_page();
    page.intent_buttons[intent_index_of("interests")].click();

    type_into(page.textarea, "   \n ");
    await let_pending_work_finish();
    const stored_after_whitespace = (await read_all_conversations()).length;
    type_into(page.textarea, "   A first word.");
    await until_one_conversation_is_stored();

    const stored = await read_all_conversations();
    expect({
      after_whitespace: stored_after_whitespace,
      after_the_first_word: stored.map((conversation) => ({
        intent_id: conversation.intent_id,
        turns: conversation.turns.length,
      })),
    }).toEqual({ after_whitespace: 0, after_the_first_word: [{ intent_id: "interests", turns: 0 }] });
  });

  test("The first non-whitespace input sets the active conversation's id", async () => {
    const page = open_conversation_start_page();
    page.intent_buttons[0].click();

    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();

    expect(read_active_conversation_id()).toBe((await read_all_conversations())[0].conversation_id);
  });

  test("After the first non-whitespace input, a half-written new conversation is on the shelf", async () => {
    const page = open_conversation_start_page();
    page.intent_buttons[intent_index_of("soundscape")].click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();
    const home_mount_point = create_mount_point();

    render_home_page(home_mount_point, vi.fn<Navigate>());
    await until(() => home_mount_point.querySelector(".home-shelf__entry") !== null, "the shelf lists the conversation");

    expect(Array.from(home_mount_point.querySelectorAll(".home-shelf__title"), (title) => title.textContent)).toEqual([
      UI_text().conversation_start.intent_questions.soundscape,
    ]);
  });

  test("After the first non-whitespace input, a reload opens the conversation with its unsent prompt", async () => {
    const page = open_conversation_start_page();
    page.intent_buttons[0].click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();

    window.dispatchEvent(new Event("pagehide"));
    reset_document();
    const { mount_point, navigate } = start_router();
    const entry = determine_initial_route();
    navigate(entry);
    await until(() => page_of_route_is_shown(entry, mount_point), "the entry page has rendered");

    expect({ entry, unsent_prompt_in_the_box: conversation_elements(mount_point).textarea.value }).toEqual({
      entry: { name: "conversation" },
      unsent_prompt_in_the_box: "A first word.",
    });
  });

  test("After the first non-whitespace input, a switch of intent updates the stored conversation", async () => {
    const page = open_conversation_start_page();
    page.intent_buttons[intent_index_of("learn_about")].click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();

    page.intent_buttons[intent_index_of("on_your_mind")].click();

    await until(
      async () => (await read_all_conversations())[0].intent_id === "on_your_mind",
      "the stored conversation carries the new intent",
    );
    expect((await read_all_conversations()).map((conversation) => conversation.intent_id)).toEqual(["on_your_mind"]);
  });

  test("On Send, the page starts the turn", async () => {
    const page = open_conversation_start_page();
    const model_turn = hold_next_model_turn();
    page.intent_buttons[0].click();
    type_into(page.textarea, "A question for Otis.");
    await until_one_conversation_is_stored();

    page.send_button.click();
    await until(() => model_turn.was_asked(), "the turn has asked the model");

    const conversation_id = read_active_conversation_id() ?? "";
    expect({
      requests_to_the_model: model_turn.requests.length,
      turn_in_flight: registered_conversation_turn(conversation_id)?.settled === false,
    }).toEqual({ requests_to_the_model: 1, turn_in_flight: true });
  });

  test("On Send, the page hands over to the Conversation page", async () => {
    const page = open_conversation_start_page();
    hold_next_model_turn();
    page.intent_buttons[0].click();
    type_into(page.textarea, "A question for Otis.");
    await until_one_conversation_is_stored();

    page.send_button.click();
    await until(() => page.navigate.mock.calls.length > 0, "the page has handed over");

    expect(page.navigate.mock.calls).toEqual([[{ name: "conversation" }]]);
  });

  test("The Conversation page finds the running turn in the registry and owns the wait", async () => {
    become_onboarded_install();
    const { mount_point, navigate } = start_router();
    hold_next_model_turn();
    navigate({ name: "conversation_start" });
    const page = conversation_start_elements(mount_point);
    page.intent_buttons[0].click();
    type_into(page.textarea, "A question for Otis.");
    await until_one_conversation_is_stored();

    page.send_button.click();
    await until(() => page_of_route_is_shown({ name: "conversation" }, mount_point), "the Conversation page has rendered");
    const elements = conversation_elements(mount_point);
    await until_waiting_state(elements, "thinking");

    expect({
      state_of_the_page: waiting_state_of(elements),
      turn_in_flight: registered_conversation_turn(read_active_conversation_id() ?? "")?.settled === false,
    }).toEqual({ state_of_the_page: "thinking", turn_in_flight: true });
  });

  test("The prompt box is hidden and revealed whole", () => {
    const page = open_conversation_start_page();
    const state_of_the_box = (): Record<string, boolean> => ({
      container_hidden: page.prompt_box.hasAttribute("hidden"),
      textarea_hidden_itself: page.textarea.hasAttribute("hidden"),
      send_hidden_itself: page.send_button.hasAttribute("hidden"),
    });
    const before = state_of_the_box();

    page.intent_buttons[0].click();

    expect({ before, after: state_of_the_box() }).toEqual({
      before: { container_hidden: true, textarea_hidden_itself: false, send_hidden_itself: false },
      after: { container_hidden: false, textarea_hidden_itself: false, send_hidden_itself: false },
    });
  });
});

describe("Turn lifecycle", () => {
  test("When an intent button is clicked and the field is active, the lifecycle starts in `typing`", async () => {
    const page = open_conversation_start_page();

    page.intent_buttons[0].click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();

    expect({
      field_is_active: document.activeElement === page.textarea,
      unsent_prompt_saved: read_unsent_prompt(read_active_conversation_id() ?? ""),
      turn_in_flight: turn_is_in_flight(read_active_conversation_id() ?? ""),
    }).toEqual({ field_is_active: true, unsent_prompt_saved: null, turn_in_flight: false });
  });

  test("In `typing`, after 1s idle, the lifecycle moves to `unsent_prompt_saved`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    type_into(conversation_elements(mount_point).textarea, "Words that wait.");

    vi.advanceTimersByTime(autosave_idle_milliseconds - 1);
    const saved_just_before = read_unsent_prompt(conversation_id);
    vi.advanceTimersByTime(1);

    expect({ just_before_one_second: saved_just_before, after_one_second: read_unsent_prompt(conversation_id) }).toEqual({
      just_before_one_second: null,
      after_one_second: "Words that wait.",
    });
  });

  test("In `typing`, on `pagehide`, the lifecycle moves to `unsent_prompt_saved`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    type_into(conversation_elements(mount_point).textarea, "Words that wait.");
    const saved_before = read_unsent_prompt(conversation_id);

    window.dispatchEvent(new Event("pagehide"));

    expect({ before: saved_before, after: read_unsent_prompt(conversation_id) }).toEqual({
      before: null,
      after: "Words that wait.",
    });
  });

  test("In `unsent_prompt_saved`, further typing moves the lifecycle back to `typing`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const textarea = conversation_elements(mount_point).textarea;
    type_into(textarea, "First words.");
    vi.advanceTimersByTime(autosave_idle_milliseconds);
    const saved_before_typing_on = read_unsent_prompt(conversation_id);

    type_into(textarea, "First words. More words.");
    const saved_right_after = read_unsent_prompt(conversation_id);
    vi.advanceTimersByTime(autosave_idle_milliseconds);

    expect({
      before_typing_on: saved_before_typing_on,
      right_after_typing_on: saved_right_after,
      after_one_second_idle: read_unsent_prompt(conversation_id),
    }).toEqual({
      before_typing_on: "First words.",
      right_after_typing_on: "First words.",
      after_one_second_idle: "First words. More words.",
    });
  });

  test("When Send is pressed in `typing`, the lifecycle moves to `in_flight`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    hold_next_model_turn();
    type_into(elements.textarea, "A question for Otis.");
    const saved_when_send_is_pressed = read_unsent_prompt(conversation_id);

    elements.send_button.click();
    await until_waiting_state(elements, "thinking");

    expect({ saved_when_send_is_pressed, turn_in_flight: turn_is_in_flight(conversation_id) }).toEqual({
      saved_when_send_is_pressed: null,
      turn_in_flight: true,
    });
  });

  test("When Send is pressed in `unsent_prompt_saved`, the lifecycle moves to `in_flight`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    hold_next_model_turn();
    type_into(elements.textarea, "A question for Otis.");
    vi.advanceTimersByTime(autosave_idle_milliseconds);
    const saved_when_send_is_pressed = read_unsent_prompt(conversation_id);

    elements.send_button.click();
    await until_waiting_state(elements, "thinking");

    expect({ saved_when_send_is_pressed, turn_in_flight: turn_is_in_flight(conversation_id) }).toEqual({
      saved_when_send_is_pressed: "A question for Otis.",
      turn_in_flight: true,
    });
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

  test("On a reload in `in_flight`, the lifecycle moves to `unsent_prompt_saved`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    hold_next_model_turn();
    await send_prompt(conversation_elements(mount_point), "A question for Otis.");

    const reloaded = await reload_application();
    try {
      await until(() => reloaded.mount_point.querySelector(".conversation-view") !== null, "the reloaded Conversation page has rendered");
      expect({
        unsent_prompt_saved: read_unsent_prompt(conversation_id),
        text_in_the_box: required_element<HTMLTextAreaElement>(reloaded.mount_point, ".prompt-box textarea").value,
      }).toEqual({ unsent_prompt_saved: "A question for Otis.", text_in_the_box: "A question for Otis." });
    } finally {
      reloaded.leave();
    }
  });

  test("On the reply in `in_flight`, the lifecycle moves to `ready_to_reveal`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");

    model_turn.reply("An answer from Otis.");
    await until_waiting_state(elements, "ready");

    expect({
      page_waits_behind_show_me: waiting_state_of(elements),
      stored_turns: await stored_turn_statuses(conversation_id),
    }).toEqual({ page_waits_behind_show_me: "ready", stored_turns: ["ready_to_reveal"] });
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

  test("On the reply, the commit of the turn that sent the unsent prompt removes it", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");
    const saved_while_in_flight = read_unsent_prompt(conversation_id);

    model_turn.reply("An answer from Otis.");
    await until_waiting_state(elements, "ready");

    expect({ while_in_flight: saved_while_in_flight, after_the_commit: read_unsent_prompt(conversation_id) }).toEqual({
      while_in_flight: "A question for Otis.",
      after_the_commit: null,
    });
  });

  test("When the person clicks \"Show me\" in `ready_to_reveal`, the lifecycle moves to `complete`", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");
    model_turn.reply("An answer from Otis.");
    await until_waiting_state(elements, "ready");
    const statuses_before = await stored_turn_statuses(conversation_id);

    elements.reveal_button.click();
    await until(async () => (await stored_turn_statuses(conversation_id)).includes("complete"), "the turn is complete");

    expect({ before: statuses_before, after: await stored_turn_statuses(conversation_id) }).toEqual({
      before: ["ready_to_reveal"],
      after: ["complete"],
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

  test("A saved unsent prompt is there again after navigation", async () => {
    const { mount_point, navigate } = await open_conversation_through_router();
    type_into(conversation_elements(mount_point).textarea, "Words that wait.");
    vi.advanceTimersByTime(autosave_idle_milliseconds);

    navigate({ name: "home" });
    await until(() => mount_point.querySelector(".home-shelf__entry") !== null, "Home has rendered the shelf");
    required_element<HTMLButtonElement>(mount_point, ".home-shelf__entry").click();
    await until(() => page_of_route_is_shown({ name: "conversation" }, mount_point), "the Conversation page has rendered");

    expect(conversation_elements(mount_point).textarea.value).toBe("Words that wait.");
  });

  test("A saved unsent prompt is there again after a reload", async () => {
    const { mount_point } = await open_conversation_through_router();
    type_into(conversation_elements(mount_point).textarea, "Words that wait.");
    window.dispatchEvent(new Event("pagehide"));

    const reloaded = await reload_application();
    try {
      await until(() => reloaded.mount_point.querySelector(".conversation-view") !== null, "the reloaded Conversation page has rendered");
      expect(required_element<HTMLTextAreaElement>(reloaded.mount_point, ".prompt-box textarea").value).toBe(
        "Words that wait.",
      );
    } finally {
      reloaded.leave();
    }
  });

  test("A saved unsent prompt is there again after a failed turn", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");
    model_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");

    const reopened = await open_stored_conversation_page(conversation_id);

    expect(conversation_elements(reopened.mount_point).textarea.value).toBe("A question for Otis.");
  });

  test("A turn in flight is not stored", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const object_stores_before = (await snapshot_of_storage()).object_stores;
    hold_next_model_turn();

    await send_prompt(elements, "A question for Otis.");
    await let_pending_work_finish();

    expect({
      turn_in_flight: turn_is_in_flight(conversation_id),
      object_stores: (await snapshot_of_storage()).object_stores,
    }).toEqual({ turn_in_flight: true, object_stores: object_stores_before });
  });

  test("A failure shows transiently", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");
    model_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");
    const state_when_shown = waiting_state_of(elements);
    const storage_when_shown = JSON.stringify(await snapshot_of_storage());

    const reopened = await open_stored_conversation_page(conversation_id);

    expect({
      state_when_shown,
      state_on_return: waiting_state_of(conversation_elements(reopened.mount_point)),
      failure_is_stored: storage_when_shown.includes(unreachable_message),
    }).toEqual({ state_when_shown: "failed", state_on_return: "idle", failure_is_stored: false });
  });

  test("A failure leaves the text in the prompt box", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question for Otis.");

    model_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");

    expect({ text: elements.textarea.value, prompt_box_shown: is_shown(elements.prompt_box) }).toEqual({
      text: "A question for Otis.",
      prompt_box_shown: true,
    });
  });

  test("A reload in flight ends the turn, with nothing re-sent on load", async () => {
    const { mount_point, conversation_id } = await open_conversation_page();
    hold_next_model_turn();
    await send_prompt(conversation_elements(mount_point), "A question for Otis.");

    const reloaded = await reload_application();
    try {
      await until(() => reloaded.mount_point.querySelector(".conversation-view") !== null, "the reloaded Conversation page has rendered");
      await let_pending_work_finish();
      expect({
        turns_sent_since_the_reload: reloaded.turns_sent_since_the_reload(),
        stored_turns: await stored_turn_statuses(conversation_id),
        thinking_after_the_reload: is_shown(required_element(document.body, ".fixed-action-state-line")),
      }).toEqual({ turns_sent_since_the_reload: 0, stored_turns: [], thinking_after_the_reload: false });
    } finally {
      reloaded.leave();
    }
  });

  test("A turn left in `ready_to_reveal` resumes straight to the Show-me gate", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "A question.", reply_text: "An answer.", turn_status: "ready_to_reveal" }],
    });
    const elements = conversation_elements(mount_point);

    await until(() => document.activeElement === elements.reveal_button, "Show me has taken focus");

    expect({ state: waiting_state_of(elements), prompt_box_shown: is_shown(elements.prompt_box) }).toEqual({
      state: "ready",
      prompt_box_shown: false,
    });
  });
});

describe("Conversation", () => {
  test("The page shows one turn at a time", async () => {
    const { mount_point } = await open_conversation_page({ turns: three_turns });
    const elements = conversation_elements(mount_point);

    expect({
      prompts_on_the_page: mount_point.querySelectorAll(".turn-prompt").length,
      prompt: elements.prompt_text.textContent,
      reply: reply_text_of_page(elements),
    }).toEqual({ prompts_on_the_page: 1, prompt: "The third question.", reply: "The third reply." });
  });

  test("The page shows Otis's reply, rendered through the markdown pipeline", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "A question.", reply_text: "A **bold** claim, and [a link](https://example.com/page)." }],
    });
    const elements = conversation_elements(mount_point);

    expect({
      bold: elements.reply.querySelector("strong")?.textContent,
      link: elements.reply.querySelector("a")?.getAttribute("href"),
    }).toEqual({ bold: "bold", link: "https://example.com/page" });
  });

  test("The page owns the wait and the reveal (`experience/thinking_time.md`)", async () => {
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();

    await send_prompt(elements, "A new question.");
    const while_waiting = {
      visual_shelf_shown: is_shown(elements.thinking_visual_shelf),
      conversation_view_shown: is_shown(elements.conversation_view),
    };
    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    const when_the_reply_is_ready = {
      show_me_shown: is_shown(elements.reveal_button),
      conversation_view_shown: is_shown(elements.conversation_view),
    };
    elements.reveal_button.click();
    await until_revealed(elements, "2 / 2");

    expect({
      while_waiting,
      when_the_reply_is_ready,
      after_the_reveal: { conversation_view_shown: is_shown(elements.conversation_view), reply: reply_text_of_page(elements) },
    }).toEqual({
      while_waiting: { visual_shelf_shown: true, conversation_view_shown: false },
      when_the_reply_is_ready: { show_me_shown: true, conversation_view_shown: false },
      after_the_reveal: { conversation_view_shown: true, reply: "A new reply." },
    });
  });

  test("From the top, the page holds the heading, the title and category, the flip controls, and the conversation view with the prompt and the reply", async () => {
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const title_and_category = required_element(mount_point, ".conversation-title-and-category");

    const positions_from_the_top = [elements.heading, title_and_category, elements.flip_controls, elements.conversation_view].map(
      (part) => Array.from(mount_point.children).indexOf(part),
    );

    expect({
      parts_in_order: positions_from_the_top.every((position, index) => position > (positions_from_the_top[index - 1] ?? -1)),
      inside_the_conversation_view: Array.from(elements.conversation_view.children),
    }).toEqual({ parts_in_order: true, inside_the_conversation_view: [elements.turn_prompt, elements.reply] });
  });

  test("Beside the heading, the page shows Otis's presence, the chosen visual representation", async () => {
    write_visual_representation("soki");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);

    expect({
      presence_is_next_to_the_heading: elements.presence.nextElementSibling === elements.heading,
      presence_is_shown: is_shown(elements.presence),
      images_of_the_chosen_representation: Array.from(
        elements.presence.querySelectorAll("img"),
        (image) => image.src.includes("/visual_representations/soki/"),
      ),
    }).toEqual({
      presence_is_next_to_the_heading: true,
      presence_is_shown: true,
      images_of_the_chosen_representation: [true, true],
    });
  });

  test("Otis's presence is shown in the scene `turning_to_you` from the start and whenever a reply is shown", async () => {
    write_visual_representation("soki");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const at_the_start = scenes_shown(mount_point);

    await converse_one_turn(elements, "A new question.", "A new reply.", "2 / 2");

    expect({ at_the_start, once_the_reply_is_shown: scenes_shown(mount_point) }).toEqual({
      at_the_start: ["turning_to_you"],
      once_the_reply_is_shown: ["turning_to_you"],
    });
  });

  test("Otis's presence is shown in the scene `looking_into_the_distance` while a turn is thinking or ready", async () => {
    write_visual_representation("soki");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();

    await send_prompt(elements, "A new question.");
    const while_thinking = scenes_shown(mount_point);
    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");

    expect({ while_thinking, while_ready: scenes_shown(mount_point) }).toEqual({
      while_thinking: ["looking_into_the_distance"],
      while_ready: ["looking_into_the_distance"],
    });
  });

  test("Both images are in the slot from the start", async () => {
    write_visual_representation("soki");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const text = UI_text().conversation;

    const alternative_texts = Array.from(
      conversation_elements(mount_point).presence.querySelectorAll("img"),
      (image) => image.alt,
    );

    expect(alternative_texts.sort()).toEqual([text.looking_into_the_distance_alt, text.turning_to_you_alt].sort());
  });

  test("One image is visible at a time", async () => {
    write_visual_representation("soki");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const images_visible: Record<string, number> = { idle: scenes_shown(mount_point).length };
    const first_turn = hold_next_model_turn();

    await send_prompt(elements, "A new question.");
    images_visible.thinking = scenes_shown(mount_point).length;
    first_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    images_visible.ready = scenes_shown(mount_point).length;
    elements.reveal_button.click();
    await until_revealed(elements, "2 / 2");
    images_visible.revealed = scenes_shown(mount_point).length;
    const second_turn = hold_next_model_turn();
    await send_prompt(elements, "Another question.");
    second_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");
    images_visible.failed = scenes_shown(mount_point).length;

    expect(images_visible).toEqual({ idle: 1, thinking: 1, ready: 1, revealed: 1, failed: 1 });
  });

  test("A state change swaps the picture", async () => {
    write_visual_representation("soki");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const pictures_in_order: string[][] = [scenes_shown(mount_point)];
    const model_turn = hold_next_model_turn();

    await send_prompt(elements, "A new question.");
    pictures_in_order.push(scenes_shown(mount_point));
    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    elements.reveal_button.click();
    await until_revealed(elements, "2 / 2");
    pictures_in_order.push(scenes_shown(mount_point));

    expect(pictures_in_order).toEqual([["turning_to_you"], ["looking_into_the_distance"], ["turning_to_you"]]);
  });

  test("A state change moves nothing around the picture", async () => {
    write_visual_representation("soki");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const images_before = Array.from(elements.presence.children);
    const model_turn = hold_next_model_turn();

    await send_prompt(elements, "A new question.");
    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    elements.reveal_button.click();
    await until_revealed(elements, "2 / 2");

    expect({
      same_images_in_the_same_order: Array.from(elements.presence.children).every(
        (image, index) => image === images_before[index],
      ),
      images_in_the_slot: elements.presence.children.length,
      slot_is_still_the_first_child: mount_point.firstElementChild === elements.presence,
    }).toEqual({ same_images_in_the_same_order: true, images_in_the_slot: 2, slot_is_still_the_first_child: true });
  });

  test("The presence is absent when the person chose no representation", async () => {
    write_visual_representation("none");
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);

    expect({ hidden: elements.presence.hidden, images: elements.presence.querySelectorAll("img").length }).toEqual({
      hidden: true,
      images: 0,
    });
  });

  test("Between the heading and the flip controls, the conversation's title and category are shown on two lines, the category above the title", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [an_earlier_turn],
      title: "A title",
      category_name: "A category",
    });
    const elements = conversation_elements(mount_point);
    const title_and_category = required_element(mount_point, ".conversation-title-and-category");
    const order_in_the_page = [elements.heading, title_and_category, elements.flip_controls].map((part) =>
      Array.from(mount_point.children).indexOf(part),
    );

    expect({
      between_heading_and_flip_controls: order_in_the_page[0] < order_in_the_page[1] && order_in_the_page[1] < order_in_the_page[2],
      lines: Array.from(title_and_category.children),
    }).toEqual({ between_heading_and_flip_controls: true, lines: [elements.category_line, elements.title_line] });
  });

  test("The category line shows the category's name", async () => {
    const { mount_point } = await open_conversation_page({ title: "A title", category_name: "Gardening" });

    expect(conversation_elements(mount_point).category_line.textContent).toBe("Gardening");
  });

  test("The category line shows \"Unsorted\" for a conversation without a category, the rule the shelf applies", async () => {
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });

    expect(conversation_elements(mount_point).category_line.textContent).toBe(UI_text().home.unsorted_heading);
  });

  test("The category line shows \"Unsorted\" for a `category_id` that names no stored category, the rule the shelf applies", async () => {
    const { mount_point } = await open_conversation_page({
      title: "A title",
      category_id_without_category: "a-category-that-is-gone",
    });

    expect(conversation_elements(mount_point).category_line.textContent).toBe(UI_text().home.unsorted_heading);
  });

  test("The title line shows the stored title", async () => {
    const { mount_point } = await open_conversation_page({ title: "Seeds and soil", category_name: "Gardening" });

    expect(conversation_elements(mount_point).title_line.textContent).toBe("Seeds and soil");
  });

  test("The title line is hidden while the conversation has no title", async () => {
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });

    expect(conversation_elements(mount_point).title_line.hidden).toBe(true);
  });

  test("Each line's tooltip names the line, \"Category\" or \"Title\"", async () => {
    const { mount_point } = await open_conversation_page({ title: "Seeds and soil", category_name: "Gardening" });
    const elements = conversation_elements(mount_point);

    expect({
      category: elements.category_line.title.split("\n")[0],
      title: elements.title_line.title.split("\n")[0],
    }).toEqual({ category: "Category", title: "Title" });
  });

  test("Each line's tooltip carries the whole text", async () => {
    const long_title = `A title that is far too long for its line, ${"and still going, ".repeat(20)}to the very end`;
    const long_category = `A category name that is far too long for its line, ${"and on and on, ".repeat(20)}to the very end`;
    const { mount_point } = await open_conversation_page({ title: long_title, category_name: long_category });
    const elements = conversation_elements(mount_point);

    expect({
      category: elements.category_line.title.split("\n").slice(1).join("\n"),
      title: elements.title_line.title.split("\n").slice(1).join("\n"),
    }).toEqual({ category: long_category, title: long_title });
  });

  test("The title and category belong to the conversation, not to the turn", async () => {
    const { mount_point } = await open_conversation_page({ title: "Seeds and soil", category_name: "Gardening" });
    const elements = conversation_elements(mount_point);

    expect({
      turns_stored: ((await read_active_conversation())?.turns ?? []).length,
      category: elements.category_line.textContent,
      title: elements.title_line.textContent,
    }).toEqual({ turns_stored: 0, category: "Gardening", title: "Seeds and soil" });
  });

  test("The title and category stay through every waiting state", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [an_earlier_turn],
      title: "Seeds and soil",
      category_name: "Gardening",
    });
    const elements = conversation_elements(mount_point);
    const lines_in_state: Record<string, string[]> = {};
    const lines_now = (): string[] => [
      `${elements.category_line.textContent}|${elements.title_line.textContent}`,
      String(is_shown(elements.category_line) && is_shown(elements.title_line)),
    ];
    lines_in_state.idle = lines_now();
    const first_turn = hold_next_model_turn();

    await send_prompt(elements, "A new question.");
    lines_in_state.thinking = lines_now();
    first_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    lines_in_state.ready = lines_now();
    elements.reveal_button.click();
    await until_revealed(elements, "2 / 2");
    const second_turn = hold_next_model_turn();
    await send_prompt(elements, "Another question.");
    second_turn.fail(unreachable_outcome);
    await until_waiting_state(elements, "failed");
    lines_in_state.failed = lines_now();

    const unchanged = ["Gardening|Seeds and soil", "true"];
    expect(lines_in_state).toEqual({ idle: unchanged, thinking: unchanged, ready: unchanged, failed: unchanged });
  });

  test("Flipping does not change the title and category", async () => {
    const { mount_point } = await open_conversation_page({ turns: three_turns, title: "Seeds and soil", category_name: "Gardening" });
    const elements = conversation_elements(mount_point);
    const lines_on_each_page: string[] = [];

    for (const flip of [elements.flip_back_button, elements.flip_back_button, elements.flip_forward_button]) {
      flip.click();
      lines_on_each_page.push(`${elements.category_line.textContent}|${elements.title_line.textContent}`);
    }

    expect(lines_on_each_page).toEqual(Array(3).fill("Gardening|Seeds and soil"));
  });

  test("The page writes the title and category on opening", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [an_earlier_turn],
      title: "Seeds and soil",
      category_name: "Gardening",
    });
    const elements = conversation_elements(mount_point);

    expect({ category: elements.category_line.textContent, title: elements.title_line.textContent }).toEqual({
      category: "Gardening",
      title: "Seeds and soil",
    });
  });

  test("The page writes the title and category after a reveal", async () => {
    const { mount_point, conversation_id } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A new question.");
    const category = await create_category("Birds");
    await sort_conversation(conversation_id, { title: "Songbirds", summary: "A summary.", category_id: category.category_id });
    model_turn.reply("A new reply.");
    await until_waiting_state(elements, "ready");
    const lines_before_the_reveal = [elements.category_line.textContent, elements.title_line.textContent];

    elements.reveal_button.click();
    await until_revealed(elements, "2 / 2");

    expect({
      before_the_reveal: lines_before_the_reveal,
      after_the_reveal: [elements.category_line.textContent, elements.title_line.textContent],
    }).toEqual({
      before_the_reveal: [UI_text().home.unsorted_heading, ""],
      after_the_reveal: ["Birds", "Songbirds"],
    });
  });

  test("The page writes the title and category after the conversation was taxonomized", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [an_earlier_turn],
      title: "Seeds and soil",
      category_name: "Gardening",
    });
    const elements = conversation_elements(mount_point);
    const other_category = await create_category("Birds");

    elements.sort_button.click();
    await until(() => document.querySelector("dialog.sort-conversation-dialog") !== null, "the taxonomy dialog has opened");
    const dialog = required_element<HTMLDialogElement>(document.body, "dialog.sort-conversation-dialog");
    type_into(required_element<HTMLInputElement>(dialog, "#sort_conversation_dialog_title"), "Songbirds");
    const category_select = required_element<HTMLSelectElement>(dialog, "#sort_conversation_dialog_category");
    category_select.value = other_category.category_id;
    category_select.dispatchEvent(new Event("change", { bubbles: true }));
    required_element<HTMLButtonElement>(dialog, ".sort-conversation-dialog__sort").click();
    await until(() => elements.title_line.textContent === "Songbirds", "the page shows the new title");

    expect({ category: elements.category_line.textContent, title: elements.title_line.textContent }).toEqual({
      category: "Birds",
      title: "Songbirds",
    });
  });

  test("`← N / M →` flips through past complete turns", async () => {
    const { mount_point } = await open_conversation_page({ turns: three_turns });
    const elements = conversation_elements(mount_point);
    const pages_seen: string[] = [`${position_of(elements)} ${elements.prompt_text.textContent}`];

    for (const flip of [elements.flip_back_button, elements.flip_back_button, elements.flip_forward_button]) {
      flip.click();
      pages_seen.push(`${position_of(elements)} ${elements.prompt_text.textContent}`);
    }

    expect(pages_seen).toEqual([
      "3 / 3 The third question.",
      "2 / 3 The second question.",
      "1 / 3 The first question.",
      "2 / 3 The second question.",
    ]);
  });

  test("The flip controls keep their space while they do not apply, so the reply beneath them stays in place", async () => {
    const without_turns = await open_conversation_page();
    const flip_controls_without_turns = conversation_elements(without_turns.mount_point).flip_controls;
    reset_document();
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    hold_next_model_turn();
    await send_prompt(elements, "A new question.");

    const keeps_its_space = (flip_controls: HTMLElement): boolean =>
      flip_controls.classList.contains("is-invisible") && !flip_controls.hidden;
    expect({
      without_turns: keeps_its_space(flip_controls_without_turns),
      while_thinking: keeps_its_space(elements.flip_controls),
    }).toEqual({ without_turns: true, while_thinking: true });
  });

  test("On every page, the prompt the reply answers is shown above the reply", async () => {
    const { mount_point } = await open_conversation_page({ turns: three_turns });
    const elements = conversation_elements(mount_point);
    const pages: Array<{ prompt: string | null; reply: string; prompt_above_reply: boolean }> = [];

    for (const flip of [undefined, elements.flip_back_button, elements.flip_back_button]) {
      flip?.click();
      pages.push({
        prompt: elements.prompt_text.textContent,
        reply: reply_text_of_page(elements),
        prompt_above_reply: Boolean(
          elements.turn_prompt.compareDocumentPosition(elements.reply) & Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      });
    }

    expect(pages).toEqual([
      { prompt: "The third question.", reply: "The third reply.", prompt_above_reply: true },
      { prompt: "The second question.", reply: "The second reply.", prompt_above_reply: true },
      { prompt: "The first question.", reply: "The first reply.", prompt_above_reply: true },
    ]);
  });

  test("The prompt is the turn's own `user_prompt`, verbatim", async () => {
    const prompt = "A **question** with <b>markup</b> in it,\nand a second line.";
    const { mount_point } = await open_conversation_page({ turns: [{ user_prompt: prompt, reply_text: "A reply." }] });

    expect(conversation_elements(mount_point).prompt_text.textContent).toBe(prompt);
  });

  test("The prompt is shown as plain text", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "A **question** with <b>markup</b> in it.", reply_text: "A reply." }],
    });
    const elements = conversation_elements(mount_point);

    expect({ elements_inside_the_prompt: elements.prompt_text.children.length }).toEqual({ elements_inside_the_prompt: 0 });
  });

  test("Above the prompt text, the names of the documents the prompt was sent with are shown, read from the turn's transcript (`document_titles_of_transcript`)", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "A question about two files.", reply_text: "A reply.", document_titles: ["first.pdf", "second.pdf"] }],
    });
    const elements = conversation_elements(mount_point);

    expect({
      names: Array.from(elements.prompt_documents.querySelectorAll("li"), (item) => item.textContent),
      names_above_the_prompt_text: Boolean(
        elements.prompt_documents.compareDocumentPosition(elements.prompt_text) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    }).toEqual({ names: ["first.pdf", "second.pdf"], names_above_the_prompt_text: true });
  });

  test("The box that holds the prompt opens collapsed on every page", async () => {
    const { mount_point } = await open_conversation_page({ turns: three_turns });
    const elements = conversation_elements(mount_point);
    const is_expanded = (): boolean => elements.turn_prompt.classList.contains("turn-prompt-expanded");
    const expanded: Record<string, boolean> = { on_opening: is_expanded() };

    elements.prompt_toggle.click();
    expanded.after_the_toggle = is_expanded();
    elements.flip_back_button.click();
    expanded.on_an_older_page = is_expanded();
    elements.flip_forward_button.click();
    expanded.on_the_latest_page_again = is_expanded();

    expect(expanded).toEqual({
      on_opening: false,
      after_the_toggle: true,
      on_an_older_page: false,
      on_the_latest_page_again: false,
    });
  });

  test("A chevron at the box's top-right corner toggles the box", async () => {
    const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const is_expanded = (): boolean => elements.turn_prompt.classList.contains("turn-prompt-expanded");
    const expanded: boolean[] = [is_expanded()];

    elements.prompt_toggle.click();
    expanded.push(is_expanded());
    elements.prompt_toggle.click();
    expanded.push(is_expanded());

    expect({
      inside_the_box: elements.turn_prompt.contains(elements.prompt_toggle),
      has_a_chevron: elements.prompt_toggle.querySelector("svg") !== null,
      expanded,
    }).toEqual({ inside_the_box: true, has_a_chevron: true, expanded: [false, true, false] });
  });

  test("The chevron is always shown, also for a prompt that fits on one line", async () => {
    const { mount_point } = await open_conversation_page({ turns: [{ user_prompt: "Hi.", reply_text: "Hello." }] });
    const elements = conversation_elements(mount_point);

    expect({ shown: is_shown(elements.prompt_toggle), has_a_chevron: elements.prompt_toggle.querySelector("svg") !== null }).toEqual({
      shown: true,
      has_a_chevron: true,
    });
  });

  test("Only the chevron toggles the box", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [{ user_prompt: "A question.", reply_text: "A reply.", document_titles: ["first.pdf"] }],
    });
    const elements = conversation_elements(mount_point);
    const is_expanded = (): boolean => elements.turn_prompt.classList.contains("turn-prompt-expanded");

    for (const part of [elements.prompt_text, elements.prompt_documents, elements.turn_prompt]) {
      part.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
    const expanded_by_the_others = is_expanded();
    elements.prompt_toggle.click();

    expect({ expanded_by_the_others, expanded_by_the_chevron: is_expanded() }).toEqual({
      expanded_by_the_others: false,
      expanded_by_the_chevron: true,
    });
  });

  test("Selecting text in the prompt leaves the box as it is", async () => {
    const { mount_point } = await open_conversation_page({ turns: [{ user_prompt: "A question worth selecting.", reply_text: "A reply." }] });
    const elements = conversation_elements(mount_point);

    document.getSelection()?.selectAllChildren(elements.prompt_text);
    for (const type of ["mousedown", "mouseup", "click"]) {
      elements.prompt_text.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }

    expect({
      selected_text: document.getSelection()?.toString(),
      expanded: elements.turn_prompt.classList.contains("turn-prompt-expanded"),
    }).toEqual({ selected_text: "A question worth selecting.", expanded: false });
  });

  test("On the Conversation, the Home fixed action is the way out of the conversation", async () => {
    const { mount_point } = await open_conversation_through_router({ turns: [an_earlier_turn] });

    button_labelled(fixed_action_slot("top_left"), UI_text().common.home).click();

    await until(() => page_of_route_is_shown({ name: "home" }, mount_point), "Home has rendered");
    expect(mount_point.querySelector(".conversation-view")).toBeNull();
  });

  test("The page leaves for the technical configuration when no API key is stored once it has rendered a settled turn (`API_key_entry_needed`)", async () => {
    const { mount_point, navigate } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const departures: Array<{ route: Route; state_of_the_page: Waiting_state }> = [];
    navigate.mockImplementation((route) => departures.push({ route, state_of_the_page: waiting_state_of(elements) }));
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A new question.");

    clear_stored_API_key_as_the_seam_does();
    model_turn.fail({ status: "access_rejected", http_status: 401, message: "The key of the test is invalid." });
    await until(() => departures.length > 0, "the page has left");

    expect(departures).toEqual([{ route: { name: "technical_config" }, state_of_the_page: "failed" }]);
  });

  test("Before it leaves for the technical configuration, the page deactivates a running thinking visual", async () => {
    const { mount_point, navigate } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const visual_running_when_leaving: boolean[] = [];
    navigate.mockImplementation(() =>
      visual_running_when_leaving.push(document.documentElement.dataset.thinkingVisualActive !== undefined),
    );
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A new question.");
    required_element<HTMLButtonElement>(elements.thinking_visual_shelf, ".thinking-visual-shelf__button").click();
    const visual_running_before = document.documentElement.dataset.thinkingVisualActive !== undefined;

    // The reply finishes the running visual, and the missing key makes the page leave.
    clear_stored_API_key_as_the_seam_does();
    model_turn.reply("A new reply.");
    await until(() => visual_running_when_leaving.length > 0, "the page has left");

    expect({ before_the_reply: visual_running_before, when_leaving: visual_running_when_leaving }).toEqual({
      before_the_reply: true,
      when_leaving: [false],
    });
  });

  test("When it leaves for the technical configuration, the page keeps the active conversation's id", async () => {
    const { mount_point, navigate, conversation_id } = await open_conversation_page({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A new question.");

    clear_stored_API_key_as_the_seam_does();
    model_turn.fail({ status: "access_rejected", http_status: 401, message: "The key of the test is invalid." });
    await until(() => navigate.mock.calls.length > 0, "the page has left");

    expect({ left_for: navigate.mock.calls, active_conversation_id: read_active_conversation_id() }).toEqual({
      left_for: [[{ name: "technical_config" }]],
      active_conversation_id: conversation_id,
    });
  });

  test("After the page left for the technical configuration, a successful test reopens the conversation with its unsent prompt", async () => {
    vi.mocked(verify_api_key_connection).mockResolvedValue({ status: "connection_ok" });
    const { mount_point } = await open_conversation_through_router({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A question that needs a new key.");
    clear_stored_API_key_as_the_seam_does();
    model_turn.fail({ status: "access_rejected", http_status: 401, message: "The key of the test is invalid." });
    await until(() => page_of_route_is_shown({ name: "technical_config" }, mount_point), "the technical configuration has rendered");

    enter_API_key_and_test(mount_point);
    await until(() => page_of_route_is_shown({ name: "conversation" }, mount_point), "the Conversation has reopened");

    expect(conversation_elements(mount_point).textarea.value).toBe("A question that needs a new key.");
  });

  test("A page the person has left is detached from the document", async () => {
    const { mount_point, navigate } = await open_conversation_through_router({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);

    navigate({ name: "home" });

    expect({
      heading_is_connected: elements.heading.isConnected,
      prompt_box_is_connected: elements.prompt_box.isConnected,
      reply_is_connected: elements.reply.isConnected,
    }).toEqual({ heading_is_connected: false, prompt_box_is_connected: false, reply_is_connected: false });
  });

  test("A reply that arrives after the person left the page changes nothing", async () => {
    const { mount_point, navigate } = await open_conversation_through_router({ turns: [an_earlier_turn] });
    const elements = conversation_elements(mount_point);
    const model_turn = hold_next_model_turn();
    await send_prompt(elements, "A new question.");
    navigate({ name: "home" });
    await until(() => page_of_route_is_shown({ name: "home" }, mount_point), "Home has rendered");
    // The key is gone when the reply arrives, which sends a page the person still looks at to the technical configuration.
    clear_stored_API_key_as_the_seam_does();
    const document_before_the_reply = document.body.innerHTML;
    const focus_before_the_reply = document.activeElement;

    model_turn.reply("A new reply.");
    await until(() => elements.waiting_area.dataset.waitingKind === "ready", "the left page has been told about the reply");
    await let_pending_work_finish();

    expect({
      document_changed: document.body.innerHTML !== document_before_the_reply,
      focus_moved: document.activeElement !== focus_before_the_reply,
      home_is_shown: page_of_route_is_shown({ name: "home" }, mount_point),
    }).toEqual({ document_changed: false, focus_moved: false, home_is_shown: true });
  });

  test("Sort conversation opens the taxonomy dialog", async () => {
    const { mount_point } = await open_conversation_page({
      turns: [an_earlier_turn],
      title: "Seeds and soil",
      category_name: "Gardening",
    });

    conversation_elements(mount_point).sort_button.click();
    await until(() => document.querySelector("dialog.sort-conversation-dialog") !== null, "the taxonomy dialog has opened");

    const dialog = required_element<HTMLDialogElement>(document.body, "dialog.sort-conversation-dialog");
    expect({ open: dialog.open, heading: required_element(dialog, "h2").textContent }).toEqual({
      open: true,
      heading: UI_text().sort_dialog.heading,
    });
  });

  describe("Focus", () => {
    function focused_part(elements: Conversation_elements): string {
      const active = document.activeElement;
      if (active === null || active === document.body) return "nothing";
      if (active === elements.textarea) return "prompt_box";
      if (active === elements.reveal_button) return "show_me";
      if (active === required_element(elements.overlay, ".thinking-visual-overlay-reveal")) return "show_me_of_the_visual";
      return "something_else";
    }

    function first_shelf_button(elements: Conversation_elements): HTMLButtonElement {
      return required_element<HTMLButtonElement>(elements.thinking_visual_shelf, ".thinking-visual-shelf__button");
    }

    // A click on a button focuses it in a browser; the test does the same before it clicks.
    function open_a_thinking_visual_by_click(elements: Conversation_elements): HTMLButtonElement {
      const shelf_button = first_shelf_button(elements);
      shelf_button.focus();
      shelf_button.click();
      return shelf_button;
    }

    test("The page owns focus for its states (`apply_focus_target`)", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const focus_in_state: Record<string, string> = { idle: focused_part(elements) };
      const first_turn = hold_next_model_turn();

      await send_prompt(elements, "A new question.");
      focus_in_state.thinking = focused_part(elements);
      first_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");
      focus_in_state.ready = focused_part(elements);
      elements.reveal_button.click();
      await until_revealed(elements, "2 / 2");
      focus_in_state.idle_again = focused_part(elements);
      const second_turn = hold_next_model_turn();
      await send_prompt(elements, "Another question.");
      second_turn.fail(unreachable_outcome);
      await until_waiting_state(elements, "failed");
      focus_in_state.failed = focused_part(elements);

      expect(focus_in_state).toEqual({
        idle: "prompt_box",
        thinking: "nothing",
        ready: "show_me",
        idle_again: "prompt_box",
        failed: "prompt_box",
      });
    });

    test("In the ready state with no thinking visual running, Show me holds focus on the latest page", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");

      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");

      expect({
        focus: focused_part(elements),
        visual_running: document.documentElement.dataset.thinkingVisualActive !== undefined,
        on_the_latest_page: position_of(elements),
      }).toEqual({ focus: "show_me", visual_running: false, on_the_latest_page: "1 / 1" });
    });

    test("Show me takes focus when it appears", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      const focus_when_it_appeared: string[] = [];
      // The observer runs right after the block that shows Show me, so the focus it sees is the focus that block set.
      const observer = new MutationObserver(() => {
        if (!elements.reveal_button.hidden) focus_when_it_appeared.push(focused_part(elements));
      });
      observer.observe(elements.reveal_button, { attributes: true, attributeFilter: ["hidden"] });

      model_turn.reply("A new reply.");
      await until(() => focus_when_it_appeared.length > 0, "Show me has appeared");
      observer.disconnect();

      expect(focus_when_it_appeared).toEqual(["show_me"]);
    });

    test("Show me takes focus also when the person moved focus elsewhere during the wait", async () => {
      const { mount_point } = await open_conversation_through_router({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      button_labelled(fixed_action_slot("top_left"), UI_text().common.home).focus();

      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");

      expect(focused_part(elements)).toBe("show_me");
    });

    test("In the idle state, the prompt box's textarea holds focus on the latest page, so typing goes into the box", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");

      elements.reveal_button.click();
      await until_revealed(elements, "2 / 2");

      expect({ focus: focused_part(elements), on_the_latest_page: position_of(elements) }).toEqual({
        focus: "prompt_box",
        on_the_latest_page: "2 / 2",
      });
    });

    test("In the failed state, the prompt box's textarea holds focus on the latest page, so typing goes into the box", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");

      model_turn.fail(unreachable_outcome);
      await until_waiting_state(elements, "failed");

      expect({ focus: focused_part(elements), on_the_latest_page: position_of(elements) }).toEqual({
        focus: "prompt_box",
        on_the_latest_page: "1 / 1",
      });
    });

    test("The textarea is focused without scrolling (`focus_input_without_scrolling`), so reading starts at the top", async () => {
      const focus_spy = vi.spyOn(HTMLElement.prototype, "focus");

      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);

      const options_of_focus_calls_on_the_textarea = focus_spy.mock.contexts.flatMap((context, index) =>
        context === elements.textarea ? [focus_spy.mock.calls[index][0]] : [],
      );
      expect({
        textarea_was_focused: options_of_focus_calls_on_the_textarea.length > 0,
        every_call_prevents_scrolling: options_of_focus_calls_on_the_textarea.every((options) => options?.preventScroll === true),
      }).toEqual({ textarea_was_focused: true, every_call_prevents_scrolling: true });
    });

    test("In the thinking state, the page names no element to hold focus on the latest page", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      hold_next_model_turn();
      const focus_before_send = focused_part(elements);

      await send_prompt(elements, "A new question.");

      expect({ before_send: focus_before_send, while_thinking: focused_part(elements) }).toEqual({
        before_send: "prompt_box",
        while_thinking: "nothing",
      });
    });

    test("An older page names no element to hold focus", async () => {
      const { mount_point } = await open_conversation_page({ turns: three_turns });
      const elements = conversation_elements(mount_point);
      const focus_on_the_latest_page = focused_part(elements);

      elements.flip_back_button.click();

      expect({ on_the_latest_page: focus_on_the_latest_page, on_an_older_page: focused_part(elements) }).toEqual({
        on_the_latest_page: "prompt_box",
        on_an_older_page: "nothing",
      });
    });

    test("The focus target applies when a state begins (`render_waiting_area`)", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      const focus_when_the_state_began: string[] = [];
      // The observer runs right after the block that begins the state, so the focus it sees is the focus that block set.
      const observer = new MutationObserver(() => {
        if (!elements.failure_line.hidden) focus_when_the_state_began.push(focused_part(elements));
      });
      observer.observe(elements.failure_line, { attributes: true, attributeFilter: ["hidden"] });

      model_turn.fail(unreachable_outcome);
      await until(() => focus_when_the_state_began.length > 0, "the failed state has begun");
      observer.disconnect();

      expect(focus_when_the_state_began).toEqual(["prompt_box"]);
    });

    test("The focus target applies when the page opens idle", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });

      expect(focused_part(conversation_elements(mount_point))).toBe("prompt_box");
    });

    test("The focus target applies when flipping forward reaches the latest page", async () => {
      const { mount_point } = await open_conversation_page({ turns: three_turns });
      const elements = conversation_elements(mount_point);
      elements.flip_back_button.click();
      elements.flip_back_button.click();
      const focus_on_the_oldest_page = focused_part(elements);

      elements.flip_forward_button.click();
      const focus_on_the_middle_page = focused_part(elements);
      elements.flip_forward_button.click();

      expect({
        on_the_oldest_page: focus_on_the_oldest_page,
        on_the_middle_page: focus_on_the_middle_page,
        on_the_latest_page: focused_part(elements),
      }).toEqual({ on_the_oldest_page: "nothing", on_the_middle_page: "nothing", on_the_latest_page: "prompt_box" });
    });

    test("When a view change hides the element that holds focus (the prompt box at Send, the shelf when the reply is ready, Show me at the reveal, the prompt box on an older page), focus moves to the state's element", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      first_shelf_button(elements).focus();
      const focus_on_the_shelf = focused_part(elements);

      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");
      const focus_when_the_shelf_is_hidden = focused_part(elements);
      elements.reveal_button.click();
      await until_revealed(elements, "2 / 2");

      expect({
        on_the_shelf: focus_on_the_shelf,
        when_the_reply_is_ready: focus_when_the_shelf_is_hidden,
        when_show_me_is_hidden_by_the_reveal: focused_part(elements),
      }).toEqual({
        on_the_shelf: "something_else",
        when_the_reply_is_ready: "show_me",
        when_show_me_is_hidden_by_the_reveal: "prompt_box",
      });
    });

    test("When a view change hides the element that holds focus and the state names none, focus is released with `blur()`", async () => {
      const { mount_point } = await open_conversation_page({ turns: three_turns });
      const elements = conversation_elements(mount_point);
      const blur_spy = vi.spyOn(elements.textarea, "blur");
      const released: Record<string, { blurred: boolean; focus: string }> = {};

      elements.flip_back_button.click();
      released.on_an_older_page = { blurred: blur_spy.mock.calls.length > 0, focus: focused_part(elements) };
      elements.flip_forward_button.click();
      blur_spy.mockClear();
      hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      released.at_send = { blurred: blur_spy.mock.calls.length > 0, focus: focused_part(elements) };

      expect(released).toEqual({
        on_an_older_page: { blurred: true, focus: "nothing" },
        at_send: { blurred: true, focus: "nothing" },
      });
    });

    test("On the page, a blur without a new focus target puts focus back on Show me", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");

      elements.reveal_button.blur();
      const focus_right_after_the_blur = focused_part(elements);
      vi.advanceTimersByTime(0);

      expect({ right_after_the_blur: focus_right_after_the_blur, a_moment_later: focused_part(elements) }).toEqual({
        right_after_the_blur: "nothing",
        a_moment_later: "show_me",
      });
    });

    test("In the thinking-visual overlay, a blur without a new focus target puts focus back on Show me", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      open_a_thinking_visual_by_click(elements);
      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");
      const focus_when_the_reply_is_ready = focused_part(elements);
      const show_me_of_the_visual = required_element<HTMLButtonElement>(elements.overlay, ".thinking-visual-overlay-reveal");

      show_me_of_the_visual.blur();
      const focus_right_after_the_blur = focused_part(elements);
      vi.advanceTimersByTime(0);

      expect({
        when_the_reply_is_ready: focus_when_the_reply_is_ready,
        right_after_the_blur: focus_right_after_the_blur,
        a_moment_later: focused_part(elements),
      }).toEqual({
        when_the_reply_is_ready: "show_me_of_the_visual",
        right_after_the_blur: "nothing",
        a_moment_later: "show_me_of_the_visual",
      });
    });

    test("When the person moves focus to another control, focus stays on that control", async () => {
      const { mount_point } = await open_conversation_through_router({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");
      const home_button = button_labelled(fixed_action_slot("top_left"), UI_text().common.home);
      const focus_on_show_me = focused_part(elements);

      home_button.focus();
      vi.advanceTimersByTime(0);

      expect({ before: focus_on_show_me, a_moment_after_the_move: document.activeElement === home_button }).toEqual({
        before: "show_me",
        a_moment_after_the_move: true,
      });
    });

    test("Leaving a thinking visual hands the element focused before it opened to the page (the overlay's `return_focus`)", () => {
      const visual: Thinking_visual = {
        world_id: "visual_of_the_test",
        hint_icon: "x",
        display_name: "A visual of the test",
        create: () => ({ element: document.createElement("div"), start: () => {}, finish: () => {}, dispose: () => {} }),
      };
      const return_focus = vi.fn<(previously_focused_element: HTMLElement | null) => void>();
      const overlay = create_thinking_visual_overlay({
        reveal_label: "Show me",
        on_reveal: () => {},
        visual_context: {
          request_salient_words: async () => [],
          request_away_hint: async () => "",
          request_soundscape: async () => "",
        },
        return_focus,
      });
      const page_button = document.createElement("button");
      document.body.append(page_button, overlay.element);
      page_button.focus();

      overlay.activate(visual);
      press_key(document, { key: "Escape" });

      expect(return_focus.mock.calls).toEqual([[page_button]]);
    });

    test("When a thinking visual is left, the page returns focus to the element focused before it opened, while that element is shown", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      const shelf_button = open_a_thinking_visual_by_click(elements);
      const visual_running = document.documentElement.dataset.thinkingVisualActive !== undefined;

      press_key(document, { key: "Escape" });

      expect({
        visual_running,
        visual_left: document.documentElement.dataset.thinkingVisualActive === undefined,
        focus_is_back_on_the_shelf_button: document.activeElement === shelf_button,
      }).toEqual({ visual_running: true, visual_left: true, focus_is_back_on_the_shelf_button: true });
    });

    test("When a thinking visual is left, the page applies the state's element if the element focused before it opened is not shown", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      const shelf_button = open_a_thinking_visual_by_click(elements);
      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");
      const shelf_button_is_shown = is_shown(shelf_button);

      press_key(document, { key: "Escape" });

      expect({ shelf_button_is_shown, focus: focused_part(elements) }).toEqual({
        shelf_button_is_shown: false,
        focus: "show_me",
      });
    });

    test("Escape after the reply is ready lands focus on the page's Show me", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      open_a_thinking_visual_by_click(elements);
      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");
      const focus_when_the_reply_is_ready = focused_part(elements);

      press_key(document, { key: "Escape" });

      expect({ when_the_reply_is_ready: focus_when_the_reply_is_ready, after_escape: focused_part(elements) }).toEqual({
        when_the_reply_is_ready: "show_me_of_the_visual",
        after_escape: "show_me",
      });
    });

    test("Escape after the reply is ready lands focus on the page's Show me, also when the visual was opened with its hotkey", async () => {
      const { mount_point } = await open_conversation_page({ turns: [an_earlier_turn] });
      const elements = conversation_elements(mount_point);
      const model_turn = hold_next_model_turn();
      await send_prompt(elements, "A new question.");
      const button_with_a_hotkey = required_element<HTMLButtonElement>(
        elements.thinking_visual_shelf,
        "button[data-thinking-visual-hotkey]",
      );
      press_key(document, { key: button_with_a_hotkey.dataset.thinkingVisualHotkey ?? "" });
      const visual_running = document.documentElement.dataset.thinkingVisualActive !== undefined;
      model_turn.reply("A new reply.");
      await until_waiting_state(elements, "ready");

      press_key(document, { key: "Escape" });

      expect({ visual_running, after_escape: focused_part(elements) }).toEqual({
        visual_running: true,
        after_escape: "show_me",
      });
    });
  });
});

describe("Column width and prompt box size", () => {
  test("`otis_dio_wide_column` is off by default", () => {
    const { navigate } = start_router();

    navigate({ name: "conversation_start" });

    expect({
      preference: read_wide_column(),
      stored_entry: localStorage.getItem("otis_dio_wide_column"),
      root_attribute: wide_column_attribute_is_set(),
      active_toggle_label: active_toggle_labels(column_width_toggle()),
    }).toEqual({
      preference: false,
      stored_entry: null,
      root_attribute: false,
      active_toggle_label: [UI_text().common.wide_column],
    });
  });

  test("`otis_dio_prompt_box_maximized` is off by default", () => {
    const { mount_point, navigate } = start_router();

    navigate({ name: "conversation_start" });

    expect({
      preference: read_prompt_box_maximized(),
      stored_entry: localStorage.getItem("otis_dio_prompt_box_maximized"),
      maximized_prompt_boxes: mount_point.querySelectorAll(".prompt-box-maximized").length,
    }).toEqual({ preference: false, stored_entry: null, maximized_prompt_boxes: 0 });
  });

  test("`otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only", async () => {
    const effects = await effects_of_both_preferences_by_route();

    const reading_pages = ["conversation_start", "conversation"];
    expect(
      Object.entries(effects)
        .filter(([, effect]) => effect.wide_column || effect.maximized_prompt_boxes > 0)
        .map(([route_name]) => route_name),
    ).toEqual(reading_pages);
  });

  test("Every other page keeps the reading measure", async () => {
    const effects = await effects_of_both_preferences_by_route();

    const other_pages = Object.entries(effects).filter(([route_name]) => !["conversation_start", "conversation"].includes(route_name));
    expect({
      pages_looked_at: other_pages.length,
      pages_with_an_effect: other_pages
        .filter(([, effect]) => effect.wide_column || effect.maximized_prompt_boxes > 0)
        .map(([route_name]) => route_name),
    }).toEqual({ pages_looked_at: every_route.length - 2, pages_with_an_effect: [] });
  });

  test("Home's wide shelf and Appearance's wide layout are fixed page layouts, not preferences", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });
    const { mount_point, navigate } = start_router();
    const layouts: Record<string, boolean[]> = { home_shelf: [], appearance_layout: [], onboarding_appearance_layout: [] };

    for (const wide_column of [false, true]) {
      write_wide_column(wide_column);
      navigate({ name: "home" });
      layouts.home_shelf.push(mount_point.classList.contains("app-home"));
      navigate({ name: "appearance" });
      layouts.appearance_layout.push(mount_point.classList.contains("app-wide"));
      navigate({ name: "onboarding", step: "appearance" });
      layouts.onboarding_appearance_layout.push(mount_point.classList.contains("app-wide"));
    }

    expect(layouts).toEqual({
      home_shelf: [true, true],
      appearance_layout: [true, true],
      onboarding_appearance_layout: [true, true],
    });
  });

  test("The column-width toggle is labelled Wide while the column is narrow", () => {
    const { navigate } = start_router();

    navigate({ name: "conversation_start" });

    expect(active_toggle_labels(column_width_toggle())).toEqual([UI_text().common.wide_column]);
  });

  test("The column-width toggle is labelled Narrow while the column is wide", () => {
    write_wide_column(true);
    const { navigate } = start_router();

    navigate({ name: "conversation_start" });

    expect(active_toggle_labels(column_width_toggle())).toEqual([UI_text().common.narrow_column]);
  });

  test("The Wide preference sets a root attribute", () => {
    const { navigate } = start_router();
    navigate({ name: "conversation_start" });
    const attribute_before = wide_column_attribute_is_set();

    column_width_toggle().click();

    expect({
      before: attribute_before,
      after: wide_column_attribute_is_set(),
      preference: localStorage.getItem("otis_dio_wide_column"),
    }).toEqual({ before: false, after: true, preference: "true" });
  });

  test("The router applies the root attribute on every navigation", async () => {
    await prepare_state_for_every_route({ onboarding_completed: true });
    localStorage.setItem("otis_dio_wide_column", "true");
    const { navigate } = start_router();
    const attribute_after: Record<string, boolean> = {};

    for (const route of [
      { name: "conversation_start" },
      { name: "home" },
      { name: "conversation" },
      { name: "config_hub" },
    ] satisfies Route[]) {
      navigate(route);
      attribute_after[route.name] = wide_column_attribute_is_set();
    }
    localStorage.setItem("otis_dio_wide_column", "false");
    navigate({ name: "conversation_start" });
    attribute_after.conversation_start_after_switching_it_off = wide_column_attribute_is_set();

    expect(attribute_after).toEqual({
      conversation_start: true,
      home: false,
      conversation: true,
      config_hub: false,
      conversation_start_after_switching_it_off: false,
    });
  });

  test("The column-width toggle toggles the root attribute live", () => {
    const { mount_point, navigate } = start_router();
    navigate({ name: "conversation_start" });
    const textarea_of_the_page = required_element(mount_point, "textarea");
    const attribute: boolean[] = [wide_column_attribute_is_set()];

    column_width_toggle().click();
    attribute.push(wide_column_attribute_is_set());
    column_width_toggle().click();
    attribute.push(wide_column_attribute_is_set());

    expect({ attribute, page_was_rendered_again: required_element(mount_point, "textarea") !== textarea_of_the_page }).toEqual({
      attribute: [false, true, false],
      page_was_rendered_again: false,
    });
  });

  test("The column-width toggle renders both labels, the inactive one invisible", () => {
    const { navigate } = start_router();
    navigate({ name: "conversation_start" });

    const labels = Array.from(column_width_toggle().querySelectorAll(".fixed-action-toggle-label"));

    expect({
      labels: labels.map((label) => label.textContent),
      inactive: labels.filter((label) => label.classList.contains("is-inactive")).map((label) => label.textContent),
    }).toEqual({
      labels: [UI_text().common.wide_column, UI_text().common.narrow_column],
      inactive: [UI_text().common.narrow_column],
    });
  });

  test("The column-width toggle keeps its width when it flips", () => {
    const { navigate } = start_router();
    navigate({ name: "conversation_start" });
    const toggle = column_width_toggle();
    const labels_before = Array.from(toggle.querySelectorAll(".fixed-action-toggle-label"));

    toggle.click();

    const labels_after = Array.from(toggle.querySelectorAll(".fixed-action-toggle-label"));
    expect({
      same_labels_in_the_same_order: labels_after.length === 2 && labels_after.every((label, index) => label === labels_before[index]),
      inactive_after_the_flip: labels_after.filter((label) => label.classList.contains("is-inactive")).map((label) => label.textContent),
    }).toEqual({ same_labels_in_the_same_order: true, inactive_after_the_flip: [UI_text().common.wide_column] });
  });

  test("The size toggle of the prompt box is a chevron at the box's bottom-right corner, below the textarea and apart from Send", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const actions_row = required_element(elements.prompt_box, ".prompt-box-actions");

    expect({
      is_a_chevron: elements.size_toggle.querySelector("svg") !== null,
      below_the_textarea: Boolean(elements.textarea.compareDocumentPosition(elements.size_toggle) & Node.DOCUMENT_POSITION_FOLLOWING),
      apart_from_send: elements.size_toggle !== elements.send_button && !elements.send_button.contains(elements.size_toggle),
      row_of_actions: Array.from(actions_row.children),
    }).toEqual({
      is_a_chevron: true,
      below_the_textarea: true,
      apart_from_send: true,
      row_of_actions: [elements.send_button, elements.attach_button, elements.size_toggle],
    });
  });

  test("Escape in the textarea minimizes the box", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    elements.size_toggle.click();
    const maximized_before = elements.prompt_box.classList.contains("prompt-box-maximized");

    press_key(elements.textarea, { key: "Escape" });

    expect({
      maximized_before,
      maximized_after: elements.prompt_box.classList.contains("prompt-box-maximized"),
      remembered: read_prompt_box_maximized(),
    }).toEqual({ maximized_before: true, maximized_after: false, remembered: false });
  });

  test("Focus returns to the textarea after every toggle of the box's size", async () => {
    const { mount_point } = await open_conversation_page();
    const elements = conversation_elements(mount_point);
    const focus_after_toggle: boolean[] = [];

    for (let toggle = 0; toggle < 2; toggle += 1) {
      elements.size_toggle.focus();
      elements.size_toggle.click();
      focus_after_toggle.push(document.activeElement === elements.textarea);
    }

    expect(focus_after_toggle).toEqual([true, true]);
  });

  test("The prompt box size is remembered, so the box comes back the size the person left it, on both pages", async () => {
    become_onboarded_install();
    set_active_conversation_id(await store_conversation());
    const { mount_point, navigate } = start_router();
    const maximized_prompt_box = (): boolean => mount_point.querySelector(".prompt-box")?.classList.contains("prompt-box-maximized") ?? false;
    const size_toggle = (): HTMLButtonElement => required_element(mount_point, ".prompt-box-size-toggle");
    navigate({ name: "conversation_start" });

    size_toggle().click();
    const start_page_after_maximizing = maximized_prompt_box();
    navigate({ name: "conversation" });
    await until(() => page_of_route_is_shown({ name: "conversation" }, mount_point), "the Conversation has rendered");
    const conversation_page = maximized_prompt_box();
    size_toggle().click();
    navigate({ name: "conversation_start" });

    expect({
      start_page_after_maximizing,
      conversation_page,
      start_page_after_minimizing_on_the_conversation_page: maximized_prompt_box(),
    }).toEqual({
      start_page_after_maximizing: true,
      conversation_page: true,
      start_page_after_minimizing_on_the_conversation_page: false,
    });
  });
});
