import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { run_otis_tool_turn, type Otis_reply_outcome, type Tool_dispatch } from "@src/anthropic/anthropic_client_seam";
import type { Message_param, Tool_use_block } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_length, anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { create_navigate, type Navigate, type Onboarding_step, type Route } from "@src/app_router";
import { build_backup_archive } from "@src/backup/backup_archive";
import { is_any_personal_data_stored } from "@src/backup/personal_data_check";
import { read_all_object_stores, read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { determine_initial_route } from "@src/initial_route";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { locale_options } from "@src/localisation/locale";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { registered_conversation_turn } from "@src/otis/conversation_turn";
import { available_intents } from "@src/otis/otis_prose_layers";
import { render_conversation_page } from "@src/pages/conversation_page";
import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { read_active_conversation_id, set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_conversation, read_all_conversations, read_conversation_by_id } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { set_onboarding_completion_flag } from "@src/storage/onboarding_completion_flag_store";
import { read_person_information } from "@src/storage/person_information_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { fixed_action_slot, type Fixed_action_position } from "@src/ui/fixed_actions";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...original, run_otis_tool_turn: vi.fn() };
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
  await create_conversation({ conversation_id, intent_id, conversation_opening: render_conversation_opening() });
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

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  reset_document();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("fetch", async () => {
    throw new Error("The test environment has no network.");
  });
  vi.mocked(run_otis_tool_turn).mockReset();
  vi.mocked(is_any_personal_data_stored).mockReset();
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

// A route whose page needs stored state gets it here, so every route can be entered the way a person enters it.
async function prepare_state_for_every_route(parts: { onboarding_completed: boolean }): Promise<void> {
  store_API_key();
  if (parts.onboarding_completed) set_onboarding_completion_flag();
  set_active_conversation_id(
    await store_conversation({ turns: [{ user_prompt: "A question of the test.", reply_text: "A reply of the test." }] }),
  );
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

describe("The pages and the router", () => {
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
});

describe("Conversation start", () => {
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
});

describe("Turn lifecycle", () => {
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
    const effects = await effects_of_both_preferences_by_route();

    const reading_pages = ["conversation_start", "conversation"];
    expect(
      Object.entries(effects)
        .filter(([, effect]) => effect.wide_column || effect.maximized_prompt_boxes > 0)
        .map(([route_name]) => route_name),
    ).toEqual(reading_pages);
  });
});
