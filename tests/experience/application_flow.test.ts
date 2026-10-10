import "fake-indexeddb/auto";
import { IDBFactory as Fake_indexed_DB_factory } from "fake-indexeddb";
import Anthropic from "@anthropic-ai/sdk";

import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import type { Message_create_params, Tool_use_block } from "@src/anthropic/anthropic_types";
import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { create_navigate, type Navigate, type Route } from "@src/app_router";
import { build_backup_archive } from "@src/backup/backup_archive";
import { is_any_personal_data_stored } from "@src/backup/personal_data_check";
import { read_all_object_stores } from "@src/backup/persisted_state_transfer";
import { determine_initial_route } from "@src/initial_route";
import { locale_options } from "@src/localisation/locale";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { resolve_code_font_css, resolve_reading_font_css, resolve_size_percent } from "@src/fonts/font_catalog";
import { available_intents, type Available_intent } from "@src/otis/otis_prose_layers";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { compose_new_user_message, registered_conversation_turn } from "@src/otis/conversation_turn";
import { person_information_write_tool_name } from "@src/otis/person_information_tool";
import { render_appearance_page } from "@src/pages/appearance_page";
import { render_backup_restore_page } from "@src/pages/backup_restore_page";
import { render_config_hub_page } from "@src/pages/config_hub_page";
import { render_home_page } from "@src/pages/home_page";
import {
  begin_new_conversation_session,
  resume_conversation_session,
  type Conversation_session,
} from "@src/pages/conversation_session";
import { render_onboarding_step } from "@src/pages/onboarding/onboarding";
import { create_prompt_box, type Prompt_box } from "@src/pages/prompt_box";
import { render_reread_intro_page } from "@src/pages/reread_intro_page";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { preload_then_enter } from "@src/preload/asset_preloading";
import type { Thinking_visual } from "@src/thinking_visuals/thinking_visual";
import { create_thinking_visual_overlay } from "@src/thinking_visuals/thinking_visual_overlay";
import { install_model_selection_hotkey, model_selection_section_id } from "@src/model_selection_hotkey";
import { bundled_faces } from "@src/fonts/bundled_fonts";
import { katex_faces } from "@src/fonts/katex_faces";
import { install_submit_shortcuts } from "@src/input_shortcuts";
import { read_active_conversation_id, set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_category } from "@src/storage/conversation_category_store";
import {
  create_conversation,
  read_all_conversations,
  read_conversation_by_id,
  sort_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { conversations_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { commit_meeting_turn } from "@src/storage/meeting_turn_commit";
import { read_onboarding_completion_flag, set_onboarding_completion_flag } from "@src/storage/onboarding_completion_flag_store";
import { save_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";
import { read_person_information } from "@src/storage/person_information_store";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import {
  prompt_box_maximized_storage_key,
  read_prompt_box_maximized,
  read_wide_column,
  wide_column_storage_key,
  write_code_font,
  write_font_size,
  write_language,
  write_prompt_box_maximized,
  write_reading_font,
  write_theme,
  write_visual_representation,
  write_wide_column,
} from "@src/storage/preference_store";
import {
  clear_stored_api_key,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import {
  fixed_action_slot,
  mount_route_fixed_actions,
  place_forward_step,
  type Fixed_action_position,
} from "@src/ui/fixed_actions";

type Run_otis_tool_turn = typeof import("@src/anthropic/anthropic_client_seam").run_otis_tool_turn;
type Verify_API_key_connection = typeof import("@src/anthropic/anthropic_client_seam").verify_api_key_connection;
type Request_otis_reply = typeof import("@src/anthropic/anthropic_client_seam").request_otis_reply;

// Every request to Anthropic goes through the seam, so replacing the seam keeps the whole file off the network. The answers are set per test.
const stubbed_seam = vi.hoisted(() => ({
  run_otis_tool_turn: vi.fn<Run_otis_tool_turn>(),
  verify_api_key_connection: vi.fn<Verify_API_key_connection>(),
  request_otis_reply: vi.fn<Request_otis_reply>(),
  create_message: vi.fn<(request: unknown) => Promise<unknown>>(),
}));

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return {
    ...original,
    run_otis_tool_turn: stubbed_seam.run_otis_tool_turn,
    verify_api_key_connection: stubbed_seam.verify_api_key_connection,
    request_otis_reply: stubbed_seam.request_otis_reply,
    create_anthropic_client: () => ({ beta: { messages: { create: stubbed_seam.create_message } } }),
  };
});

// The generated scene images are build artifacts that a clean checkout lacks, so the builder answers an image for any chosen representation. The mugshot preload is a spy that calls through until a test replaces it.
const stubbed_scene_images = vi.hoisted(() => ({
  preload_mugshots: vi.fn<() => Promise<void>>(),
  original_preload_mugshots: null as (() => Promise<void>) | null,
}));

vi.mock("@src/visual_representation/visual_representation_scene_image", async (import_original) => {
  const original = await import_original<typeof import("@src/visual_representation/visual_representation_scene_image")>();
  const preference_store = await import("@src/storage/preference_store");
  const catalog = await import("@src/visual_representation/visual_representation_catalog");
  stubbed_scene_images.original_preload_mugshots = original.preload_visual_representation_mugshots;
  return {
    ...original,
    preload_visual_representation_mugshots: stubbed_scene_images.preload_mugshots,
    build_visual_representation_scene_image: (scene: string, alt_text: string): HTMLImageElement | null => {
      const representation = catalog.resolve_visual_representation(preference_store.read_visual_representation());
      if (!representation) return null;
      const image = document.createElement("img");
      image.className = "visual-representation-scene";
      image.dataset.scene = scene;
      image.dataset.representation = representation.id;
      image.alt = alt_text;
      return image;
    },
  };
});

const well_formed_API_key = `sk-ant-${"a".repeat(101)}`;

let mount_point: HTMLElement;
let navigate: Navigate;

interface Deferred<Value> {
  promise: Promise<Value>;
  resolve: (value: Value) => void;
}

function create_deferred<Value>(): Deferred<Value> {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((resolve_promise) => {
    resolve = resolve_promise;
  });
  return { promise, resolve };
}

// A macrotask boundary that the fake timers leave alone, so fake-indexeddb and the pages keep running while a test waits.
function wait_one_macrotask(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

async function becomes(read: () => unknown): Promise<boolean> {
  for (let attempt = 0; attempt < 3000; attempt += 1) {
    if (read()) return true;
    await wait_one_macrotask();
  }
  return false;
}

async function until<Value>(description: string, read: () => Value | null | undefined | false): Promise<Value> {
  for (let attempt = 0; attempt < 3000; attempt += 1) {
    const value = read();
    if (value) return value;
    await wait_one_macrotask();
  }
  throw new Error(`Never reached: ${description}`);
}

async function until_async<Value>(
  description: string,
  read: () => Promise<Value | null | undefined | false>,
): Promise<Value> {
  for (let attempt = 0; attempt < 3000; attempt += 1) {
    const value = await read();
    if (value) return value;
    await wait_one_macrotask();
  }
  throw new Error(`Never reached: ${description}`);
}

async function let_pending_work_finish(): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) await wait_one_macrotask();
}

function find_button(container: ParentNode, label: string): HTMLButtonElement | null {
  return Array.from(container.querySelectorAll("button")).find((button) => button.textContent?.trim() === label) ?? null;
}

function slot_button_labels(position: Fixed_action_position): string[] {
  return Array.from(fixed_action_slot(position).querySelectorAll("button")).map(
    (button) => button.textContent?.trim() ?? "",
  );
}

function type_into(field: HTMLTextAreaElement | HTMLInputElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function page_heading_text(): string | null {
  return mount_point.querySelector("h1")?.textContent ?? null;
}

function unauthorised_error(): Error {
  return Anthropic.APIError.generate(
    401,
    { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } },
    "invalid x-api-key",
    new Headers(),
  );
}

function reply_ready_outcome(reply_text: string): Extract<Otis_reply_outcome, { status: "reply_ready" }> {
  return {
    status: "reply_ready",
    reply_text,
    entries: [],
    messages: [{ role: "assistant", content: [{ type: "text", text: reply_text }] }],
    message_id: "message_id_of_the_stub",
  };
}

const provider_failure_outcome: Otis_reply_outcome = {
  status: "provider_transient",
  http_status: 529,
  message: "overloaded in the stub",
};

const access_rejected_outcome: Otis_reply_outcome = {
  status: "access_rejected",
  http_status: 401,
  message: "invalid x-api-key",
};

function reset_document(): void {
  const root = document.documentElement;
  for (const attribute_name of root.getAttributeNames()) root.removeAttribute(attribute_name);
  // The layer of the fixed actions is created once per module instance and stays, so only what a page or an overlay added to the body goes.
  const fixed_actions_layer = fixed_action_slot("top_left").parentElement;
  for (const child of Array.from(document.body.children)) {
    if (child !== fixed_actions_layer) child.remove();
  }
  // jsdom has no document.fonts, so a test that needs one defines it and this removes it again.
  Reflect.deleteProperty(document, "fonts");
}

interface Stored_turn_specification {
  user_prompt: string;
  reply_text: string;
  turn_status?: Stored_turn["turn_status"];
  document_titles?: string[];
}

async function store_conversation(
  parts: { intent?: Available_intent; turns?: Stored_turn_specification[] } = {},
): Promise<string> {
  const intent = parts.intent ?? available_intents[0]!;
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: intent.intent_id,
    conversation_opening: render_conversation_opening(),
  });
  for (const specification of parts.turns ?? []) {
    const turn_id = crypto.randomUUID();
    const documents = (specification.document_titles ?? []).map((title) => ({ title, base64_data: "YWJj" }));
    const turn: Stored_turn = {
      turn_id,
      intent_id: intent.intent_id,
      user_prompt: specification.user_prompt,
      turn_status: specification.turn_status ?? "complete",
      created_at: new Date().toISOString(),
      messages: [
        compose_new_user_message(specification.user_prompt, documents),
        { role: "assistant", content: [{ type: "text", text: specification.reply_text }] },
      ],
      message_id: "message_id_of_the_stub",
    };
    await commit_conversation_turn({ conversation_id, turn, tool_results: [], staged_steps: [] });
  }
  return conversation_id;
}

async function sort_stored_conversation(
  conversation_id: string,
  parts: { title: string; category_name?: string; category_id?: string },
): Promise<string> {
  const category_id = parts.category_id ?? (await create_category(parts.category_name ?? "Category of the test")).category_id;
  await sort_conversation(conversation_id, { title: parts.title, summary: "", category_id });
  return category_id;
}

async function commit_wrapped_meeting(): Promise<void> {
  await commit_meeting_turn({
    meeting_kind: "meet_otis",
    turn: {
      turn_id: crypto.randomUUID(),
      user_message: "rather not say",
      wraps: true,
      created_at: new Date().toISOString(),
      messages: [
        { role: "user", content: "rather not say" },
        { role: "assistant", content: [{ type: "text", text: "closing line of the stub" }] },
      ],
      message_id: "message_id_of_the_stub",
    },
    closes_meeting: true,
    staged_steps: [],
  });
}

function navigation_recorder(): { navigate: Navigate; routes: Route[] } {
  const routes: Route[] = [];
  return { navigate: (route) => routes.push(route), routes };
}

function home_is_shown(): boolean {
  return mount_point.querySelector(".home-shelf") !== null;
}

function conversation_is_shown(): boolean {
  return mount_point.querySelector(".conversation-view") !== null;
}

function technical_configuration_is_shown(): boolean {
  return mount_point.querySelector("#anthropic_api_key_input") !== null;
}

function forward_step_button(): HTMLButtonElement | null {
  return fixed_action_slot("bottom_right").querySelector("button");
}

// jsdom gives a file input no way to pick files, so the files property is defined on the element instead.
function choose_files(file_input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(file_input, "files", { configurable: true, value: files });
  file_input.dispatchEvent(new Event("change", { bubbles: true }));
}

function onboarding_step_shown(): string | null {
  const text = current_UI_strings();
  const heading = page_heading_text();
  if (heading === null) return find_button(mount_point, locale_options[0]!.endonym) === null ? null : "language";
  const step_by_heading = new Map<string, string>([
    [text.onboarding.appearance.page_heading, "appearance"],
    [text.onboarding.visual_representation.page_heading, "visual_representation"],
    [text.onboarding.welcome.page_heading, "welcome"],
    [text.onboarding.meet_otis.page_heading, "meet_otis"],
  ]);
  return step_by_heading.get(heading) ?? null;
}

async function render_technical_configuration_and_run_the_test(navigate_to_use: Navigate): Promise<void> {
  const text = current_UI_strings();
  render_technical_config_page(mount_point, navigate_to_use);
  const API_key_field = await until("the API key field", () =>
    mount_point.querySelector<HTMLTextAreaElement>("#anthropic_api_key_input"),
  );
  type_into(API_key_field, well_formed_API_key);
  find_button(mount_point, text.technical_config.test)!.click();
}

function restore_is_offered(): boolean {
  return mount_point.querySelector('input[type="file"]') !== null;
}

async function routes_reachable_from(parts: { route: Route; render: (navigate_to_use: Navigate) => void }): Promise<string[]> {
  const recorder = navigation_recorder();
  mount_route_fixed_actions(parts.route, recorder.navigate);
  parts.render(recorder.navigate);
  await let_pending_work_finish();
  const buttons = [
    ...Array.from(mount_point.querySelectorAll<HTMLButtonElement>("button")),
    ...Array.from(document.querySelectorAll<HTMLButtonElement>(".fixed-actions button")),
  ];
  for (const button of buttons) button.click();
  await let_pending_work_finish();
  return recorder.routes.map((route) => route.name);
}

const every_route: readonly Route[] = [
  { name: "technical_config" },
  { name: "preload" },
  { name: "onboarding", step: "language" },
  { name: "onboarding", step: "appearance" },
  { name: "onboarding", step: "visual_representation" },
  { name: "onboarding", step: "welcome" },
  { name: "onboarding", step: "meet_otis" },
  { name: "home" },
  { name: "config_hub" },
  { name: "appearance" },
  { name: "reread_intro" },
  { name: "backup_restore" },
  { name: "conversation_start" },
  { name: "conversation" },
];

const fixed_action_positions: readonly Fixed_action_position[] = [
  "top_left",
  "top_right",
  "bottom_left",
  "bottom_centre",
  "bottom_right",
];

function route_label(route: Route): string {
  return route.name === "onboarding" ? `onboarding/${route.step}` : route.name;
}

function require_element<Element_type extends Element>(found: Element_type | null | undefined, description: string): Element_type {
  if (found === null || found === undefined) throw new Error(`The page has no ${description}`);
  return found;
}

function prompt_textarea(): HTMLTextAreaElement {
  return require_element(mount_point.querySelector<HTMLTextAreaElement>(".prompt-box textarea"), "prompt box textarea");
}

function send_button(): HTMLButtonElement {
  return require_element(mount_point.querySelector<HTMLButtonElement>("button[data-send-shortcut]"), "Send button");
}

function reveal_button(): HTMLButtonElement {
  return require_element(
    fixed_action_slot("bottom_centre").querySelector<HTMLButtonElement>(".fixed-action-reveal"),
    "Show me button",
  );
}

function state_line(): HTMLElement {
  return require_element(
    fixed_action_slot("bottom_centre").querySelector<HTMLElement>(".fixed-action-state-line"),
    "state line",
  );
}

function sort_button(): HTMLButtonElement {
  return require_element(fixed_action_slot("top_right").querySelector<HTMLButtonElement>("button"), "Sort conversation button");
}

function waiting_kind(): string | undefined {
  return mount_point.querySelector<HTMLElement>(".waiting-area")?.dataset.waitingKind;
}

function presence_element(): HTMLElement {
  return require_element(mount_point.querySelector<HTMLElement>(".otis-presence"), "presence slot");
}

function visible_scene(): string | undefined {
  return Array.from(presence_element().querySelectorAll<HTMLImageElement>("img")).find((image) => !image.hidden)?.dataset.scene;
}

function category_line(): HTMLElement {
  return require_element(mount_point.querySelector<HTMLElement>(".conversation-category"), "category line");
}

function title_line(): HTMLElement {
  return require_element(mount_point.querySelector<HTMLElement>(".conversation-title"), "title line");
}

function flip_back_button(): HTMLButtonElement {
  return require_element(
    mount_point.querySelector<HTMLButtonElement>(".conversation-flip-controls button:first-of-type"),
    "flip back button",
  );
}

function flip_forward_button(): HTMLButtonElement {
  return require_element(
    mount_point.querySelector<HTMLButtonElement>(".conversation-flip-controls button:last-of-type"),
    "flip forward button",
  );
}

function flip_controls(): HTMLElement {
  return require_element(mount_point.querySelector<HTMLElement>(".conversation-flip-controls"), "flip controls");
}

function position_label_text(): string {
  return require_element(flip_controls().querySelector("span"), "position label").textContent!.trim();
}

function turn_prompt_element(): HTMLElement {
  return require_element(mount_point.querySelector<HTMLElement>(".turn-prompt"), "prompt box of the turn");
}

function turn_prompt_text(): string {
  return require_element(mount_point.querySelector<HTMLElement>(".turn-prompt-text"), "prompt text").textContent!;
}

function turn_prompt_toggle(): HTMLButtonElement {
  return require_element(mount_point.querySelector<HTMLButtonElement>(".turn-prompt-toggle"), "prompt chevron");
}

function turn_prompt_is_expanded(): boolean {
  return turn_prompt_element().classList.contains("turn-prompt-expanded");
}

function reply_element(): HTMLElement {
  return require_element(mount_point.querySelector<HTMLElement>(".otis-reply"), "reply");
}

function reply_text_shown(): string {
  return reply_element().textContent!.trim();
}

function shelf_button_of_the_thinking_visuals(): HTMLButtonElement {
  return require_element(
    mount_point.querySelector<HTMLButtonElement>(".thinking-visual-shelf__button"),
    "button of the visual shelf",
  );
}

function focus_owner(): string {
  const active = document.activeElement;
  if (active === null || active === document.body) return "none";
  if (active === mount_point.querySelector(".prompt-box textarea")) return "prompt box textarea";
  if (active === fixed_action_slot("bottom_centre").querySelector(".fixed-action-reveal")) return "Show me";
  if (active.classList.contains("thinking-visual-overlay-reveal")) return "Show me of the thinking visual";
  return `${active.tagName.toLowerCase()}.${active.className}`;
}

function focus_is_on_a_hidden_element(): boolean {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body && active.closest("[hidden], .is-invisible") !== null;
}

async function press_escape_with_a_visual_running_and_the_reply_ready(): Promise<{
  previously_focused_element: HTMLElement;
}> {
  await open_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
  const answering = await start_turn_that_stays_in_flight();
  const previously_focused_element = shelf_button_of_the_thinking_visuals();
  previously_focused_element.focus();
  previously_focused_element.click();
  answering.resolve(reply_ready_outcome("a new reply"));
  await until("the ready state", () => waiting_kind() === "ready");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  return { previously_focused_element };
}

async function remove_the_key_while_a_turn_runs(parts: {
  the_turn_ends_with: "a_reply" | "a_rejection";
  activate_a_visual: boolean;
}): Promise<{ conversation_id: string; waiting_area: HTMLElement }> {
  const conversation_id = await open_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
  const waiting_area = require_element(mount_point.querySelector<HTMLElement>(".waiting-area"), "waiting area");
  const turn_may_end = create_deferred<void>();
  stubbed_seam.run_otis_tool_turn.mockImplementation(async (API_key) => {
    await turn_may_end.promise;
    if (parts.the_turn_ends_with === "a_reply") {
      clear_stored_api_key();
      return reply_ready_outcome("the reply");
    }
    remove_confirmed_invalid_API_key(API_key, unauthorised_error());
    return access_rejected_outcome;
  });
  type_into(prompt_textarea(), "an unsent prompt");
  send_button().click();
  await until("the thinking state", () => waiting_kind() === "thinking");
  if (parts.activate_a_visual) shelf_button_of_the_thinking_visuals().click();
  turn_may_end.resolve();
  await until("the Technical configuration", technical_configuration_is_shown);
  return { conversation_id, waiting_area };
}

async function open_stored_conversation(conversation_id: string): Promise<void> {
  write_stored_api_key(well_formed_API_key);
  set_active_conversation_id(conversation_id);
  navigate({ name: "conversation" });
  await until("the Conversation", conversation_is_shown);
}

async function open_conversation(parts: Parameters<typeof store_conversation>[0] = {}): Promise<string> {
  const conversation_id = await store_conversation(parts);
  await open_stored_conversation(conversation_id);
  return conversation_id;
}

async function start_turn_that_stays_in_flight(prompt = "a question"): Promise<Deferred<Otis_reply_outcome>> {
  const outcome = create_deferred<Otis_reply_outcome>();
  stubbed_seam.run_otis_tool_turn.mockImplementation(() => outcome.promise);
  type_into(prompt_textarea(), prompt);
  send_button().click();
  await until("the thinking state", () => waiting_kind() === "thinking");
  return outcome;
}

async function open_conversation_in_the_failed_state(
  parts: Parameters<typeof store_conversation>[0] = {},
): Promise<string> {
  const conversation_id = await open_conversation(parts);
  stubbed_seam.run_otis_tool_turn.mockImplementation(async () => provider_failure_outcome);
  type_into(prompt_textarea(), "a question");
  send_button().click();
  await until("the failed state", () => waiting_kind() === "failed");
  return conversation_id;
}

async function open_conversation_in_the_ready_state(): Promise<string> {
  const conversation_id = await open_conversation({
    turns: [
      { user_prompt: "an earlier question", reply_text: "an earlier answer" },
      { user_prompt: "a question", reply_text: "an answer", turn_status: "ready_to_reveal" },
    ],
  });
  await until("the ready state", () => waiting_kind() === "ready");
  return conversation_id;
}

interface Prompt_box_fixture {
  box: Prompt_box;
  turns_started: { count: number };
  textarea: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
  attach_button: HTMLButtonElement;
  attach_input: HTMLInputElement;
  documents_list: HTMLElement;
  actions_row: HTMLElement;
  size_toggle: HTMLButtonElement;
  status_line: HTMLElement;
}

function mount_prompt_box(session: Conversation_session | null): Prompt_box_fixture {
  const text = current_UI_strings();
  const turns_started = { count: 0 };
  const box = create_prompt_box({
    get_session: () => session,
    on_turn_started: () => {
      turns_started.count += 1;
    },
  });
  mount_point.append(box.container);
  return {
    box,
    turns_started,
    textarea: require_element(box.container.querySelector("textarea"), "textarea"),
    send_button: require_element(find_button(box.container, text.prompt_box.send), "Send button"),
    attach_button: require_element(box.container.querySelector<HTMLButtonElement>(".prompt-box-attach"), "Attach PDF button"),
    attach_input: require_element(box.container.querySelector<HTMLInputElement>('input[type="file"]'), "file input"),
    documents_list: require_element(box.container.querySelector<HTMLElement>(".prompt-box-documents"), "documents list"),
    actions_row: require_element(box.container.querySelector<HTMLElement>(".prompt-box-actions"), "actions row"),
    size_toggle: require_element(
      box.container.querySelector<HTMLButtonElement>(".prompt-box-size-toggle"),
      "prompt box size chevron",
    ),
    status_line: require_element(box.container.querySelector<HTMLElement>("p"), "status line"),
  };
}

function listed_file_names(fixture: Prompt_box_fixture): Array<string | null> {
  return Array.from(fixture.documents_list.querySelectorAll("li > span"), (name) => name.textContent);
}

async function resumed_session_of(conversation_id: string): Promise<Conversation_session> {
  return resume_conversation_session((await read_conversation_by_id(conversation_id))!, available_intents[0]!);
}

function document_blocks_of_the_last_message(request: Message_create_params): Array<{ title: string | null | undefined; data: string }> {
  const content = request.messages.at(-1)!.content;
  if (typeof content === "string") return [];
  return content.flatMap((block) =>
    block.type === "document" && block.source.type === "base64" ? [{ title: block.title, data: block.source.data }] : [],
  );
}

function turn_request(): Message_create_params {
  return stubbed_seam.run_otis_tool_turn.mock.calls[0]![1];
}

function press_ctrl_enter_on(target: EventTarget): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

function is_inline_control(element: Element | null): boolean {
  return element !== null && mount_point.contains(element) && element.closest(".fixed-actions") === null;
}

function intent_button_label(intent: Available_intent): string {
  return current_UI_strings().conversation_start.intent_questions[intent.intent_id];
}

async function start_a_new_conversation_with_a_draft(draft: string, intent = available_intents[0]!): Promise<string> {
  navigate({ name: "conversation_start" });
  find_button(mount_point, intent_button_label(intent))!.click();
  type_into(require_element(mount_point.querySelector<HTMLTextAreaElement>("textarea"), "textarea"), draft);
  return until("the active conversation", () => read_active_conversation_id());
}

async function open_meeting_and_send(message: string): Promise<void> {
  const text = current_UI_strings();
  navigate({ name: "onboarding", step: "meet_otis" });
  await until("the meeting", () => page_heading_text() === text.onboarding.meet_otis.page_heading);
  type_into(mount_point.querySelector("textarea")!, message);
  mount_point.querySelector<HTMLButtonElement>("button[data-send-shortcut]")!.click();
}

async function walk_to_meet_otis(): Promise<void> {
  const text = current_UI_strings();
  navigate({ name: "onboarding", step: "language" });
  find_button(mount_point, locale_options[0]!.endonym)!.click();
  await until("the appearance step", () => page_heading_text() === text.onboarding.appearance.page_heading);
  forward_step_button()!.click();
  await until(
    "the visual representation step",
    () => page_heading_text() === text.onboarding.visual_representation.page_heading,
  );
  find_button(mount_point, text.appearance.visual_none_label)!.click();
  await until("the welcome forward step", () => forward_step_button()?.textContent === text.onboarding.welcome.take_a_seat);
  forward_step_button()!.click();
  await until("the meeting", () => page_heading_text() === text.onboarding.meet_otis.page_heading);
}

beforeAll(() => {
  install_submit_shortcuts();
  install_model_selection_hotkey();
});

beforeEach(() => {
  localStorage.clear();
  // A fresh factory is a cleared database, and it leaves no connection of an earlier test to block it.
  globalThis.indexedDB = new Fake_indexed_DB_factory() as unknown as typeof globalThis.indexedDB;
  reset_document();
  // The artificial thinking delay is a development aid that waits five real seconds, so the tests run as the production build does.
  vi.stubEnv("DEV", false);
  // Only these two are faked, because the autosave and the blur handler wait on them, while fake-indexeddb schedules through setImmediate, which has to keep running.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

  stubbed_seam.run_otis_tool_turn.mockReset();
  stubbed_seam.run_otis_tool_turn.mockImplementation(async () => reply_ready_outcome("reply of the stub"));
  stubbed_seam.verify_api_key_connection.mockReset();
  stubbed_seam.verify_api_key_connection.mockImplementation(async () => ({ status: "connection_ok" }));
  stubbed_seam.request_otis_reply.mockReset();
  stubbed_seam.request_otis_reply.mockImplementation(async () => ({
    status: "request_unreachable",
    message: "unreachable in the stub",
  }));
  stubbed_seam.create_message.mockReset();
  stubbed_seam.create_message.mockImplementation(async () => {
    throw new Error("unreachable in the stub");
  });
  stubbed_scene_images.preload_mugshots.mockReset();
  stubbed_scene_images.preload_mugshots.mockImplementation(
    () => stubbed_scene_images.original_preload_mugshots?.() ?? Promise.resolve(),
  );

  mount_point = document.createElement("div");
  mount_point.id = "app";
  document.body.append(mount_point);
  navigate = create_navigate(mount_point);
  mount_route_fixed_actions({ name: "preload" }, navigate);
});

afterEach(async () => {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await let_pending_work_finish();
  reset_document();
});

describe("Application flow, pages, and navigation", () => {
  test("First startup arrives at Home after onboarding.", async () => {
    const text = current_UI_strings();
    navigate(determine_initial_route());
    const API_key_field = await until("the API key field", () =>
      mount_point.querySelector<HTMLTextAreaElement>("#anthropic_api_key_input"),
    );
    type_into(API_key_field, well_formed_API_key);
    find_button(mount_point, text.technical_config.test)!.click();
    await until("the language step", () => find_button(mount_point, locale_options[0]!.endonym));

    await walk_to_meet_otis();
    find_button(mount_point, text.onboarding.meet_otis.rather_not_say_button)!.click();
    await until("the forward step of the meeting", () => {
      const button = forward_step_button();
      return button !== null && !button.hidden ? button : null;
    });
    forward_step_button()!.click();

    expect(await becomes(home_is_shown)).toBe(true);
  });

  test("The technical setup is separate from onboarding.", () => {
    const route_before_the_technical_setup = determine_initial_route();
    write_stored_api_key(well_formed_API_key);
    const route_after_the_technical_setup = determine_initial_route();

    expect([route_before_the_technical_setup, route_after_the_technical_setup]).toEqual([
      { name: "technical_config" },
      { name: "onboarding", step: "language" },
    ]);
  });

  test("Onboarding runs once per install, after the technical setup.", () => {
    write_stored_api_key(well_formed_API_key);
    const route_after_the_technical_setup = determine_initial_route();
    set_onboarding_completion_flag();
    clear_stored_api_key();
    const route_with_the_key_lost = determine_initial_route();
    write_stored_api_key(well_formed_API_key);
    const route_with_the_key_entered_again = determine_initial_route();

    expect([route_after_the_technical_setup, route_with_the_key_lost, route_with_the_key_entered_again]).toEqual([
      { name: "onboarding", step: "language" },
      { name: "technical_config" },
      { name: "home" },
    ]);
  });
});

describe("The whole journey", () => {
  test("When a backup is restored from the Technical configuration, the app reloads and opens again.", async () => {
    const archive_bytes = await build_backup_archive(
      { local_storage: {}, object_stores: await read_all_object_stores() },
      new Date(),
    );
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    vi.stubGlobal("confirm", () => true);
    navigate({ name: "technical_config" });
    const file_input = await until("the restore control", () =>
      mount_point.querySelector<HTMLInputElement>('input[type="file"]'),
    );

    choose_files(file_input, [new File([new Uint8Array(archive_bytes)], "backup.zip", { type: "application/zip" })]);
    await until("the reload", () => reload.mock.calls.length > 0);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("From Home, Start new conversation leads to the Conversation start.", async () => {
    const text = current_UI_strings();
    navigate({ name: "home" });
    await until("Home", home_is_shown);

    find_button(mount_point, text.home.start_new_conversation)!.click();

    expect(page_heading_text()).toBe(text.conversation_start.page_heading);
  });

  test("From Home, Continue a conversation leads to the Conversation.", async () => {
    const conversation_id = await store_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
    navigate({ name: "home" });
    const shelf_entry = await until("a shelf entry", () =>
      mount_point.querySelector<HTMLButtonElement>(".home-shelf__entry"),
    );

    shelf_entry.click();

    expect({ conversation_shown: await becomes(conversation_is_shown), active_id: read_active_conversation_id() }).toEqual({
      conversation_shown: true,
      active_id: conversation_id,
    });
  });

  test("Onboarding runs through the steps Language, Appearance, Visual representation, Welcome and Meet Otis, in this order.", async () => {
    const text = current_UI_strings();
    const steps_in_order: Array<string | null> = [];
    navigate({ name: "onboarding", step: "language" });
    steps_in_order.push(onboarding_step_shown());
    find_button(mount_point, locale_options[0]!.endonym)!.click();
    await until("the appearance step", () => page_heading_text() === text.onboarding.appearance.page_heading);
    steps_in_order.push(onboarding_step_shown());
    forward_step_button()!.click();
    await until(
      "the visual representation step",
      () => page_heading_text() === text.onboarding.visual_representation.page_heading,
    );
    steps_in_order.push(onboarding_step_shown());
    find_button(mount_point, text.appearance.visual_none_label)!.click();
    await until("the welcome step", () => forward_step_button()?.textContent === text.onboarding.welcome.take_a_seat);
    steps_in_order.push(onboarding_step_shown());
    forward_step_button()!.click();
    await until("the meeting", () => page_heading_text() === text.onboarding.meet_otis.page_heading);
    steps_in_order.push(onboarding_step_shown());

    expect(steps_in_order).toEqual(["language", "appearance", "visual_representation", "welcome", "meet_otis"]);
  });

  test("At Meet Otis, the person information is written for the first time.", async () => {
    const text = current_UI_strings();
    const person_information_after_each_step: Array<string | null> = [];
    for (const step of ["language", "appearance", "visual_representation", "welcome"] as const) {
      navigate({ name: "onboarding", step });
      await let_pending_work_finish();
      person_information_after_each_step.push(await read_person_information());
    }

    navigate({ name: "onboarding", step: "meet_otis" });
    await until("the meeting", () => page_heading_text() === text.onboarding.meet_otis.page_heading);
    person_information_after_each_step.push(await read_person_information());

    expect(person_information_after_each_step).toEqual([null, null, null, null, ""]);
  });

  test("From onboarding, Continue sets the completion flag.", async () => {
    await commit_wrapped_meeting();
    navigate({ name: "onboarding", step: "meet_otis" });
    const continue_button = await until("the forward step", () => {
      const button = forward_step_button();
      return button !== null && !button.hidden ? button : null;
    });

    continue_button.click();

    expect(read_onboarding_completion_flag()).toBe(true);
  });

  test("From onboarding, Continue leads to Home.", async () => {
    await commit_wrapped_meeting();
    navigate({ name: "onboarding", step: "meet_otis" });
    const continue_button = await until("the forward step", () => {
      const button = forward_step_button();
      return button !== null && !button.hidden ? button : null;
    });

    continue_button.click();

    expect(await becomes(home_is_shown)).toBe(true);
  });

  test("From the Conversation, the Home action leads to Home.", async () => {
    set_active_conversation_id(await store_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] }));
    navigate({ name: "conversation" });
    await until("the Conversation", conversation_is_shown);

    fixed_action_slot("top_left").querySelector("button")!.click();

    expect(await becomes(home_is_shown)).toBe(true);
  });

  test("When the API key is removed at Meet Otis, the Technical configuration is shown.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(async (API_key) => {
      remove_confirmed_invalid_API_key(API_key, unauthorised_error());
      return access_rejected_outcome;
    });

    await open_meeting_and_send("a first message");

    expect(await becomes(technical_configuration_is_shown)).toBe(true);
  });

  test("When the API key is removed in the Conversation, the Technical configuration is shown.", async () => {
    write_stored_api_key(well_formed_API_key);
    set_active_conversation_id(await store_conversation());
    stubbed_seam.run_otis_tool_turn.mockImplementation(async (API_key) => {
      remove_confirmed_invalid_API_key(API_key, unauthorised_error());
      return access_rejected_outcome;
    });
    navigate({ name: "conversation" });
    await until("the Conversation", conversation_is_shown);
    type_into(mount_point.querySelector(".prompt-box textarea")!, "a question");

    mount_point.querySelector<HTMLButtonElement>("button[data-send-shortcut]")!.click();

    expect(await becomes(technical_configuration_is_shown)).toBe(true);
  });
});

describe("The pages and the router", () => {
  test("`create_navigate` applies the theme.", () => {
    write_theme("dark");

    navigate({ name: "config_hub" });

    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  test("`create_navigate` applies the font.", () => {
    write_font_size("jumbo");
    write_reading_font("dejavu_serif");
    write_code_font("fira_code");

    navigate({ name: "config_hub" });

    expect({
      font_size: document.documentElement.style.fontSize,
      reading_font: document.documentElement.style.getPropertyValue("--font-body"),
      code_font: document.documentElement.style.getPropertyValue("--font-mono"),
    }).toEqual({
      font_size: `${resolve_size_percent("jumbo")}%`,
      reading_font: resolve_reading_font_css("dejavu_serif"),
      code_font: resolve_code_font_css("fira_code"),
    });
  });

  test("`create_navigate` applies the document language.", () => {
    write_language("deutsch");

    navigate({ name: "config_hub" });

    expect(document.documentElement.lang).toBe("de");
  });

  test("`create_navigate` then renders one page into the mount point.", () => {
    const text = current_UI_strings();
    const observer = new MutationObserver(() => {});
    observer.observe(document.documentElement, { attributes: true });
    observer.observe(mount_point, { childList: true });

    navigate({ name: "config_hub" });
    const order_of_changes: string[] = [];
    for (const record of observer.takeRecords()) {
      const change =
        record.type === "childList"
          ? "page"
          : ({ "data-theme": "theme", style: "font", lang: "language" } as Record<string, string>)[
              record.attributeName ?? ""
            ] ?? "other";
      if (order_of_changes.at(-1) !== change) order_of_changes.push(change);
    }
    observer.disconnect();
    navigate({ name: "backup_restore" });

    expect({
      order_of_changes,
      headings_after_two_navigations: Array.from(mount_point.querySelectorAll("h1"), (heading) => heading.textContent),
    }).toEqual({
      order_of_changes: ["theme", "font", "language", "page"],
      headings_after_two_navigations: [text.backup_restore.page_heading],
    });
  });

  test("The routes are `technical_config`, `preload`, `onboarding` with its step, `home`, `config_hub`, `appearance`, `reread_intro`, `backup_restore`, `conversation_start` and `conversation`.", async () => {
    const text = current_UI_strings();
    set_active_conversation_id(await store_conversation());
    const pages: Array<{ label: string; route: Route; is_shown: () => boolean }> = [
      { label: "technical_config", route: { name: "technical_config" }, is_shown: technical_configuration_is_shown },
      {
        label: "preload",
        route: { name: "preload" },
        is_shown: () => mount_point.querySelector(".preload-screen") !== null,
      },
      {
        label: "onboarding/language",
        route: { name: "onboarding", step: "language" },
        is_shown: () => onboarding_step_shown() === "language",
      },
      {
        label: "onboarding/appearance",
        route: { name: "onboarding", step: "appearance" },
        is_shown: () => onboarding_step_shown() === "appearance",
      },
      {
        label: "onboarding/visual_representation",
        route: { name: "onboarding", step: "visual_representation" },
        is_shown: () => onboarding_step_shown() === "visual_representation",
      },
      {
        label: "onboarding/welcome",
        route: { name: "onboarding", step: "welcome" },
        is_shown: () => onboarding_step_shown() === "welcome",
      },
      {
        label: "onboarding/meet_otis",
        route: { name: "onboarding", step: "meet_otis" },
        is_shown: () => onboarding_step_shown() === "meet_otis",
      },
      { label: "home", route: { name: "home" }, is_shown: home_is_shown },
      {
        label: "config_hub",
        route: { name: "config_hub" },
        is_shown: () => page_heading_text() === text.config_hub.page_heading,
      },
      {
        label: "appearance",
        route: { name: "appearance" },
        is_shown: () => page_heading_text() === text.appearance.page_heading,
      },
      {
        label: "reread_intro",
        route: { name: "reread_intro" },
        is_shown: () => page_heading_text() === text.onboarding.welcome.page_heading,
      },
      {
        label: "backup_restore",
        route: { name: "backup_restore" },
        is_shown: () => page_heading_text() === text.backup_restore.page_heading,
      },
      {
        label: "conversation_start",
        route: { name: "conversation_start" },
        is_shown: () => page_heading_text() === text.conversation_start.page_heading,
      },
      { label: "conversation", route: { name: "conversation" }, is_shown: conversation_is_shown },
    ];

    const shown: Record<string, boolean> = {};
    for (const page of pages) {
      navigate(page.route);
      shown[page.label] = await becomes(page.is_shown);
    }

    expect(shown).toEqual(Object.fromEntries(pages.map((page) => [page.label, true])));
  });

  test("The router resets the viewport to the top on every navigation.", () => {
    const scrolling_element = document.scrollingElement ?? document.documentElement;
    scrolling_element.scrollTop = 400;
    const scroll_position_before = scrolling_element.scrollTop;

    navigate({ name: "config_hub" });

    expect([scroll_position_before, scrolling_element.scrollTop]).toEqual([400, 0]);
  });

  test("On boot, when no API key is stored, `determine_initial_route` decides the Technical configuration.", () => {
    expect(determine_initial_route()).toEqual({ name: "technical_config" });
  });

  test("On boot, when an API key is stored and the onboarding completion flag is not set, `determine_initial_route` decides onboarding at the saved resume step.", () => {
    write_stored_api_key(well_formed_API_key);
    save_onboarding_resume_step("meet_otis");

    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "meet_otis" });
  });

  test("On boot, when an API key is stored, the onboarding completion flag is not set and no resume step is saved, `determine_initial_route` decides onboarding at the language step.", () => {
    write_stored_api_key(well_formed_API_key);

    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  test("On boot, when an API key is stored, the onboarding completion flag is set and an active conversation is stored, `determine_initial_route` decides that conversation.", async () => {
    write_stored_api_key(well_formed_API_key);
    set_onboarding_completion_flag();
    set_active_conversation_id(await store_conversation());

    expect(determine_initial_route()).toEqual({ name: "conversation" });
  });

  test("On boot, when an API key is stored, the onboarding completion flag is set and no active conversation is stored, `determine_initial_route` decides Home.", () => {
    write_stored_api_key(well_formed_API_key);
    set_onboarding_completion_flag();

    expect(determine_initial_route()).toEqual({ name: "home" });
  });

  test("Home shows the shelf of previous conversations.", async () => {
    await store_conversation({ turns: [{ user_prompt: "first question", reply_text: "first answer" }] });
    await store_conversation();

    navigate({ name: "home" });
    await until("Home", home_is_shown);

    expect(mount_point.querySelectorAll(".home-shelf__row")).toHaveLength(2);
  });

  test("Home shows the Start new conversation button.", async () => {
    const text = current_UI_strings();

    navigate({ name: "home" });
    await until("Home", home_is_shown);

    expect(find_button(mount_point, text.home.start_new_conversation)).not.toBeNull();
  });

  test("A conversation is started or continued only from Home.", async () => {
    await store_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
    const pages_with_their_entries: Record<string, string[]> = {
      home: await routes_reachable_from({
        route: { name: "home" },
        render: (navigate_to_use) => render_home_page(mount_point, navigate_to_use),
      }),
      config_hub: await routes_reachable_from({
        route: { name: "config_hub" },
        render: (navigate_to_use) => render_config_hub_page(mount_point, navigate_to_use),
      }),
      appearance: await routes_reachable_from({
        route: { name: "appearance" },
        render: (navigate_to_use) => render_appearance_page(mount_point, navigate_to_use),
      }),
      reread_intro: await routes_reachable_from({
        route: { name: "reread_intro" },
        render: () => render_reread_intro_page(mount_point),
      }),
      backup_restore: await routes_reachable_from({
        route: { name: "backup_restore" },
        render: () => render_backup_restore_page(mount_point),
      }),
      technical_config: await routes_reachable_from({
        route: { name: "technical_config" },
        render: (navigate_to_use) => render_technical_config_page(mount_point, navigate_to_use),
      }),
    };

    const pages_leading_to_a_conversation = Object.entries(pages_with_their_entries)
      .filter(([, route_names]) => route_names.some((name) => name === "conversation_start" || name === "conversation"))
      .map(([page]) => page);
    expect(pages_leading_to_a_conversation).toEqual(["home"]);
  });

  test("The Configuration hub leads to Appearance.", () => {
    const text = current_UI_strings();
    const recorder = navigation_recorder();
    render_config_hub_page(mount_point, recorder.navigate);

    find_button(mount_point, text.config_hub.appearance)!.click();

    expect(recorder.routes).toEqual([{ name: "appearance" }]);
  });

  test("Appearance covers language, theme, visual representation, fonts and text size.", () => {
    const text = current_UI_strings();

    render_appearance_page(mount_point, navigate);

    expect(Array.from(mount_point.querySelectorAll(".appearance-rail h2"), (heading) => heading.textContent).sort()).toEqual(
      [
        text.appearance.language_heading,
        text.appearance.theme_heading,
        text.appearance.visual_representation_heading,
        text.appearance.reading_font_heading,
        text.appearance.code_font_heading,
        text.appearance.size_heading,
      ].sort(),
    );
  });

  test("The Configuration hub leads to Technical configuration.", () => {
    const text = current_UI_strings();
    const recorder = navigation_recorder();
    render_config_hub_page(mount_point, recorder.navigate);

    find_button(mount_point, text.config_hub.technical_config)!.click();

    expect(recorder.routes).toEqual([{ name: "technical_config" }]);
  });

  test("The Configuration hub leads to Backup and restore.", () => {
    const text = current_UI_strings();
    const recorder = navigation_recorder();
    render_config_hub_page(mount_point, recorder.navigate);

    find_button(mount_point, text.config_hub.backup_restore)!.click();

    expect(recorder.routes).toEqual([{ name: "backup_restore" }]);
  });

  test("The Configuration hub leads to the re-read of the welcome text.", () => {
    const text = current_UI_strings();
    const recorder = navigation_recorder();
    render_config_hub_page(mount_point, recorder.navigate);

    find_button(mount_point, text.config_hub.reread_intro)!.click();

    expect(recorder.routes).toEqual([{ name: "reread_intro" }]);
  });

  test("The Configuration hub leads to the Manual.", () => {
    const text = current_UI_strings();

    render_config_hub_page(mount_point, navigate);

    const manual_link = Array.from(mount_point.querySelectorAll("a")).find(
      (link) => link.textContent === text.config_hub.manual,
    );
    expect(manual_link?.textContent).toBe(text.config_hub.manual);
  });

  test("The Manual opens the rendered `Otis_Manual.html` in a new tab.", () => {
    render_config_hub_page(mount_point, navigate);

    const manual_link = mount_point.querySelector("a")!;

    expect({ href: manual_link.getAttribute("href"), target: manual_link.target }).toEqual({
      href: "Otis_Manual.html",
      target: "_blank",
    });
  });

  test("The Manual is the one entry that leaves the app.", () => {
    const text = current_UI_strings();

    render_config_hub_page(mount_point, navigate);

    expect(Array.from(mount_point.querySelectorAll("[href]"), (entry) => entry.textContent)).toEqual([
      text.config_hub.manual,
    ]);
  });

  test("The Configuration hub leads to the Diagnostics log.", () => {
    const text = current_UI_strings();
    render_config_hub_page(mount_point, navigate);

    find_button(mount_point, text.config_hub.diagnostics_log)!.click();

    expect(document.querySelector(".log-export-overlay")).not.toBeNull();
  });

  test("The Technical configuration shows the API key field and its connection test.", async () => {
    const text = current_UI_strings();

    render_technical_config_page(mount_point, navigate);
    await until("the API key field", technical_configuration_is_shown);

    expect({
      API_key_field: technical_configuration_is_shown(),
      connection_test: find_button(mount_point, text.technical_config.test) !== null,
    }).toEqual({ API_key_field: true, connection_test: true });
  });

  test("After a confirmed-invalid API key was removed, the Technical configuration shows the removal notice under the empty field.", async () => {
    const text = current_UI_strings();
    write_stored_api_key(well_formed_API_key);
    remove_confirmed_invalid_API_key(well_formed_API_key, unauthorised_error());

    render_technical_config_page(mount_point, navigate);
    const API_key_field = await until("the API key field", () =>
      mount_point.querySelector<HTMLTextAreaElement>("#anthropic_api_key_input"),
    );
    const notice = mount_point.querySelector("p")!;

    expect({
      field_value: API_key_field.value,
      notice: notice.textContent,
      notice_follows_field: Boolean(API_key_field.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING),
    }).toEqual({
      field_value: "",
      notice: text.technical_config.API_key_removal_notice,
      notice_follows_field: true,
    });
  });

  test("After a successful test, a Technical configuration opened without a stored API key runs the preload.", async () => {
    const recorder = navigation_recorder();

    await render_technical_configuration_and_run_the_test(recorder.navigate);
    await until("the navigation after the test", () => recorder.routes.length >= 2);

    expect(recorder.routes[0]).toEqual({ name: "preload" });
  });

  test("After a successful test, a Technical configuration opened without a stored API key enters at the initial route.", async () => {
    set_onboarding_completion_flag();
    const recorder = navigation_recorder();

    await render_technical_configuration_and_run_the_test(recorder.navigate);
    await until("the navigation after the test", () => recorder.routes.length >= 2);

    expect(recorder.routes[1]).toEqual({ name: "home" });
  });

  test("After a successful test, a Technical configuration opened with a stored API key returns to the Configuration hub.", async () => {
    write_stored_api_key(`sk-ant-${"b".repeat(101)}`);
    const recorder = navigation_recorder();

    await render_technical_configuration_and_run_the_test(recorder.navigate);
    await until("the navigation after the test", () => recorder.routes.length >= 1);
    await let_pending_work_finish();

    expect(recorder.routes).toEqual([{ name: "config_hub" }]);
  });

  test("While no personal data is stored, the Technical configuration also offers Restore a backup.", async () => {
    render_technical_config_page(mount_point, navigate);
    await until("the API key field", technical_configuration_is_shown);
    const offered_while_nothing_is_stored = restore_is_offered();

    write_language("deutsch");
    render_technical_config_page(mount_point, navigate);
    await until("the API key field", technical_configuration_is_shown);
    const offered_while_personal_data_is_stored = restore_is_offered();

    expect([offered_while_nothing_is_stored, offered_while_personal_data_is_stored]).toEqual([true, false]);
  });

  test("`is_any_personal_data_stored` looks for emptiness only.", async () => {
    const database = await open_personal_data_database();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(conversations_store_name, "readwrite");
      transaction.objectStore(conversations_store_name).put({ conversation_id: "a record that fails its validator" });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();

    expect(await is_any_personal_data_stored()).toBe(true);
  });

  test("The Technical configuration appears once `is_any_personal_data_stored` has answered.", async () => {
    navigate({ name: "technical_config" });
    const shown_before_the_answer = technical_configuration_is_shown();

    const shown_after_the_answer = await becomes(technical_configuration_is_shown);

    expect([shown_before_the_answer, shown_after_the_answer]).toEqual([false, true]);
  });

  test("When `is_any_personal_data_stored` fails, the Technical configuration is shown without the Restore a backup offer.", async () => {
    vi.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new Error("storage unavailable in the stub");
    });

    navigate({ name: "technical_config" });
    const shown = await becomes(technical_configuration_is_shown);

    expect({ shown, restore_offered: restore_is_offered() }).toEqual({ shown: true, restore_offered: false });
  });

  test("A hidden Model section opens with `Ctrl+Shift+L` on the Technical configuration.", async () => {
    navigate({ name: "technical_config" });
    await until("the API key field", technical_configuration_is_shown);
    const model_section = mount_point.querySelector<HTMLElement>(`#${model_selection_section_id}`)!;
    const hidden_before = model_section.hidden;

    document.dispatchEvent(
      new KeyboardEvent("keydown", { code: "KeyL", key: "L", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }),
    );

    expect([hidden_before, model_section.hidden]).toEqual([true, false]);
  });

  test("The Preload is a transient first-startup screen, shown after the connection test.", async () => {
    const text = current_UI_strings();
    let preload_screens_shown = 0;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement && node.classList.contains("preload-screen")) preload_screens_shown += 1;
        }
      }
    });
    observer.observe(mount_point, { childList: true });
    navigate({ name: "technical_config" });
    const API_key_field = await until("the API key field", () =>
      mount_point.querySelector<HTMLTextAreaElement>("#anthropic_api_key_input"),
    );
    type_into(API_key_field, well_formed_API_key);

    find_button(mount_point, text.technical_config.test)!.click();
    await until("the language step", () => find_button(mount_point, locale_options[0]!.endonym));
    observer.disconnect();

    expect({
      preload_screens_shown,
      preload_screen_still_shown: mount_point.querySelector(".preload-screen") !== null,
    }).toEqual({ preload_screens_shown: 1, preload_screen_still_shown: false });
  });

  test("The Preload warms the bundled fonts before the initial route is entered.", async () => {
    const events: string[] = [];
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: {
        load: async () => {
          events.push("font_loaded");
          return [];
        },
      },
    });

    await preload_then_enter((route) => events.push(`navigated:${route.name}`), { name: "home" });

    expect(events).toEqual([
      "navigated:preload",
      ...Array.from({ length: bundled_faces.length + katex_faces.length }, () => "font_loaded"),
      "navigated:home",
    ]);
  });

  test("The Preload decodes the visual representations' mugshots before the initial route is entered.", async () => {
    const events: string[] = [];
    stubbed_scene_images.preload_mugshots.mockImplementation(async () => {
      events.push("mugshots_decoded");
    });

    await preload_then_enter((route) => events.push(`navigated:${route.name}`), { name: "home" });

    expect(events).toEqual(["navigated:preload", "mugshots_decoded", "navigated:home"]);
  });
});

describe("Fixed actions and inline controls", () => {
  test("Every button is either a fixed action or an inline control.", async () => {
    set_onboarding_completion_flag();
    set_active_conversation_id(await store_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] }));
    const routes_to_inspect: Route[] = [
      { name: "home" },
      { name: "config_hub" },
      { name: "appearance" },
      { name: "backup_restore" },
      { name: "technical_config" },
      { name: "conversation_start" },
      { name: "conversation" },
    ];

    const buttons_that_are_neither: string[] = [];
    for (const route of routes_to_inspect) {
      navigate(route);
      await let_pending_work_finish();
      for (const button of document.querySelectorAll("button")) {
        if (!is_inline_control(button) && button.closest(".fixed-actions") === null) {
          buttons_that_are_neither.push(`${route_label(route)}: ${button.textContent}`);
        }
      }
    }

    expect(buttons_that_are_neither).toEqual([]);
  });

  test("A fixed action owns one fixed viewport position and appears there on every page it applies to, never in the page flow.", () => {
    const text = current_UI_strings();
    set_onboarding_completion_flag();
    const positions_by_action = new Map<string, Set<Fixed_action_position>>();
    const record_actions = (): void => {
      for (const position of fixed_action_positions) {
        for (const button of fixed_action_slot(position).querySelectorAll("button")) {
          const action = button.classList.contains("fixed-action-toggle") ? "column_width" : button.textContent!.trim();
          positions_by_action.set(action, (positions_by_action.get(action) ?? new Set()).add(position));
        }
      }
    };
    for (const route of every_route) {
      mount_route_fixed_actions(route, navigate);
      record_actions();
    }
    place_forward_step("forward step", () => {});
    record_actions();

    expect({
      positions: Object.fromEntries(Array.from(positions_by_action, ([action, positions]) => [action, Array.from(positions)])),
      slots_inside_the_page: fixed_action_positions.filter((position) => mount_point.contains(fixed_action_slot(position))),
    }).toEqual({
      positions: {
        [text.common.home]: ["top_left"],
        [text.home.configuration]: ["top_right"],
        column_width: ["bottom_left"],
        "forward step": ["bottom_right"],
      },
      slots_inside_the_page: [],
    });
  });

  test("An inline control sits in the flow of its page.", () => {
    const text = current_UI_strings();

    navigate({ name: "conversation_start" });
    const option_buttons = available_intents.map(
      (intent) => find_button(mount_point, text.conversation_start.intent_questions[intent.intent_id])!,
    );

    expect({
      in_the_page: option_buttons.filter(is_inline_control).length,
      in_a_fixed_slot: option_buttons.filter((button) => button.closest(".fixed-actions") !== null).length,
    }).toEqual({ in_the_page: available_intents.length, in_a_fixed_slot: 0 });
  });

  test("The option buttons, the shelf, the visual shelf, the flip controls, Send and Test are inline controls.", async () => {
    const text = current_UI_strings();
    set_onboarding_completion_flag();
    const conversation_id = await store_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
    const inline_controls: Record<string, boolean> = {};

    navigate({ name: "conversation_start" });
    inline_controls.option_buttons = available_intents.every((intent) =>
      is_inline_control(find_button(mount_point, text.conversation_start.intent_questions[intent.intent_id])),
    );
    inline_controls.send = is_inline_control(send_button());

    set_active_conversation_id(conversation_id);
    navigate({ name: "conversation" });
    await until("the Conversation", conversation_is_shown);
    inline_controls.visual_shelf = is_inline_control(mount_point.querySelector(".thinking-visual-shelf"));
    inline_controls.flip_controls = is_inline_control(mount_point.querySelector(".conversation-flip-controls"));

    navigate({ name: "home" });
    await until("Home", home_is_shown);
    inline_controls.shelf = is_inline_control(mount_point.querySelector(".home-shelf"));

    navigate({ name: "technical_config" });
    await until("the Technical configuration", technical_configuration_is_shown);
    inline_controls.test = is_inline_control(find_button(mount_point, text.technical_config.test));

    expect(inline_controls).toEqual({
      option_buttons: true,
      send: true,
      visual_shelf: true,
      flip_controls: true,
      shelf: true,
      test: true,
    });
  });

  test("A running thinking visual locks the document's scrolling.", async () => {
    await open_conversation();
    await start_turn_that_stays_in_flight();
    const overflow_before = document.documentElement.style.overflow;

    shelf_button_of_the_thinking_visuals().click();

    expect([overflow_before, document.documentElement.style.overflow]).toEqual(["", "hidden"]);
  });

  test("The router mounts the fixed actions before each page renders.", () => {
    navigate({ name: "onboarding", step: "appearance" });

    expect(slot_button_labels("bottom_right")).toEqual(["Continue"]);
  });

  test("A page's own actions never outlive the page.", async () => {
    await open_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
    const page_actions_while_on_the_page = fixed_action_positions.flatMap((position) =>
      slot_button_labels(position).filter((label) => label === "Sort conversation"),
    );

    navigate({ name: "config_hub" });

    expect({
      page_actions_while_on_the_page,
      sort_actions_after_leaving: slot_button_labels("top_right"),
      reveal_actions_after_leaving: fixed_action_slot("bottom_centre").children.length,
    }).toEqual({
      page_actions_while_on_the_page: ["Sort conversation"],
      sort_actions_after_leaving: [],
      reveal_actions_after_leaving: 0,
    });
  });

  test("The Home action is at the top-left.", () => {
    const text = current_UI_strings();

    mount_route_fixed_actions({ name: "config_hub" }, navigate);

    expect(slot_button_labels("top_left")).toEqual([text.common.home]);
  });

  test("The Home action is on every page except Home, onboarding and preload.", () => {
    const text = current_UI_strings();
    set_onboarding_completion_flag();

    const routes_with_the_home_action = every_route
      .filter((route) => {
        mount_route_fixed_actions(route, navigate);
        return slot_button_labels("top_left").includes(text.common.home);
      })
      .map(route_label);

    expect(routes_with_the_home_action).toEqual([
      "technical_config",
      "config_hub",
      "appearance",
      "reread_intro",
      "backup_restore",
      "conversation_start",
      "conversation",
    ]);
  });

  test("On the Technical configuration, the Home action is shown only while the onboarding completion flag is set.", () => {
    const text = current_UI_strings();

    mount_route_fixed_actions({ name: "technical_config" }, navigate);
    const without_the_flag = slot_button_labels("top_left");
    set_onboarding_completion_flag();
    mount_route_fixed_actions({ name: "technical_config" }, navigate);
    const with_the_flag = slot_button_labels("top_left");

    expect({ without_the_flag, with_the_flag }).toEqual({ without_the_flag: [], with_the_flag: [text.common.home] });
  });

  test("A person inside onboarding reaches Home only through the meeting's forward step.", async () => {
    const steps_with_a_home_action = every_route
      .filter((route) => route.name === "onboarding")
      .filter((route) => {
        mount_route_fixed_actions(route, navigate);
        return slot_button_labels("top_left").length > 0;
      })
      .map(route_label);
    await commit_wrapped_meeting();
    const recorder = navigation_recorder();
    render_onboarding_step(mount_point, recorder.navigate, "meet_otis");
    const forward_step = await until("the forward step", () => {
      const button = forward_step_button();
      return button !== null && !button.hidden ? button : null;
    });

    forward_step.click();

    expect({ steps_with_a_home_action, routes_of_the_forward_step: recorder.routes }).toEqual({
      steps_with_a_home_action: [],
      routes_of_the_forward_step: [{ name: "home" }],
    });
  });

  test("From Conversation start and the Conversation, the Home action also clears the active conversation's id.", async () => {
    await start_a_new_conversation_with_a_draft("a draft");
    fixed_action_slot("top_left").querySelector("button")!.click();
    await until("Home", home_is_shown);
    const active_id_after_conversation_start = read_active_conversation_id();

    await open_conversation();
    fixed_action_slot("top_left").querySelector("button")!.click();
    await until("Home", home_is_shown);

    expect([active_id_after_conversation_start, read_active_conversation_id()]).toEqual([null, null]);
  });

  test("When the Home action clears the active conversation's id, the unsent prompt stays with its conversation.", async () => {
    const conversation_id = await start_a_new_conversation_with_a_draft("a draft that stays");
    vi.advanceTimersByTime(1000);

    fixed_action_slot("top_left").querySelector("button")!.click();
    await until("Home", home_is_shown);

    expect({
      active_id: read_active_conversation_id(),
      unsent_prompt: read_unsent_prompt(conversation_id),
    }).toEqual({ active_id: null, unsent_prompt: "a draft that stays" });
  });

  test("The Configuration action is at the top-right.", () => {
    const text = current_UI_strings();

    mount_route_fixed_actions({ name: "home" }, navigate);

    expect(slot_button_labels("top_right")).toEqual([text.home.configuration]);
  });

  test("The Configuration action is on Home and on the configuration sub-pages.", () => {
    const text = current_UI_strings();
    set_onboarding_completion_flag();

    const routes_with_the_configuration_action = every_route
      .filter((route) => {
        mount_route_fixed_actions(route, navigate);
        return slot_button_labels("top_right").includes(text.home.configuration);
      })
      .map(route_label);

    expect(routes_with_the_configuration_action).toEqual([
      "technical_config",
      "home",
      "appearance",
      "reread_intro",
      "backup_restore",
    ]);
  });

  test("The Configuration action is never on the Configuration hub itself.", () => {
    mount_route_fixed_actions({ name: "config_hub" }, navigate);

    expect(slot_button_labels("top_right")).toEqual([]);
  });

  test("On the Technical configuration, the Configuration action is shown under the same condition as the Home action.", () => {
    const text = current_UI_strings();

    mount_route_fixed_actions({ name: "technical_config" }, navigate);
    const without_the_flag = { home: slot_button_labels("top_left"), configuration: slot_button_labels("top_right") };
    set_onboarding_completion_flag();
    mount_route_fixed_actions({ name: "technical_config" }, navigate);
    const with_the_flag = { home: slot_button_labels("top_left"), configuration: slot_button_labels("top_right") };

    expect({ without_the_flag, with_the_flag }).toEqual({
      without_the_flag: { home: [], configuration: [] },
      with_the_flag: { home: [text.common.home], configuration: [text.home.configuration] },
    });
  });

  test("On the Conversation, the top-right corner holds Sort conversation instead, appended by the page.", async () => {
    mount_route_fixed_actions({ name: "conversation" }, navigate);
    const top_right_before_the_page = slot_button_labels("top_right");

    await open_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });

    expect({ top_right_before_the_page, top_right_with_the_page: slot_button_labels("top_right") }).toEqual({
      top_right_before_the_page: [],
      top_right_with_the_page: ["Sort conversation"],
    });
  });

  test("Sort conversation is shown while no turn is in flight, no reply waits behind Show me, and at least one complete turn exists.", async () => {
    const complete_turn = { user_prompt: "question", reply_text: "answer" };
    const hidden_flags: Record<string, boolean> = {};

    await open_conversation({ turns: [complete_turn] });
    hidden_flags.idle_with_a_complete_turn = Boolean(sort_button().hidden);

    await open_conversation();
    hidden_flags.idle_without_a_complete_turn = Boolean(sort_button().hidden);

    await open_conversation({ turns: [complete_turn] });
    await start_turn_that_stays_in_flight();
    hidden_flags.thinking = Boolean(sort_button().hidden);

    await open_conversation_in_the_ready_state();
    hidden_flags.ready = Boolean(sort_button().hidden);

    await open_conversation_in_the_failed_state({ turns: [complete_turn] });
    hidden_flags.failed_with_a_complete_turn = Boolean(sort_button().hidden);

    expect(hidden_flags).toEqual({
      idle_with_a_complete_turn: false,
      idle_without_a_complete_turn: true,
      thinking: true,
      ready: true,
      failed_with_a_complete_turn: false,
    });
  });

  test("The forward step is at the bottom-right.", () => {
    navigate({ name: "onboarding", step: "appearance" });

    expect(slot_button_labels("bottom_right")).toEqual(["Continue"]);
  });

  test("The forward step is the one action that moves the current page on.", () => {
    const first_step = vi.fn();
    const second_step = vi.fn();

    place_forward_step("First", first_step);
    place_forward_step("Second", second_step);
    forward_step_button()!.click();

    expect({
      labels: slot_button_labels("bottom_right"),
      first_step_calls: first_step.mock.calls.length,
      second_step_calls: second_step.mock.calls.length,
    }).toEqual({ labels: ["Second"], first_step_calls: 0, second_step_calls: 1 });
  });

  test("The forward step is labelled per page (Continue, Take a seat).", async () => {
    navigate({ name: "onboarding", step: "appearance" });
    const label_on_the_appearance_step = forward_step_button()!.textContent;

    navigate({ name: "onboarding", step: "welcome" });
    await until("the forward step of the welcome", forward_step_button);

    expect([label_on_the_appearance_step, forward_step_button()!.textContent]).toEqual(["Continue", "Take a seat"]);
  });

  test("The forward step is placed through `place_forward_step`.", () => {
    const placed_button = place_forward_step("A label", () => {});
    const placed_through_the_function = {
      is_in_the_slot: fixed_action_slot("bottom_right").contains(placed_button),
      carries_the_class: placed_button.classList.contains("fixed-action-forward-step"),
    };

    navigate({ name: "onboarding", step: "appearance" });

    expect({
      placed_through_the_function,
      page_forward_step_carries_the_class: forward_step_button()!.classList.contains("fixed-action-forward-step"),
      page_forward_step_label: forward_step_button()!.textContent,
    }).toEqual({
      placed_through_the_function: { is_in_the_slot: true, carries_the_class: true },
      page_forward_step_carries_the_class: true,
      page_forward_step_label: "Continue",
    });
  });

  test("Show me is at the bottom-centre, with the state line above it.", async () => {
    await open_conversation();

    expect({
      children_in_order: Array.from(fixed_action_slot("bottom_centre").children, (child) => `${child.tagName}.${child.className}`),
      show_me_label: reveal_button().textContent,
    }).toEqual({
      children_in_order: ["P.fixed-action-state-line", "BUTTON.fixed-action-reveal"],
      show_me_label: "Show me",
    });
  });

  test("Show me is on the Conversation while a turn is thinking or ready.", async () => {
    const group_is_shown = (): boolean => !state_line().hidden || !reveal_button().hidden;
    await open_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
    const shown_while_idle = group_is_shown();
    const outcome = await start_turn_that_stays_in_flight();
    const shown_while_thinking = group_is_shown();
    outcome.resolve(reply_ready_outcome("the reply"));
    await until("the ready state", () => waiting_kind() === "ready");

    expect({ shown_while_idle, shown_while_thinking, shown_while_ready: group_is_shown(), show_me_while_ready: !reveal_button().hidden }).toEqual({
      shown_while_idle: false,
      shown_while_thinking: true,
      shown_while_ready: true,
      show_me_while_ready: true,
    });
  });

  test("Wide / Narrow, the column-width toggle, is at the bottom-left on Conversation start and the Conversation.", () => {
    const routes_with_the_toggle = every_route
      .filter((route) => {
        mount_route_fixed_actions(route, navigate);
        return fixed_action_slot("bottom_left").querySelector("button") !== null;
      })
      .map(route_label);

    expect(routes_with_the_toggle).toEqual(["conversation_start", "conversation"]);
  });

  test("Home and Appearance are fixed page layouts.", () => {
    write_wide_column(true);
    const layout_of = (route: Route): { page_layout_class: string; wide_attribute_on_the_root: boolean } => {
      navigate(route);
      return {
        page_layout_class: mount_point.classList.contains("app-home") ? "app-home" : mount_point.classList.contains("app-wide") ? "app-wide" : "none",
        wide_attribute_on_the_root: document.documentElement.hasAttribute("data-wide-column"),
      };
    };

    expect({ home: layout_of({ name: "home" }), appearance: layout_of({ name: "appearance" }) }).toEqual({
      home: { page_layout_class: "app-home", wide_attribute_on_the_root: false },
      appearance: { page_layout_class: "app-wide", wide_attribute_on_the_root: false },
    });
  });

  test("The conversation pages follow the preference.", async () => {
    set_active_conversation_id(await store_conversation());
    const wide_attribute_on = (route: Route): boolean => {
      navigate(route);
      return document.documentElement.hasAttribute("data-wide-column");
    };

    write_wide_column(true);
    const while_wide = [wide_attribute_on({ name: "conversation_start" }), wide_attribute_on({ name: "conversation" })];
    write_wide_column(false);
    const while_narrow = [wide_attribute_on({ name: "conversation_start" }), wide_attribute_on({ name: "conversation" })];

    expect({ while_wide, while_narrow }).toEqual({ while_wide: [true, true], while_narrow: [false, false] });
  });
});

describe("The prompt box", () => {
  test("The prompt box holds the unsent prompt and Send.", async () => {
    const text = current_UI_strings();
    const conversation_id = await store_conversation();
    save_unsent_prompt(conversation_id, "a kept draft");

    const fixture = mount_prompt_box(await resumed_session_of(conversation_id));

    expect({ prompt: fixture.textarea.value, send_button_label: fixture.send_button.textContent }).toEqual({
      prompt: "a kept draft",
      send_button_label: text.prompt_box.send,
    });
  });

  test("On Send, the prompt box starts the turn.", async () => {
    write_stored_api_key(well_formed_API_key);
    const fixture = mount_prompt_box(begin_new_conversation_session(available_intents[0]!));
    type_into(fixture.textarea, "hello Otis");

    fixture.send_button.click();
    await until("the turn request", () => stubbed_seam.run_otis_tool_turn.mock.calls.length > 0);

    expect(turn_request().messages.at(-1)).toEqual({ role: "user", content: "hello Otis" });
  });

  test("The prompt box takes PDF files for the next prompt, through Attach PDF.", () => {
    const text = current_UI_strings();
    const fixture = mount_prompt_box(null);
    let picker_openings = 0;
    fixture.attach_input.addEventListener("click", () => {
      picker_openings += 1;
    });

    fixture.attach_button.click();

    expect({
      label: fixture.attach_button.textContent,
      picker_openings,
      accepts_pdf: fixture.attach_input.accept.includes("pdf"),
      accepts_several_files: fixture.attach_input.multiple,
    }).toEqual({ label: text.prompt_box.attach_pdf, picker_openings: 1, accepts_pdf: true, accepts_several_files: true });
  });

  test("The chosen files are listed above the actions row.", () => {
    const fixture = mount_prompt_box(null);

    choose_files(fixture.attach_input, [new File(["a"], "first.pdf"), new File(["b"], "second.pdf")]);

    expect({
      names: listed_file_names(fixture),
      list_is_above_the_actions_row: Boolean(
        fixture.documents_list.compareDocumentPosition(fixture.actions_row) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    }).toEqual({ names: ["first.pdf", "second.pdf"], list_is_above_the_actions_row: true });
  });

  test("Each listed file is removable.", () => {
    const fixture = mount_prompt_box(null);
    choose_files(fixture.attach_input, [new File(["a"], "first.pdf"), new File(["b"], "second.pdf")]);

    fixture.documents_list.querySelector<HTMLButtonElement>(".prompt-box-document-remove")!.click();

    expect(listed_file_names(fixture)).toEqual(["second.pdf"]);
  });

  test("The chosen files are kept in memory only.", async () => {
    const conversation_id = await store_conversation();
    const session = await resumed_session_of(conversation_id);
    const first_box = mount_prompt_box(session);
    type_into(first_box.textarea, "a draft");
    choose_files(first_box.attach_input, [new File(["a"], "first.pdf")]);
    window.dispatchEvent(new Event("pagehide"));

    const box_after_a_reload = mount_prompt_box(session);

    expect({
      draft: box_after_a_reload.textarea.value,
      listed_files: listed_file_names(box_after_a_reload),
      file_name_in_the_local_storage: JSON.stringify({ ...localStorage }).includes("first.pdf"),
    }).toEqual({ draft: "a draft", listed_files: [], file_name_in_the_local_storage: false });
  });

  test("The chosen files are cleared when the turn starts.", async () => {
    write_stored_api_key(well_formed_API_key);
    const fixture = mount_prompt_box(begin_new_conversation_session(available_intents[0]!));
    type_into(fixture.textarea, "a prompt with a file");
    choose_files(fixture.attach_input, [new File(["a"], "first.pdf")]);

    fixture.send_button.click();
    await until("the turn start", () => fixture.turns_started.count > 0);

    expect({ listed_files: listed_file_names(fixture), list_hidden: fixture.documents_list.hidden }).toEqual({
      listed_files: [],
      list_hidden: true,
    });
  });

  test("At Send, each chosen file is read as base64.", async () => {
    write_stored_api_key(well_formed_API_key);
    const fixture = mount_prompt_box(begin_new_conversation_session(available_intents[0]!));
    type_into(fixture.textarea, "a prompt with files");
    choose_files(fixture.attach_input, [
      new File(["first file content"], "first.pdf", { type: "application/pdf" }),
      new File(["second file content"], "second.pdf", { type: "application/pdf" }),
    ]);

    fixture.send_button.click();
    await until("the turn request", () => stubbed_seam.run_otis_tool_turn.mock.calls.length > 0);

    expect(document_blocks_of_the_last_message(turn_request()).map((block) => block.data)).toEqual([
      btoa("first file content"),
      btoa("second file content"),
    ]);
  });

  test("At Send, each chosen file is handed to the turn as a `Prompt_document`.", async () => {
    write_stored_api_key(well_formed_API_key);
    const fixture = mount_prompt_box(begin_new_conversation_session(available_intents[0]!));
    type_into(fixture.textarea, "a prompt with files");
    choose_files(fixture.attach_input, [
      new File(["a"], "first.pdf", { type: "application/pdf" }),
      new File(["b"], "second.pdf", { type: "application/pdf" }),
    ]);

    fixture.send_button.click();
    await until("the turn request", () => stubbed_seam.run_otis_tool_turn.mock.calls.length > 0);

    expect(document_blocks_of_the_last_message(turn_request())).toEqual([
      { title: "first.pdf", data: btoa("a") },
      { title: "second.pdf", data: btoa("b") },
    ]);
  });

  test("When a chosen file cannot be read, the text and the list are left as they were.", async () => {
    write_stored_api_key(well_formed_API_key);
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) {
      this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>);
    });
    const fixture = mount_prompt_box(begin_new_conversation_session(available_intents[0]!));
    type_into(fixture.textarea, "a prompt to keep");
    choose_files(fixture.attach_input, [new File(["a"], "unreadable.pdf")]);

    fixture.send_button.click();
    await until("the line that says so", () => fixture.status_line.textContent);

    expect({
      text: fixture.textarea.value,
      listed_files: listed_file_names(fixture),
      turn_requests: stubbed_seam.run_otis_tool_turn.mock.calls.length,
    }).toEqual({ text: "a prompt to keep", listed_files: ["unreadable.pdf"], turn_requests: 0 });
  });

  test("When a chosen file cannot be read, a line saying so is shown.", async () => {
    const text = current_UI_strings();
    write_stored_api_key(well_formed_API_key);
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) {
      this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>);
    });
    const fixture = mount_prompt_box(begin_new_conversation_session(available_intents[0]!));
    type_into(fixture.textarea, "a prompt to keep");
    choose_files(fixture.attach_input, [new File(["a"], "unreadable.pdf")]);

    fixture.send_button.click();
    await until("the line that says so", () => fixture.status_line.textContent);

    expect(fixture.status_line.textContent).toBe(text.prompt_box.document_read_failed);
  });

  test("Send is disabled while the textarea holds only whitespace (`send_button_disabled`).", () => {
    const fixture = mount_prompt_box(null);

    type_into(fixture.textarea, "a prompt");
    const disabled_with_text = fixture.send_button.disabled;
    type_into(fixture.textarea, " \n\t ");

    expect({ disabled_with_text, disabled_with_only_whitespace: fixture.send_button.disabled }).toEqual({
      disabled_with_text: false,
      disabled_with_only_whitespace: true,
    });
  });

  test("Send is disabled while a send runs (`send_button_disabled`).", async () => {
    write_stored_api_key(well_formed_API_key);
    const persisting = create_deferred<void>();
    const session: Conversation_session = {
      get_intent: () => available_intents[0]!,
      get_conversation_id: () => "conversation of the session stub",
      set_intent: async () => {},
      persist_if_needed: () => persisting.promise,
    };
    const fixture = mount_prompt_box(session);
    type_into(fixture.textarea, "a prompt");

    fixture.send_button.click();
    await let_pending_work_finish();
    const disabled_while_the_send_runs = fixture.send_button.disabled;
    persisting.resolve();
    await until("the end of the send", () => fixture.turns_started.count > 0);

    expect({ disabled_while_the_send_runs, disabled_after_the_send: fixture.send_button.disabled }).toEqual({
      disabled_while_the_send_runs: true,
      disabled_after_the_send: false,
    });
  });

  test("meet-Otis's Send shares the rule `send_button_disabled`.", async () => {
    const text = current_UI_strings();
    write_stored_api_key(well_formed_API_key);
    navigate({ name: "onboarding", step: "meet_otis" });
    await until("the meeting", () => page_heading_text() === text.onboarding.meet_otis.page_heading);
    const meeting_send_button = require_element(find_button(mount_point, text.prompt_box.send), "Send button");
    const meeting_textarea = require_element(mount_point.querySelector("textarea"), "textarea");
    const disabled_when_empty = meeting_send_button.disabled;
    type_into(meeting_textarea, "a message");
    const disabled_with_text = meeting_send_button.disabled;
    type_into(meeting_textarea, "   ");
    const disabled_with_only_whitespace = meeting_send_button.disabled;
    const answering = create_deferred<Otis_reply_outcome>();
    stubbed_seam.run_otis_tool_turn.mockImplementation(() => answering.promise);
    type_into(meeting_textarea, "a message");

    meeting_send_button.click();
    const disabled_while_a_turn_is_in_flight = meeting_send_button.disabled;
    answering.resolve(provider_failure_outcome);
    await let_pending_work_finish();

    expect([disabled_when_empty, disabled_with_text, disabled_with_only_whitespace, disabled_while_a_turn_is_in_flight]).toEqual([
      true,
      false,
      true,
      true,
    ]);
  });

  test("The submit shortcut skips a disabled Send.", () => {
    const fixture = mount_prompt_box(null);
    let send_clicks = 0;
    fixture.send_button.addEventListener("click", () => {
      send_clicks += 1;
    });
    type_into(fixture.textarea, "   ");

    const shortcut = press_ctrl_enter_on(fixture.textarea);

    expect({ shortcut_handled: shortcut.defaultPrevented, send_clicks }).toEqual({
      shortcut_handled: false,
      send_clicks: 0,
    });
  });

  test("Ctrl+Enter outside a text field presses the page's send button while it is visible and enabled and no dialog is open.", () => {
    const fixture = mount_prompt_box(null);
    let send_presses = 0;
    fixture.send_button.addEventListener("click", () => {
      send_presses += 1;
    });
    const presses_caused_by_ctrl_enter = (): number => {
      const presses_before = send_presses;
      press_ctrl_enter_on(document.body);
      return send_presses - presses_before;
    };

    type_into(fixture.textarea, "a prompt");
    const while_visible_and_enabled = presses_caused_by_ctrl_enter();
    fixture.box.container.hidden = true;
    const while_hidden = presses_caused_by_ctrl_enter();
    fixture.box.container.hidden = false;
    type_into(fixture.textarea, " ");
    const while_disabled = presses_caused_by_ctrl_enter();
    type_into(fixture.textarea, "a prompt");
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    const while_a_dialog_is_open = presses_caused_by_ctrl_enter();

    expect([while_visible_and_enabled, while_hidden, while_disabled, while_a_dialog_is_open]).toEqual([1, 0, 0, 0]);
  });

  test("The page's send button, the prompt box's or meet-Otis's, is marked `data-send-shortcut`.", async () => {
    const text = current_UI_strings();
    const fixture = mount_prompt_box(null);
    const prompt_box_send_is_marked = fixture.send_button.hasAttribute("data-send-shortcut");

    navigate({ name: "onboarding", step: "meet_otis" });
    await until("the meeting", () => page_heading_text() === text.onboarding.meet_otis.page_heading);
    const meeting_send_button = require_element(find_button(mount_point, text.prompt_box.send), "Send button");

    expect([prompt_box_send_is_marked, meeting_send_button.hasAttribute("data-send-shortcut")]).toEqual([true, true]);
  });

  test("A focused text field keeps its own Ctrl+Enter.", () => {
    const fixture = mount_prompt_box(null);
    let send_presses = 0;
    fixture.send_button.addEventListener("click", () => {
      send_presses += 1;
    });
    type_into(fixture.textarea, "a prompt");
    fixture.textarea.focus();

    const shortcut = press_ctrl_enter_on(fixture.textarea);

    expect({ shortcut_handled: shortcut.defaultPrevented, send_presses }).toEqual({
      shortcut_handled: true,
      send_presses: 1,
    });
  });
});

describe("Conversation start", () => {
  test("The intent buttons are shown with none selected.", () => {
    navigate({ name: "conversation_start" });

    const option_buttons = available_intents.map((intent) => find_button(mount_point, intent_button_label(intent)));

    expect({
      shown: option_buttons.filter((button) => button !== null && button.closest("[hidden]") === null).length,
      selected: option_buttons.filter((button) => button?.classList.contains("selected")).length,
    }).toEqual({ shown: available_intents.length, selected: 0 });
  });

  test("The prompt box is hidden until an intent button is clicked.", () => {
    navigate({ name: "conversation_start" });

    expect(require_element(mount_point.querySelector<HTMLElement>(".prompt-box"), "prompt box").hidden).toBe(true);
  });

  test("Clicking an intent button creates a new conversation in memory with the intent set, and the click itself persists nothing.", async () => {
    const chosen_intent = available_intents[2]!;
    navigate({ name: "conversation_start" });

    find_button(mount_point, intent_button_label(chosen_intent))!.click();
    await let_pending_work_finish();
    const stored_after_the_click = await read_all_conversations();
    const active_id_after_the_click = read_active_conversation_id();
    type_into(prompt_textarea(), "the first words");
    await until_async("the stored conversation", async () => (await read_all_conversations()).length > 0);

    expect({
      stored_after_the_click: stored_after_the_click.length,
      active_id_after_the_click,
      intent_stored_with_the_first_input: (await read_all_conversations())[0]?.intent_id,
    }).toEqual({
      stored_after_the_click: 0,
      active_id_after_the_click: null,
      intent_stored_with_the_first_input: chosen_intent.intent_id,
    });
  });

  test("Clicking an intent button reveals the prompt box.", () => {
    navigate({ name: "conversation_start" });

    find_button(mount_point, intent_button_label(available_intents[0]!))!.click();

    expect(require_element(mount_point.querySelector<HTMLElement>(".prompt-box"), "prompt box").hidden).toBe(false);
  });

  test("Clicking an intent button focuses the prompt box.", () => {
    navigate({ name: "conversation_start" });

    find_button(mount_point, intent_button_label(available_intents[0]!))!.click();

    expect(document.activeElement).toBe(prompt_textarea());
  });

  test("Clicking another intent button switches the intent.", async () => {
    const first_intent = available_intents[0]!;
    const other_intent = available_intents[1]!;
    navigate({ name: "conversation_start" });
    find_button(mount_point, intent_button_label(first_intent))!.click();

    find_button(mount_point, intent_button_label(other_intent))!.click();
    type_into(prompt_textarea(), "the first words");
    await until_async("the stored conversation", async () => (await read_all_conversations()).length > 0);

    expect({
      selected_buttons: available_intents
        .filter((intent) => find_button(mount_point, intent_button_label(intent))!.classList.contains("selected"))
        .map((intent) => intent.intent_id),
      stored_intent: (await read_all_conversations())[0]?.intent_id,
    }).toEqual({ selected_buttons: [other_intent.intent_id], stored_intent: other_intent.intent_id });
  });

  test("The first non-whitespace input persists the conversation.", async () => {
    navigate({ name: "conversation_start" });
    find_button(mount_point, intent_button_label(available_intents[0]!))!.click();

    type_into(prompt_textarea(), "  \n ");
    await let_pending_work_finish();
    const stored_after_whitespace = (await read_all_conversations()).length;
    type_into(prompt_textarea(), "the first words");
    await until_async("the stored conversation", async () => (await read_all_conversations()).length > 0);

    expect([stored_after_whitespace, (await read_all_conversations()).length]).toEqual([0, 1]);
  });

  test("The first non-whitespace input sets the active conversation's id.", async () => {
    navigate({ name: "conversation_start" });
    find_button(mount_point, intent_button_label(available_intents[0]!))!.click();

    type_into(prompt_textarea(), "the first words");
    await until("the active conversation", () => read_active_conversation_id());

    expect(read_active_conversation_id()).toBe((await read_all_conversations())[0]?.conversation_id);
  });

  test("A half-written new conversation is on the shelf.", async () => {
    const intent = available_intents[0]!;
    await start_a_new_conversation_with_a_draft("the first words", intent);
    await let_pending_work_finish();

    navigate({ name: "home" });
    await until("Home", home_is_shown);

    expect(Array.from(mount_point.querySelectorAll(".home-shelf__title"), (title) => title.textContent)).toEqual([
      intent_button_label(intent),
    ]);
  });

  test("A reload opens a half-written new conversation with its unsent prompt.", async () => {
    write_stored_api_key(well_formed_API_key);
    set_onboarding_completion_flag();
    await start_a_new_conversation_with_a_draft("words written before the reload");
    window.dispatchEvent(new Event("pagehide"));

    mount_point.replaceChildren();
    const route_after_the_reload = determine_initial_route();
    navigate(route_after_the_reload);
    await until("the Conversation", conversation_is_shown);

    expect({ route: route_after_the_reload, prompt: prompt_textarea().value }).toEqual({
      route: { name: "conversation" },
      prompt: "words written before the reload",
    });
  });

  test("From the first non-whitespace input on, a switch of intent updates the stored conversation.", async () => {
    const other_intent = available_intents[3]!;
    await start_a_new_conversation_with_a_draft("the first words");

    find_button(mount_point, intent_button_label(other_intent))!.click();
    await until_async("the updated intent", async () => (await read_all_conversations())[0]?.intent_id === other_intent.intent_id);

    expect((await read_all_conversations())[0]?.intent_id).toBe(other_intent.intent_id);
  });

  test("On Send, the page hands over to the Conversation.", async () => {
    write_stored_api_key(well_formed_API_key);
    await start_a_new_conversation_with_a_draft("a question");

    send_button().click();

    expect(await becomes(conversation_is_shown)).toBe(true);
  });

  test("The Conversation finds the running turn in the registry.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(() => new Promise(() => {}));
    await start_a_new_conversation_with_a_draft("a question");

    send_button().click();
    await until("the Conversation", conversation_is_shown);

    expect(await becomes(() => waiting_kind() === "thinking")).toBe(true);
  });

  test("The prompt box is hidden and revealed whole, and its textarea is never toggled `disabled`.", async () => {
    const snapshot = (): { container_hidden: boolean; textarea_hidden: boolean; textarea_disabled: boolean } => ({
      container_hidden: Boolean(require_element(mount_point.querySelector<HTMLElement>(".prompt-box"), "prompt box").hidden),
      textarea_hidden: Boolean(prompt_textarea().hidden),
      textarea_disabled: prompt_textarea().disabled,
    });
    navigate({ name: "conversation_start" });
    const before_an_intent_is_clicked = snapshot();
    find_button(mount_point, intent_button_label(available_intents[0]!))!.click();
    const after_an_intent_is_clicked = snapshot();

    await open_conversation();
    await start_turn_that_stays_in_flight();

    expect({ before_an_intent_is_clicked, after_an_intent_is_clicked, while_the_turn_is_in_flight: snapshot() }).toEqual({
      before_an_intent_is_clicked: { container_hidden: true, textarea_hidden: false, textarea_disabled: false },
      after_an_intent_is_clicked: { container_hidden: false, textarea_hidden: false, textarea_disabled: false },
      while_the_turn_is_in_flight: { container_hidden: true, textarea_hidden: false, textarea_disabled: false },
    });
  });
});

describe("Turn lifecycle", () => {
  test("When a button is clicked and the field is active, the turn starts in `typing`.", async () => {
    navigate({ name: "conversation_start" });
    find_button(mount_point, intent_button_label(available_intents[0]!))!.click();
    const field_is_active = document.activeElement === prompt_textarea();

    type_into(prompt_textarea(), "first words");
    const conversation_id = await until("the active conversation", () => read_active_conversation_id());

    expect({ field_is_active, unsent_prompt_saved: read_unsent_prompt(conversation_id) }).toEqual({
      field_is_active: true,
      unsent_prompt_saved: null,
    });
  });

  test("After 1s idle, the turn moves from `typing` to `unsent_prompt_saved`.", async () => {
    const conversation_id = await start_a_new_conversation_with_a_draft("some words");

    vi.advanceTimersByTime(999);
    const just_before_the_idle_second = read_unsent_prompt(conversation_id);
    vi.advanceTimersByTime(1);

    expect([just_before_the_idle_second, read_unsent_prompt(conversation_id)]).toEqual([null, "some words"]);
  });

  test("On `pagehide`, the turn moves from `typing` to `unsent_prompt_saved`.", async () => {
    const conversation_id = await start_a_new_conversation_with_a_draft("some words");
    const before_pagehide = read_unsent_prompt(conversation_id);

    window.dispatchEvent(new Event("pagehide"));

    expect([before_pagehide, read_unsent_prompt(conversation_id)]).toEqual([null, "some words"]);
  });

  test("When the person keeps typing, the turn moves from `unsent_prompt_saved` to `typing`.", async () => {
    const conversation_id = await start_a_new_conversation_with_a_draft("first words");
    vi.advanceTimersByTime(1000);

    type_into(prompt_textarea(), "first words and more");
    const saved_text_right_after_typing = read_unsent_prompt(conversation_id);
    window.dispatchEvent(new Event("pagehide"));

    expect([saved_text_right_after_typing, read_unsent_prompt(conversation_id)]).toEqual([
      "first words",
      "first words and more",
    ]);
  });

  test("On Send, the turn moves from `typing` to `in_flight`.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(() => new Promise(() => {}));
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");
    const unsent_prompt_before_send = read_unsent_prompt(conversation_id);

    send_button().click();
    await until("the turn in flight", () => registered_conversation_turn(conversation_id));

    expect({
      unsent_prompt_before_send,
      in_flight: registered_conversation_turn(conversation_id)?.settled === false,
    }).toEqual({ unsent_prompt_before_send: null, in_flight: true });
  });

  test("On Send, the turn moves from `unsent_prompt_saved` to `in_flight`.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(() => new Promise(() => {}));
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");
    vi.advanceTimersByTime(1000);
    const unsent_prompt_before_send = read_unsent_prompt(conversation_id);

    send_button().click();
    await until("the turn in flight", () => registered_conversation_turn(conversation_id));

    expect({
      unsent_prompt_before_send,
      in_flight: registered_conversation_turn(conversation_id)?.settled === false,
    }).toEqual({ unsent_prompt_before_send: "a prompt", in_flight: true });
  });

  test("On a failure, the turn moves from `in_flight` to `unsent_prompt_saved`.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(async () => provider_failure_outcome);
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");

    send_button().click();
    await until("the failure", () => waiting_kind() === "failed");

    expect({
      unsent_prompt: read_unsent_prompt(conversation_id),
      stored_turns: (await read_conversation_by_id(conversation_id))!.turns.length,
    }).toEqual({ unsent_prompt: "a prompt", stored_turns: 0 });
  });

  test("On a reload, the turn moves from `in_flight` to `unsent_prompt_saved`.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(() => new Promise(() => {}));
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");
    send_button().click();
    await until("the turn in flight", () => registered_conversation_turn(conversation_id));

    vi.resetModules();
    const registry_after_the_reload = await import("@src/otis/conversation_turn");

    expect({
      registry_entry: registry_after_the_reload.registered_conversation_turn(conversation_id),
      unsent_prompt: read_unsent_prompt(conversation_id),
      stored_turns: (await read_conversation_by_id(conversation_id))!.turns.length,
    }).toEqual({ registry_entry: null, unsent_prompt: "a prompt", stored_turns: 0 });
  });

  test("On the reply, the turn moves from `in_flight` to `ready_to_reveal`.", async () => {
    write_stored_api_key(well_formed_API_key);
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");

    send_button().click();
    await until("the ready state", () => waiting_kind() === "ready");

    expect((await read_conversation_by_id(conversation_id))!.turns.map((turn) => turn.turn_status)).toEqual([
      "ready_to_reveal",
    ]);
  });

  test("On the reply, the turn and the staged writes are committed.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(async (...turn_arguments) => {
      await turn_arguments[2]({
        type: "tool_use",
        id: "tool_use_of_the_stub",
        name: person_information_write_tool_name,
        input: { full_content: "what the turn noticed" },
      } as Tool_use_block);
      return reply_ready_outcome("the reply");
    });
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");

    send_button().click();
    await until("the ready state", () => waiting_kind() === "ready");

    expect({
      stored_turns: (await read_conversation_by_id(conversation_id))!.turns.length,
      person_information: await read_person_information(),
    }).toEqual({ stored_turns: 1, person_information: "what the turn noticed" });
  });

  test("On the reply, the unsent prompt is removed.", async () => {
    write_stored_api_key(well_formed_API_key);
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");

    send_button().click();
    await until("the ready state", () => waiting_kind() === "ready");

    expect(read_unsent_prompt(conversation_id)).toBeNull();
  });

  test("When the person clicks \"Show me\", the turn moves from `ready_to_reveal` to `complete`.", async () => {
    const conversation_id = await open_conversation_in_the_ready_state();

    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");

    expect((await read_conversation_by_id(conversation_id))!.turns.at(-1)?.turn_status).toBe("complete");
  });

  test("The unsent prompt belongs to its conversation.", async () => {
    const first_conversation_id = await store_conversation();
    const second_conversation_id = await store_conversation();
    const first_box = mount_prompt_box(await resumed_session_of(first_conversation_id));
    type_into(first_box.textarea, "belongs to the first conversation");
    vi.advanceTimersByTime(1000);

    const second_box = mount_prompt_box(await resumed_session_of(second_conversation_id));

    expect({
      stored_for_the_first: read_unsent_prompt(first_conversation_id),
      stored_for_the_second: read_unsent_prompt(second_conversation_id),
      text_in_the_second_box: second_box.textarea.value,
    }).toEqual({
      stored_for_the_first: "belongs to the first conversation",
      stored_for_the_second: null,
      text_in_the_second_box: "",
    });
  });

  test("The unsent prompt survives navigation.", async () => {
    await open_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
    type_into(prompt_textarea(), "a draft written on the page");
    vi.advanceTimersByTime(1000);

    fixed_action_slot("top_left").querySelector("button")!.click();
    await until("Home", home_is_shown);
    mount_point.querySelector<HTMLButtonElement>(".home-shelf__entry")!.click();
    await until("the Conversation", conversation_is_shown);

    expect(prompt_textarea().value).toBe("a draft written on the page");
  });

  test("The unsent prompt survives a reload.", async () => {
    set_onboarding_completion_flag();
    await open_conversation({ turns: [{ user_prompt: "question", reply_text: "answer" }] });
    type_into(prompt_textarea(), "a draft written before the reload");
    window.dispatchEvent(new Event("pagehide"));

    mount_point.replaceChildren();
    navigate(determine_initial_route());
    await until("the Conversation", conversation_is_shown);

    expect(prompt_textarea().value).toBe("a draft written before the reload");
  });

  test("The unsent prompt survives a failed turn.", async () => {
    await open_conversation_in_the_failed_state();

    navigate({ name: "conversation" });
    await until("the Conversation", conversation_is_shown);

    expect(prompt_textarea().value).toBe("a question");
  });

  test("Only the commit of the turn that sent the unsent prompt removes it.", async () => {
    write_stored_api_key(well_formed_API_key);
    const answering = create_deferred<Otis_reply_outcome>();
    stubbed_seam.run_otis_tool_turn.mockImplementation(() => answering.promise);
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");

    send_button().click();
    await until("the thinking state", () => waiting_kind() === "thinking");
    const while_the_turn_is_in_flight = read_unsent_prompt(conversation_id);
    answering.resolve(reply_ready_outcome("the reply"));
    await until("the ready state", () => waiting_kind() === "ready");

    expect([while_the_turn_is_in_flight, read_unsent_prompt(conversation_id)]).toEqual(["a prompt", null]);
  });

  test("A turn in flight is not stored.", async () => {
    write_stored_api_key(well_formed_API_key);
    stubbed_seam.run_otis_tool_turn.mockImplementation(() => new Promise(() => {}));
    const conversation_id = await start_a_new_conversation_with_a_draft("a prompt");

    send_button().click();
    await until("the thinking state", () => waiting_kind() === "thinking");

    expect((await read_conversation_by_id(conversation_id))!.turns).toEqual([]);
  });

  test("A failure shows transiently.", async () => {
    await open_conversation_in_the_failed_state();
    const first_visit = waiting_kind();

    navigate({ name: "conversation" });
    await until("the Conversation", conversation_is_shown);

    expect({
      first_visit,
      failure_shown_on_return: !require_element(mount_point.querySelector<HTMLElement>(".waiting-area"), "waiting area").hidden,
    }).toEqual({ first_visit: "failed", failure_shown_on_return: false });
  });

  test("A failure leaves the text in the prompt box.", async () => {
    await open_conversation_in_the_failed_state();

    expect({
      prompt_box_hidden: require_element(mount_point.querySelector<HTMLElement>(".prompt-box"), "prompt box").hidden,
      text: prompt_textarea().value,
    }).toEqual({ prompt_box_hidden: false, text: "a question" });
  });

  test("A reload in flight ends the turn, with nothing re-sent on load.", async () => {
    await open_conversation();
    await start_turn_that_stays_in_flight();
    await until("the request to Anthropic", () => stubbed_seam.run_otis_tool_turn.mock.calls.length > 0);
    const requests_before_the_reload = stubbed_seam.run_otis_tool_turn.mock.calls.length;

    vi.resetModules();
    const reloaded_router = await import("@src/app_router");
    const reloaded_mount_point = document.createElement("div");
    document.body.append(reloaded_mount_point);
    reloaded_router.create_navigate(reloaded_mount_point)({ name: "conversation" });
    await until("the reloaded Conversation", () => reloaded_mount_point.querySelector(".conversation-view"));
    await let_pending_work_finish();

    expect({
      requests: [requests_before_the_reload, stubbed_seam.run_otis_tool_turn.mock.calls.length],
      waiting_kind_after_the_load: reloaded_mount_point.querySelector<HTMLElement>(".waiting-area")?.dataset.waitingKind,
    }).toEqual({ requests: [1, 1], waiting_kind_after_the_load: undefined });
  });

  test("A turn left in `ready_to_reveal` resumes straight to the Show-me gate.", async () => {
    await open_conversation_in_the_ready_state();

    expect({ waiting_kind: waiting_kind(), show_me_hidden: reveal_button().hidden }).toEqual({
      waiting_kind: "ready",
      show_me_hidden: false,
    });
  });
});

describe("Conversation", () => {
  const complete_turn = { user_prompt: "question", reply_text: "answer" };

  test("The Conversation shows one turn at a time.", async () => {
    await open_conversation({
      turns: [
        { user_prompt: "first question", reply_text: "reply_one" },
        { user_prompt: "second question", reply_text: "reply_two" },
      ],
    });

    expect({ prompt: turn_prompt_text(), reply: reply_text_shown() }).toEqual({
      prompt: "second question",
      reply: "reply_two",
    });
  });

  test("The Conversation shows Otis's reply, rendered through the markdown pipeline.", async () => {
    await open_conversation({
      turns: [{ user_prompt: "question", reply_text: "**strong_token** and a list:\n\n- item_one\n- item_two" }],
    });

    expect({
      strong: reply_element().querySelector("strong")?.textContent,
      list_items: Array.from(reply_element().querySelectorAll("li"), (item) => item.textContent),
    }).toEqual({ strong: "strong_token", list_items: ["item_one", "item_two"] });
  });

  test("The Conversation owns the wait and the reveal.", async () => {
    const owns_wait_and_reveal = (): { waiting_area: boolean; show_me: boolean } => ({
      waiting_area: mount_point.querySelector(".waiting-area") !== null,
      show_me: fixed_action_slot("bottom_centre").querySelector(".fixed-action-reveal") !== null,
    });
    navigate({ name: "conversation_start" });
    const on_conversation_start = owns_wait_and_reveal();

    await open_conversation();

    expect({ on_conversation_start, on_conversation: owns_wait_and_reveal() }).toEqual({
      on_conversation_start: { waiting_area: false, show_me: false },
      on_conversation: { waiting_area: true, show_me: true },
    });
  });

  test("From the top, the Conversation holds the heading, the title and category, the flip controls, and the conversation view with the prompt and the reply.", async () => {
    await open_conversation({ turns: [complete_turn] });
    const parts = [
      ["heading", "h1"],
      ["title_and_category", ".conversation-title-and-category"],
      ["flip_controls", ".conversation-flip-controls"],
      ["conversation_view", ".conversation-view"],
    ] as const;

    const order_in_the_page = Array.from(mount_point.children).flatMap((child) =>
      parts.filter(([, selector]) => child.matches(selector)).map(([name]) => name),
    );
    const view = require_element(mount_point.querySelector(".conversation-view"), "conversation view");

    expect({ order_in_the_page, view_children: Array.from(view.children, (child) => child.className) }).toEqual({
      order_in_the_page: ["heading", "title_and_category", "flip_controls", "conversation_view"],
      view_children: ["turn-prompt", "otis-reply"],
    });
  });

  test("Otis's presence is beside the heading.", async () => {
    write_visual_representation("soki");
    await open_conversation();

    expect({
      presence_precedes_the_heading: mount_point.querySelector("h1")!.previousElementSibling === presence_element(),
      presence_is_the_first_child: mount_point.firstElementChild === presence_element(),
      presence_hidden: Boolean(presence_element().hidden),
    }).toEqual({ presence_precedes_the_heading: true, presence_is_the_first_child: true, presence_hidden: false });
  });

  test("Otis's presence shows the chosen visual representation in one of its two conversation scenes.", async () => {
    write_visual_representation("soki");
    await open_conversation();

    expect(
      Array.from(presence_element().querySelectorAll<HTMLImageElement>("img"), (image) => `${image.dataset.representation}/${image.dataset.scene}`).sort(),
    ).toEqual(["soki/looking_into_the_distance", "soki/turning_to_you"]);
  });

  test("The scene is `turning_to_you` from the start and whenever a reply is shown.", async () => {
    write_visual_representation("soki");
    await open_conversation({ turns: [complete_turn] });
    const at_the_start = visible_scene();
    const answering = await start_turn_that_stays_in_flight();
    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");

    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");

    expect({ at_the_start, after_a_reveal: visible_scene() }).toEqual({
      at_the_start: "turning_to_you",
      after_a_reveal: "turning_to_you",
    });
  });

  test("The scene is `looking_into_the_distance` while a turn is thinking or ready.", async () => {
    write_visual_representation("soki");
    await open_conversation({ turns: [complete_turn] });
    const answering = await start_turn_that_stays_in_flight();
    const while_thinking = visible_scene();

    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");

    expect({ while_thinking, while_ready: visible_scene() }).toEqual({
      while_thinking: "looking_into_the_distance",
      while_ready: "looking_into_the_distance",
    });
  });

  test("Both images are in the slot from the start.", async () => {
    write_visual_representation("soki");

    await open_conversation();

    expect(
      Array.from(presence_element().querySelectorAll<HTMLImageElement>("img"), (image) => image.dataset.scene).sort(),
    ).toEqual(["looking_into_the_distance", "turning_to_you"]);
  });

  test("One image is visible at a time.", async () => {
    write_visual_representation("soki");
    await open_conversation({ turns: [complete_turn] });
    const visible_images = (): number =>
      Array.from(presence_element().querySelectorAll<HTMLImageElement>("img")).filter((image) => !image.hidden).length;
    const while_idle = visible_images();
    const answering = await start_turn_that_stays_in_flight();
    const while_thinking = visible_images();

    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");

    expect([while_idle, while_thinking, visible_images()]).toEqual([1, 1, 1]);
  });

  test("A state change swaps the picture and moves nothing around it.", async () => {
    write_visual_representation("soki");
    await open_conversation({ turns: [complete_turn] });
    const slot_children_before = Array.from(presence_element().children);
    const page_children_before = Array.from(mount_point.children);
    const same_elements = (before: Element[], after: Element[]): boolean =>
      before.length === after.length && before.every((element, index) => element === after[index]);

    const answering = await start_turn_that_stays_in_flight();
    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");
    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");

    expect({
      same_images_in_the_slot: same_elements(slot_children_before, Array.from(presence_element().children)),
      same_children_of_the_page: same_elements(page_children_before, Array.from(mount_point.children)),
    }).toEqual({ same_images_in_the_slot: true, same_children_of_the_page: true });
  });

  test("Otis's presence is absent when the person chose no representation.", async () => {
    write_visual_representation("none");

    await open_conversation();

    expect({ hidden: presence_element().hidden, images: presence_element().querySelectorAll("img").length }).toEqual({
      hidden: true,
      images: 0,
    });
  });

  test("Between the heading and the flip controls, the conversation's title and category are on two lines, the category above the title.", async () => {
    await open_conversation();
    const block = require_element(mount_point.querySelector(".conversation-title-and-category"), "title and category");

    expect({
      between_the_heading_and_the_flip_controls:
        block.previousElementSibling === mount_point.querySelector("h1") && block.nextElementSibling === flip_controls(),
      lines_in_order: Array.from(block.children, (line) => line.className),
    }).toEqual({
      between_the_heading_and_the_flip_controls: true,
      lines_in_order: ["conversation-category", "conversation-title"],
    });
  });

  test("The category line shows the category's name.", async () => {
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: "Title of the test", category_name: "Category of the test" });

    await open_stored_conversation(conversation_id);

    expect(category_line().textContent).toBe("Category of the test");
  });

  test("The category line shows \"Unsorted\" for a conversation without a category.", async () => {
    await open_conversation({ turns: [complete_turn] });

    expect(category_line().textContent).toBe("Unsorted");
  });

  test("The category line shows \"Unsorted\" for a `category_id` that names no stored category.", async () => {
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: "Title of the test", category_id: "category-that-is-not-stored" });

    await open_stored_conversation(conversation_id);

    expect(category_line().textContent).toBe("Unsorted");
  });

  test("The rule that shows \"Unsorted\" is the rule the shelf applies.", async () => {
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: "Title of the test", category_id: "category-that-is-not-stored" });
    set_active_conversation_id(conversation_id);
    navigate({ name: "home" });
    await until("Home", home_is_shown);
    const unsorted_heading = require_element(
      mount_point.querySelector<HTMLElement>(".home-shelf__unsorted-heading"),
      "heading of the unsorted region",
    );
    const row_follows_the_heading = unsorted_heading.nextElementSibling?.classList.contains("home-shelf__row") ?? false;

    await open_stored_conversation(conversation_id);

    expect({
      shelf_region_heading: unsorted_heading.textContent,
      row_follows_the_heading,
      category_line: category_line().textContent,
    }).toEqual({
      shelf_region_heading: "Unsorted",
      row_follows_the_heading: true,
      category_line: "Unsorted",
    });
  });

  test("The title line shows the stored title.", async () => {
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: "Stored title of the test" });

    await open_stored_conversation(conversation_id);

    expect(title_line().textContent).toBe("Stored title of the test");
  });

  test("The title line is hidden while the conversation has none.", async () => {
    await open_conversation({ turns: [complete_turn] });

    expect(title_line().hidden).toBe(true);
  });

  test("Each line's tooltip names it, \"Category\" or \"Title\".", async () => {
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: "Title of the test", category_name: "Category of the test" });

    await open_stored_conversation(conversation_id);

    expect({
      category_line: category_line().title.split("\n")[0],
      title_line: title_line().title.split("\n")[0],
    }).toEqual({ category_line: "Category", title_line: "Title" });
  });

  test("Each line's tooltip carries the whole text.", async () => {
    const long_title = "A title that is far too long for one line ".repeat(8).trim();
    const long_category_name = "A category name that is far too long for one line ".repeat(6).trim();
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: long_title, category_name: long_category_name });

    await open_stored_conversation(conversation_id);

    expect({
      category_line: category_line().title.split("\n").slice(1).join("\n"),
      title_line: title_line().title.split("\n").slice(1).join("\n"),
    }).toEqual({ category_line: long_category_name, title_line: long_title });
  });

  test("The title and category stay through every waiting state.", async () => {
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: "Stored title", category_name: "Stored category" });
    await open_stored_conversation(conversation_id);
    const snapshot = (): { category: string | null; title: string | null; block_hidden: boolean; title_hidden: boolean } => ({
      category: category_line().textContent,
      title: title_line().textContent,
      block_hidden: Boolean(require_element(mount_point.querySelector<HTMLElement>(".conversation-title-and-category"), "block").hidden),
      title_hidden: Boolean(title_line().hidden),
    });
    const snapshots: Record<string, ReturnType<typeof snapshot>> = { idle: snapshot() };

    const failing_turn = await start_turn_that_stays_in_flight();
    snapshots.thinking = snapshot();
    failing_turn.resolve(provider_failure_outcome);
    await until("the failed state", () => waiting_kind() === "failed");
    snapshots.failed = snapshot();
    stubbed_seam.run_otis_tool_turn.mockImplementation(async () => reply_ready_outcome("the reply"));
    type_into(prompt_textarea(), "again");
    send_button().click();
    await until("the ready state", () => waiting_kind() === "ready");
    snapshots.ready = snapshot();
    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");
    snapshots.revealed = snapshot();

    const unchanged = { category: "Stored category", title: "Stored title", block_hidden: false, title_hidden: false };
    expect(snapshots).toEqual({
      idle: unchanged,
      thinking: unchanged,
      failed: unchanged,
      ready: unchanged,
      revealed: unchanged,
    });
  });

  test("Flipping does not change the title and category.", async () => {
    const conversation_id = await store_conversation({
      turns: [
        { user_prompt: "first question", reply_text: "reply_one" },
        { user_prompt: "second question", reply_text: "reply_two" },
      ],
    });
    await sort_stored_conversation(conversation_id, { title: "Stored title", category_name: "Stored category" });
    await open_stored_conversation(conversation_id);
    const before_flipping = [category_line().textContent, title_line().textContent];

    flip_back_button().click();

    expect({ before_flipping, after_flipping: [category_line().textContent, title_line().textContent], reply: reply_text_shown() }).toEqual({
      before_flipping: ["Stored category", "Stored title"],
      after_flipping: ["Stored category", "Stored title"],
      reply: "reply_one",
    });
  });

  test("The Conversation writes the title and category on opening.", async () => {
    const conversation_id = await store_conversation({ turns: [complete_turn] });
    await sort_stored_conversation(conversation_id, { title: "Stored title", category_name: "Stored category" });
    write_stored_api_key(well_formed_API_key);
    set_active_conversation_id(conversation_id);

    navigate({ name: "conversation" });
    await until("the title and category", () => mount_point.querySelector(".conversation-title-and-category"));

    expect([category_line().textContent, title_line().textContent]).toEqual(["Stored category", "Stored title"]);
  });

  test("The Conversation writes the title and category after a reveal.", async () => {
    const conversation_id = await open_conversation_in_the_ready_state();
    const title_before_the_reveal = title_line().textContent;
    await sort_stored_conversation(conversation_id, {
      title: "Title written during the turn",
      category_name: "Category written during the turn",
    });

    reveal_button().click();
    await until("the title of the reveal", () => title_line().textContent === "Title written during the turn");

    expect({ title_before_the_reveal, after_the_reveal: [category_line().textContent, title_line().textContent] }).toEqual({
      title_before_the_reveal: "",
      after_the_reveal: ["Category written during the turn", "Title written during the turn"],
    });
  });

  test("The Conversation writes the title and category after the conversation was taxonomized.", async () => {
    await open_conversation({ turns: [complete_turn] });
    sort_button().click();
    const dialog = await until("the taxonomy dialog", () =>
      document.querySelector<HTMLDialogElement>("dialog.sort-conversation-dialog"),
    );
    const title_input = require_element(dialog.querySelector<HTMLInputElement>("#sort_conversation_dialog_title"), "title field");
    await until("the proposal request to end", () => !title_input.disabled);
    type_into(title_input, "Title from the dialog");
    type_into(
      require_element(dialog.querySelector<HTMLInputElement>("#sort_conversation_dialog_new_category_name"), "new category field"),
      "Category from the dialog",
    );

    require_element(dialog.querySelector<HTMLButtonElement>(".sort-conversation-dialog__sort"), "Sort button").click();
    await until("the new title", () => title_line().textContent === "Title from the dialog");

    expect([category_line().textContent, title_line().textContent]).toEqual([
      "Category from the dialog",
      "Title from the dialog",
    ]);
  });

  test("`← N / M →` flips through past complete turns.", async () => {
    await open_conversation({
      turns: [
        { user_prompt: "first question", reply_text: "reply_one" },
        { user_prompt: "second question", reply_text: "reply_two" },
        { user_prompt: "third question", reply_text: "reply_three" },
      ],
    });
    const at_the_start = { position: position_label_text(), reply: reply_text_shown() };

    flip_back_button().click();

    expect({ at_the_start, after_flipping_back: { position: position_label_text(), reply: reply_text_shown() } }).toEqual({
      at_the_start: { position: "3 / 3", reply: "reply_three" },
      after_flipping_back: { position: "2 / 3", reply: "reply_two" },
    });
  });

  test("The flip controls keep their space while they do not apply, so the reply beneath them stays in place.", async () => {
    const space_kept_while_invisible = (): { invisible: boolean; hidden: boolean } => ({
      invisible: flip_controls().classList.contains("is-invisible"),
      hidden: Boolean(flip_controls().hidden),
    });
    await open_conversation();
    const without_complete_turns = space_kept_while_invisible();
    await open_conversation({ turns: [complete_turn] });
    const with_a_complete_turn = space_kept_while_invisible();
    await start_turn_that_stays_in_flight();

    expect({ without_complete_turns, with_a_complete_turn, while_thinking: space_kept_while_invisible() }).toEqual({
      without_complete_turns: { invisible: true, hidden: false },
      with_a_complete_turn: { invisible: false, hidden: false },
      while_thinking: { invisible: true, hidden: false },
    });
  });

  test("On every page, the prompt the reply answers is above the reply.", async () => {
    await open_conversation({
      turns: [
        { user_prompt: "first question", reply_text: "reply_one" },
        { user_prompt: "second question", reply_text: "reply_two" },
        { user_prompt: "third question", reply_text: "reply_three" },
      ],
    });
    const page = (): { prompt: string; prompt_above_reply: boolean } => ({
      prompt: turn_prompt_text(),
      prompt_above_reply: Boolean(turn_prompt_element().compareDocumentPosition(reply_element()) & Node.DOCUMENT_POSITION_FOLLOWING),
    });
    const pages = [page()];
    flip_back_button().click();
    pages.push(page());
    flip_back_button().click();
    pages.push(page());

    expect(pages).toEqual([
      { prompt: "third question", prompt_above_reply: true },
      { prompt: "second question", prompt_above_reply: true },
      { prompt: "first question", prompt_above_reply: true },
    ]);
  });

  test("The prompt is the turn's own `user_prompt`, verbatim.", async () => {
    const user_prompt = "line one\n\n**not bold** <b>tag</b>\nline three";

    await open_conversation({ turns: [{ user_prompt, reply_text: "answer" }] });

    expect(turn_prompt_text()).toBe(user_prompt);
  });

  test("The prompt is shown as plain text.", async () => {
    await open_conversation({ turns: [{ user_prompt: "**not bold** <b>tag</b>", reply_text: "answer" }] });
    const prompt_text_element = require_element(mount_point.querySelector(".turn-prompt-text"), "prompt text");

    expect({
      child_elements: prompt_text_element.children.length,
      markup_shown_literally: prompt_text_element.textContent!.includes("<b>tag</b>"),
    }).toEqual({ child_elements: 0, markup_shown_literally: true });
  });

  test("Above the text are the names of the documents the prompt was sent with.", async () => {
    await open_conversation({
      turns: [{ user_prompt: "question", reply_text: "answer", document_titles: ["first.pdf", "second.pdf"] }],
    });
    const documents_list = require_element(mount_point.querySelector(".turn-prompt-documents"), "documents list");
    const prompt_text_element = require_element(mount_point.querySelector(".turn-prompt-text"), "prompt text");

    expect({
      names: Array.from(documents_list.children, (item) => item.textContent),
      names_above_the_text: Boolean(documents_list.compareDocumentPosition(prompt_text_element) & Node.DOCUMENT_POSITION_FOLLOWING),
    }).toEqual({ names: ["first.pdf", "second.pdf"], names_above_the_text: true });
  });

  test("The document names are read from the turn's transcript (`document_titles_of_transcript`).", async () => {
    await open_conversation({
      turns: [
        { user_prompt: "first question", reply_text: "reply_one", document_titles: ["first.pdf", "second.pdf"] },
        { user_prompt: "second question", reply_text: "reply_two" },
      ],
    });
    const documents_list = (): HTMLElement =>
      require_element(mount_point.querySelector<HTMLElement>(".turn-prompt-documents"), "documents list");
    const latest_turn_without_documents_hides_the_list = documents_list().hidden;

    flip_back_button().click();

    expect({
      latest_turn_without_documents_hides_the_list,
      earlier_turn_names: Array.from(documents_list().children, (item) => item.textContent),
    }).toEqual({ latest_turn_without_documents_hides_the_list: true, earlier_turn_names: ["first.pdf", "second.pdf"] });
  });

  test("The box holding the prompt the reply answers opens collapsed on every page.", async () => {
    await open_conversation({
      turns: [
        { user_prompt: "first question", reply_text: "reply_one" },
        { user_prompt: "second question", reply_text: "reply_two" },
      ],
    });
    const expanded_on_opening = turn_prompt_is_expanded();
    turn_prompt_toggle().click();
    const expanded_after_the_chevron = turn_prompt_is_expanded();

    flip_back_button().click();

    expect({ expanded_on_opening, expanded_after_the_chevron, expanded_on_the_next_page: turn_prompt_is_expanded() }).toEqual({
      expanded_on_opening: false,
      expanded_after_the_chevron: true,
      expanded_on_the_next_page: false,
    });
  });

  test("A chevron at the top-right corner of that box toggles it.", async () => {
    await open_conversation({ turns: [complete_turn] });

    turn_prompt_toggle().click();
    const after_the_first_click = turn_prompt_is_expanded();
    turn_prompt_toggle().click();

    expect([after_the_first_click, turn_prompt_is_expanded()]).toEqual([true, false]);
  });

  test("The chevron is always shown, also for a prompt that fits on one line.", async () => {
    await open_conversation({ turns: [{ user_prompt: "hi", reply_text: "answer" }] });

    expect({ hidden: turn_prompt_toggle().hidden, has_an_icon: turn_prompt_toggle().innerHTML !== "" }).toEqual({
      hidden: false,
      has_an_icon: true,
    });
  });

  test("Only the chevron toggles that box.", async () => {
    await open_conversation({ turns: [complete_turn] });

    turn_prompt_element().click();
    require_element(mount_point.querySelector<HTMLElement>(".turn-prompt-text"), "prompt text").click();
    const after_clicking_the_box_and_the_text = turn_prompt_is_expanded();
    turn_prompt_toggle().click();

    expect([after_clicking_the_box_and_the_text, turn_prompt_is_expanded()]).toEqual([false, true]);
  });

  test("Selecting text in the prompt leaves the box as it is.", async () => {
    await open_conversation({ turns: [{ user_prompt: "a prompt with words to select", reply_text: "answer" }] });
    const prompt_text_element = require_element(mount_point.querySelector<HTMLElement>(".turn-prompt-text"), "prompt text");
    const select_the_prompt_text = (): void => {
      const range = document.createRange();
      range.selectNodeContents(prompt_text_element);
      window.getSelection()!.removeAllRanges();
      window.getSelection()!.addRange(range);
      for (const type of ["mousedown", "mouseup", "click"]) {
        prompt_text_element.dispatchEvent(new MouseEvent(type, { bubbles: true }));
      }
    };

    select_the_prompt_text();
    const collapsed_box_after_selecting = turn_prompt_is_expanded();
    turn_prompt_toggle().click();
    select_the_prompt_text();

    expect([collapsed_box_after_selecting, turn_prompt_is_expanded()]).toEqual([false, true]);
  });

  test("When no API key is stored, the Conversation leaves for the Technical configuration once it has rendered a settled turn (`API_key_entry_needed`).", async () => {
    const { waiting_area } = await remove_the_key_while_a_turn_runs({
      the_turn_ends_with: "a_rejection",
      activate_a_visual: false,
    });

    expect({
      leaves_for_the_technical_configuration: technical_configuration_is_shown(),
      rendered_the_settled_turn_first: waiting_area.dataset.waitingKind,
    }).toEqual({ leaves_for_the_technical_configuration: true, rendered_the_settled_turn_first: "failed" });
  });

  test("Before it leaves for the Technical configuration, the Conversation deactivates a running thinking visual.", async () => {
    await remove_the_key_while_a_turn_runs({ the_turn_ends_with: "a_reply", activate_a_visual: true });

    expect({
      scrolling_locked: document.documentElement.style.overflow === "hidden",
      visual_marked_active: document.documentElement.hasAttribute("data-thinking-visual-active"),
    }).toEqual({ scrolling_locked: false, visual_marked_active: false });
  });

  test("The Conversation keeps the active conversation's id when it leaves for the Technical configuration.", async () => {
    const { conversation_id } = await remove_the_key_while_a_turn_runs({
      the_turn_ends_with: "a_rejection",
      activate_a_visual: false,
    });

    expect(read_active_conversation_id()).toBe(conversation_id);
  });

  test("A successful test reopens the conversation with its unsent prompt.", async () => {
    const text = current_UI_strings();
    set_onboarding_completion_flag();
    await remove_the_key_while_a_turn_runs({ the_turn_ends_with: "a_rejection", activate_a_visual: false });
    type_into(
      require_element(mount_point.querySelector<HTMLTextAreaElement>("#anthropic_api_key_input"), "API key field"),
      well_formed_API_key,
    );

    find_button(mount_point, text.technical_config.test)!.click();
    await until("the Conversation", conversation_is_shown);

    expect(prompt_textarea().value).toBe("an unsent prompt");
  });

  test("A page the person has left is detached from the document.", async () => {
    await open_conversation();
    const heading_of_the_page = require_element(mount_point.querySelector("h1"), "heading");

    navigate({ name: "config_hub" });

    expect(heading_of_the_page.isConnected).toBe(false);
  });

  test("A page the person has left renders nothing more.", async () => {
    await open_conversation({ turns: [complete_turn] });
    const answering = await start_turn_that_stays_in_flight();
    navigate({ name: "config_hub" });
    const document_before_the_reply = document.body.innerHTML;
    const focus_before_the_reply = document.activeElement;
    answering.resolve(reply_ready_outcome("a late reply"));
    await let_pending_work_finish();
    const late_reply_changed_the_document =
      document.body.innerHTML !== document_before_the_reply || document.activeElement !== focus_before_the_reply;

    navigate({ name: "conversation" });
    navigate({ name: "config_hub" });
    await let_pending_work_finish();
    await let_pending_work_finish();

    expect({
      late_reply_changed_the_document,
      page_left_before_its_first_render_is_in_the_document: conversation_is_shown(),
      actions_of_the_page_left_before_its_first_render: slot_button_labels("top_right"),
    }).toEqual({
      late_reply_changed_the_document: false,
      page_left_before_its_first_render_is_in_the_document: false,
      actions_of_the_page_left_before_its_first_render: [],
    });
  });

  test("Sort conversation opens the taxonomy dialog.", async () => {
    const text = current_UI_strings();
    await open_conversation({ turns: [complete_turn] });

    sort_button().click();
    const dialog = await until("the taxonomy dialog", () =>
      document.querySelector<HTMLDialogElement>("dialog.sort-conversation-dialog"),
    );
    const dialog_is_open = dialog.hasAttribute("open");
    find_button(dialog, text.sort_dialog.cancel)!.click();

    expect(dialog_is_open).toBe(true);
  });
});

describe("Focus", () => {
  const complete_turn = { user_prompt: "question", reply_text: "answer" };
  const two_complete_turns = [
    { user_prompt: "first question", reply_text: "reply_one" },
    { user_prompt: "second question", reply_text: "reply_two" },
  ];

  test("The Conversation owns focus for its states (`apply_focus_target`).", async () => {
    await open_conversation({ turns: [complete_turn] });
    const owners: Record<string, string> = { idle: focus_owner() };
    const answering = await start_turn_that_stays_in_flight();
    owners.thinking = focus_owner();
    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");
    owners.ready = focus_owner();

    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");
    owners.idle_again = focus_owner();

    expect(owners).toEqual({
      idle: "prompt box textarea",
      thinking: "none",
      ready: "Show me",
      idle_again: "prompt box textarea",
    });
  });

  test("In the state ready, with no thinking visual running, Show me holds focus on the latest page.", async () => {
    await open_conversation_in_the_ready_state();

    expect(focus_owner()).toBe("Show me");
  });

  test("Show me takes focus when it appears, also when the person moved focus elsewhere during the wait.", async () => {
    await open_conversation({ turns: [complete_turn] });
    const answering = await start_turn_that_stays_in_flight();
    const home_action = fixed_action_slot("top_left").querySelector("button")!;
    home_action.focus();
    const focus_was_elsewhere_during_the_wait = document.activeElement === home_action;

    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");

    expect({ focus_was_elsewhere_during_the_wait, focus_when_it_appears: focus_owner() }).toEqual({
      focus_was_elsewhere_during_the_wait: true,
      focus_when_it_appears: "Show me",
    });
  });

  test("In the state idle, the prompt box's textarea holds focus on the latest page, so typing goes into the box.", async () => {
    await open_conversation_in_the_ready_state();

    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");

    expect(focus_owner()).toBe("prompt box textarea");
  });

  test("In the state failed, the prompt box's textarea holds focus on the latest page, so typing goes into the box.", async () => {
    await open_conversation_in_the_failed_state();

    expect(focus_owner()).toBe("prompt box textarea");
  });

  test("The textarea is focused without scrolling (`focus_input_without_scrolling`), so reading starts at the top.", async () => {
    const focus_spy = vi.spyOn(HTMLElement.prototype, "focus");

    await open_conversation();
    const focus_calls_on_the_textarea = focus_spy.mock.contexts.flatMap((context, index) =>
      context === prompt_textarea() ? [focus_spy.mock.calls[index]!] : [],
    );

    expect({
      focused_by_the_page: focus_calls_on_the_textarea.length > 0,
      every_call_without_scrolling: focus_calls_on_the_textarea.every((call) => call[0]?.preventScroll === true),
    }).toEqual({ focused_by_the_page: true, every_call_without_scrolling: true });
  });

  test("In the state thinking, the state names no element to hold focus.", async () => {
    await open_conversation({ turns: [complete_turn] });

    await start_turn_that_stays_in_flight();

    expect(focus_owner()).toBe("none");
  });

  test("An older page names no element to hold focus.", async () => {
    await open_conversation({ turns: two_complete_turns });
    const owner_on_the_latest_page = focus_owner();

    flip_back_button().click();

    expect({ owner_on_the_latest_page, owner_on_the_older_page: focus_owner() }).toEqual({
      owner_on_the_latest_page: "prompt box textarea",
      owner_on_the_older_page: "none",
    });
  });

  test("The focus target applies when a state begins (`render_waiting_area`).", async () => {
    await open_conversation({ turns: [complete_turn] });
    const answering = await start_turn_that_stays_in_flight();
    const when_thinking_begins = focus_owner();

    answering.resolve(provider_failure_outcome);
    await until("the failed state", () => waiting_kind() === "failed");

    expect([when_thinking_begins, focus_owner()]).toEqual(["none", "prompt box textarea"]);
  });

  test("The focus target applies when the page opens idle.", async () => {
    await open_conversation({ turns: [complete_turn] });

    expect(focus_owner()).toBe("prompt box textarea");
  });

  test("The focus target applies when flipping forward reaches the latest page.", async () => {
    await open_conversation({ turns: two_complete_turns });
    flip_back_button().click();
    const owner_on_the_older_page = focus_owner();

    flip_forward_button().click();

    expect({ owner_on_the_older_page, owner_on_the_latest_page: focus_owner() }).toEqual({
      owner_on_the_older_page: "none",
      owner_on_the_latest_page: "prompt box textarea",
    });
  });

  test("When Send hides the prompt box, focus moves to the state's element, or is released with `blur()` when the state names none.", async () => {
    await open_conversation({ turns: [complete_turn] });
    let textarea_blurs = 0;
    prompt_textarea().addEventListener("blur", () => {
      textarea_blurs += 1;
    });

    await start_turn_that_stays_in_flight();

    expect({ textarea_blurs, focus: focus_owner() }).toEqual({ textarea_blurs: 1, focus: "none" });
  });

  test("When the reply is ready and the shelf is hidden, focus moves to the state's element, or is released with `blur()` when the state names none.", async () => {
    await open_conversation({ turns: [complete_turn] });
    const answering = await start_turn_that_stays_in_flight();
    const shelf_button = shelf_button_of_the_thinking_visuals();
    shelf_button.focus();
    const focus_was_on_the_shelf = document.activeElement === shelf_button;

    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");

    expect({ focus_was_on_the_shelf, focus_after_the_shelf_is_hidden: focus_owner() }).toEqual({
      focus_was_on_the_shelf: true,
      focus_after_the_shelf_is_hidden: "Show me",
    });
  });

  test("When the reveal hides Show me, focus moves to the state's element, or is released with `blur()` when the state names none.", async () => {
    await open_conversation_in_the_ready_state();
    const focus_was_on_show_me = focus_owner() === "Show me";

    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");

    expect({ focus_was_on_show_me, focus_after_the_reveal: focus_owner() }).toEqual({
      focus_was_on_show_me: true,
      focus_after_the_reveal: "prompt box textarea",
    });
  });

  test("When the prompt box is hidden on an older page, focus moves to the state's element, or is released with `blur()` when the state names none.", async () => {
    await open_conversation({ turns: two_complete_turns });
    let textarea_blurs = 0;
    prompt_textarea().addEventListener("blur", () => {
      textarea_blurs += 1;
    });

    flip_back_button().click();

    expect({ textarea_blurs, focus: focus_owner() }).toEqual({ textarea_blurs: 1, focus: "none" });
  });

  test("Focus never stays on a hidden element.", async () => {
    await open_conversation({ turns: two_complete_turns });
    const on_a_hidden_element: boolean[] = [focus_is_on_a_hidden_element()];

    flip_back_button().focus();
    flip_forward_button().focus();
    flip_back_button().focus();
    const failing_turn = await start_turn_that_stays_in_flight();
    on_a_hidden_element.push(focus_is_on_a_hidden_element());
    failing_turn.resolve(provider_failure_outcome);
    await until("the failed state", () => waiting_kind() === "failed");
    on_a_hidden_element.push(focus_is_on_a_hidden_element());

    sort_button().focus();
    const answering = await start_turn_that_stays_in_flight();
    on_a_hidden_element.push(focus_is_on_a_hidden_element());
    shelf_button_of_the_thinking_visuals().focus();
    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");
    on_a_hidden_element.push(focus_is_on_a_hidden_element());
    reveal_button().click();
    await until("the idle state", () => waiting_kind() === "idle");
    on_a_hidden_element.push(focus_is_on_a_hidden_element());
    await until("the reload after the reveal", () => position_label_text() === "3 / 3");
    flip_back_button().click();
    on_a_hidden_element.push(focus_is_on_a_hidden_element());

    expect(on_a_hidden_element).toEqual([false, false, false, false, false, false, false]);
  });

  test("On the page, a blur of Show me without a new focus target puts focus back on it.", async () => {
    await open_conversation_in_the_ready_state();

    reveal_button().blur();
    const focus_right_after_the_blur = focus_owner();
    vi.advanceTimersByTime(1);

    expect({ focus_right_after_the_blur, focus_after_the_timer: focus_owner() }).toEqual({
      focus_right_after_the_blur: "none",
      focus_after_the_timer: "Show me",
    });
  });

  test("In the thinking-visual overlay, a blur of Show me without a new focus target puts focus back on it.", async () => {
    await open_conversation({ turns: [complete_turn] });
    const answering = await start_turn_that_stays_in_flight();
    shelf_button_of_the_thinking_visuals().click();
    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");
    const overlay_show_me = require_element(
      mount_point.querySelector<HTMLButtonElement>(".thinking-visual-overlay-reveal"),
      "Show me of the thinking visual",
    );
    const focus_before_the_blur = focus_owner();

    overlay_show_me.blur();
    vi.advanceTimersByTime(1);

    expect({ focus_before_the_blur, focus_after_the_timer: focus_owner() }).toEqual({
      focus_before_the_blur: "Show me of the thinking visual",
      focus_after_the_timer: "Show me of the thinking visual",
    });
  });

  test("Moving focus to another control leaves it there.", async () => {
    await open_conversation_in_the_ready_state();
    const home_action = fixed_action_slot("top_left").querySelector("button")!;
    home_action.focus();
    vi.advanceTimersByTime(1);
    const focus_stays_on_the_page = document.activeElement === home_action;

    await open_conversation({ turns: [complete_turn] });
    const answering = await start_turn_that_stays_in_flight();
    shelf_button_of_the_thinking_visuals().click();
    answering.resolve(reply_ready_outcome("a new reply"));
    await until("the ready state", () => waiting_kind() === "ready");
    const color_control = require_element(
      mount_point.querySelector<HTMLInputElement>(".blank-screen-color-control input"),
      "color control of the thinking visual",
    );
    color_control.focus();
    vi.advanceTimersByTime(1);

    expect({
      focus_stays_on_the_page,
      focus_stays_in_the_overlay: document.activeElement === color_control,
    }).toEqual({ focus_stays_on_the_page: true, focus_stays_in_the_overlay: true });
  });

  test("Leaving a thinking visual hands the element focused before it opened to the page (the overlay's `return_focus`).", () => {
    const return_focus = vi.fn();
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
    const visual_of_the_test: Thinking_visual = {
      world_id: "visual_of_the_test",
      hint_icon: "",
      display_name: "Visual of the test",
      create: () => ({ element: document.createElement("div"), start() {}, finish() {}, dispose() {} }),
    };
    const element_focused_before = document.createElement("button");
    mount_point.append(overlay.element, element_focused_before);
    element_focused_before.focus();

    overlay.activate(visual_of_the_test);
    overlay.deactivate();

    expect(return_focus).toHaveBeenCalledWith(element_focused_before);
  });

  test("The page returns focus to that element while it is shown.", async () => {
    await open_conversation({ turns: [complete_turn] });
    await start_turn_that_stays_in_flight();
    const shelf_button = shelf_button_of_the_thinking_visuals();
    shelf_button.focus();
    shelf_button.click();

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    expect(document.activeElement).toBe(shelf_button);
  });

  test("When that element is not shown, the page applies the state's element.", async () => {
    const { previously_focused_element } = await press_escape_with_a_visual_running_and_the_reply_ready();

    expect({
      previous_element_is_hidden: previously_focused_element.closest("[hidden]") !== null,
      focus: focus_owner(),
    }).toEqual({ previous_element_is_hidden: true, focus: "Show me" });
  });

  test("Escape after the reply is ready lands on the page's Show me.", async () => {
    await press_escape_with_a_visual_running_and_the_reply_ready();

    expect(focus_owner()).toBe("Show me");
  });
});

describe("Column width and prompt box size", () => {
  async function routes_carrying_the_wide_attribute(): Promise<string[]> {
    set_active_conversation_id(await store_conversation());
    write_wide_column(true);
    const routes: string[] = [];
    for (const route of every_route) {
      navigate(route);
      if (document.documentElement.hasAttribute("data-wide-column")) routes.push(route_label(route));
      await let_pending_work_finish();
    }
    return routes;
  }

  function visible_label_of_the_column_width_button(): string | null {
    const toggle = fixed_action_slot("bottom_left").querySelector(".fixed-action-toggle");
    const labels = Array.from(toggle?.querySelectorAll(".fixed-action-toggle-label") ?? []);
    return labels.find((label) => !label.classList.contains("is-inactive"))?.textContent ?? null;
  }

  function column_width_button(): HTMLButtonElement {
    return require_element(
      fixed_action_slot("bottom_left").querySelector<HTMLButtonElement>(".fixed-action-toggle"),
      "Column width button",
    );
  }

  test("`otis_dio_wide_column` is off by default.", () => {
    expect({ off: read_wide_column(), storage_key: wide_column_storage_key }).toEqual({
      off: false,
      storage_key: "otis_dio_wide_column",
    });
  });

  test("`otis_dio_prompt_box_maximized` is off by default.", () => {
    expect({ off: read_prompt_box_maximized(), storage_key: prompt_box_maximized_storage_key }).toEqual({
      off: false,
      storage_key: "otis_dio_prompt_box_maximized",
    });
  });

  test("The two sizing preferences apply on Conversation start and the Conversation only.", async () => {
    const routes_with_the_wide_attribute = await routes_carrying_the_wide_attribute();
    write_prompt_box_maximized(true);
    const prompt_box_is_maximized = (): boolean | undefined =>
      mount_point.querySelector(".prompt-box")?.classList.contains("prompt-box-maximized");

    navigate({ name: "conversation_start" });
    const maximized_on_conversation_start = prompt_box_is_maximized();
    navigate({ name: "conversation" });
    await until("the Conversation", conversation_is_shown);

    expect({
      routes_with_the_wide_attribute,
      maximized_prompt_boxes: [maximized_on_conversation_start, prompt_box_is_maximized()],
    }).toEqual({
      routes_with_the_wide_attribute: ["conversation_start", "conversation"],
      maximized_prompt_boxes: [true, true],
    });
  });

  test("Every other page keeps the reading measure.", async () => {
    const routes_with_the_wide_attribute = await routes_carrying_the_wide_attribute();

    expect(routes_with_the_wide_attribute.filter((route) => route !== "conversation_start" && route !== "conversation")).toEqual([]);
  });

  test("The Column width button is labelled with the width a click leads to: Wide while narrow, Narrow while wide.", () => {
    navigate({ name: "conversation_start" });
    const label_while_narrow = visible_label_of_the_column_width_button();

    column_width_button().click();

    expect([label_while_narrow, visible_label_of_the_column_width_button()]).toEqual(["Wide", "Narrow"]);
  });

  test("The Wide preference sets a root attribute.", () => {
    write_wide_column(true);

    navigate({ name: "conversation_start" });

    expect(document.documentElement.hasAttribute("data-wide-column")).toBe(true);
  });

  test("The router applies the root attribute on every navigation.", async () => {
    write_wide_column(true);
    const attribute_after = (route: Route): boolean => {
      navigate(route);
      return document.documentElement.hasAttribute("data-wide-column");
    };

    const on_conversation_start = attribute_after({ name: "conversation_start" });
    const on_config_hub = attribute_after({ name: "config_hub" });
    const on_conversation_start_again = attribute_after({ name: "conversation_start" });

    expect([on_conversation_start, on_config_hub, on_conversation_start_again]).toEqual([true, false, true]);
  });

  test("The Column width button toggles the root attribute live.", () => {
    navigate({ name: "conversation_start" });
    const before_any_click = document.documentElement.hasAttribute("data-wide-column");

    column_width_button().click();
    const after_the_first_click = document.documentElement.hasAttribute("data-wide-column");
    column_width_button().click();

    expect([before_any_click, after_the_first_click, document.documentElement.hasAttribute("data-wide-column")]).toEqual([
      false,
      true,
      false,
    ]);
  });

  test("The Column width button renders both labels, the inactive one invisible.", () => {
    navigate({ name: "conversation_start" });
    const labels = Array.from(column_width_button().querySelectorAll(".fixed-action-toggle-label"));

    expect({
      labels: labels.map((label) => label.textContent),
      flagged_inactive: labels.filter((label) => label.classList.contains("is-inactive")).map((label) => label.textContent),
    }).toEqual({ labels: ["Wide", "Narrow"], flagged_inactive: ["Narrow"] });
  });

  test("The Prompt box size chevron is at the box's bottom-right corner, below the textarea and apart from Send.", () => {
    const fixture = mount_prompt_box(null);
    const follows = (earlier: Element, later: Element): boolean =>
      Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);

    expect({
      is_not_send: fixture.size_toggle !== fixture.send_button,
      below_the_textarea: follows(fixture.textarea, fixture.size_toggle),
      after_send_in_the_actions_row:
        fixture.actions_row.contains(fixture.size_toggle) && follows(fixture.send_button, fixture.size_toggle),
    }).toEqual({ is_not_send: true, below_the_textarea: true, after_send_in_the_actions_row: true });
  });

  test("Escape in the textarea minimizes the box.", () => {
    write_prompt_box_maximized(true);
    const fixture = mount_prompt_box(null);
    const was_maximized = fixture.box.container.classList.contains("prompt-box-maximized");

    fixture.textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));

    expect({
      was_maximized,
      maximized_after_escape: fixture.box.container.classList.contains("prompt-box-maximized"),
      stored_preference: read_prompt_box_maximized(),
    }).toEqual({ was_maximized: true, maximized_after_escape: false, stored_preference: false });
  });

  test("Focus returns to the textarea after every toggle.", () => {
    const fixture = mount_prompt_box(null);
    fixture.size_toggle.focus();

    fixture.size_toggle.click();
    const after_maximizing = document.activeElement === fixture.textarea;
    fixture.size_toggle.focus();
    fixture.size_toggle.click();

    expect([after_maximizing, document.activeElement === fixture.textarea]).toEqual([true, true]);
  });

  test("The state is remembered, so the box comes back the size the person left it, on both pages.", async () => {
    const size_chevron = (): HTMLButtonElement =>
      require_element(mount_point.querySelector<HTMLButtonElement>(".prompt-box-size-toggle"), "size chevron");
    const box_is_maximized = (): boolean => mount_point.querySelector(".prompt-box")!.classList.contains("prompt-box-maximized");
    navigate({ name: "conversation_start" });
    find_button(mount_point, intent_button_label(available_intents[0]!))!.click();
    size_chevron().click();
    const maximized_on_conversation_start = box_is_maximized();

    await open_conversation();
    const maximized_on_the_conversation = box_is_maximized();
    size_chevron().click();
    navigate({ name: "conversation_start" });

    expect({
      maximized_on_conversation_start,
      maximized_on_the_conversation,
      maximized_on_conversation_start_after_minimizing_on_the_conversation: box_is_maximized(),
    }).toEqual({
      maximized_on_conversation_start: true,
      maximized_on_the_conversation: true,
      maximized_on_conversation_start_after_minimizing_on_the_conversation: false,
    });
  });
});
