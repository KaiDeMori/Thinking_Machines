import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import type { Otis_reply_outcome, Tool_call_entry, Tool_dispatch } from "@src/anthropic/anthropic_client_seam";
import type { Message_create_params, Tool_use_block } from "@src/anthropic/anthropic_types";
import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { render_markdown_to_safe_html } from "@src/markdown/render_markdown";
import { registered_conversation_turn, start_conversation_turn } from "@src/otis/conversation_turn";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { find_intent_by_id, type Available_intent } from "@src/otis/otis_prose_layers";
import { person_information_write_tool_name } from "@src/otis/person_information_tool";
import { chat_notice_for, to_reply_failure } from "@src/otis/system_notices";
import { render_conversation_page } from "@src/pages/conversation_page";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import {
  create_conversation,
  read_conversation_by_id,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { tool_results_store_name } from "@src/storage/indexed_db";
import { read_person_information } from "@src/storage/person_information_store";
import { count_records } from "@src/storage/seam/database_seam";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import type {
  Active_thinking_visual,
  Thinking_visual,
  Thinking_visual_context,
} from "@src/thinking_visuals/thinking_visual";
import { create_animated_typography } from "@src/thinking_visuals/visuals/animated_typography";
import { create_away } from "@src/thinking_visuals/visuals/away";
import { create_clouds_in_the_sky } from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import { create_fractal_clouds } from "@src/thinking_visuals/visuals/fractal_clouds";
import { create_fractal_clouds_WebGL } from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";
import { create_soundscape } from "@src/thinking_visuals/visuals/soundscape";
import { fixed_action_slot, mount_route_fixed_actions } from "@src/ui/fixed_actions";

interface Model_request {
  request: Message_create_params;
  dispatch: Tool_dispatch;
  resolve: (outcome: Otis_reply_outcome) => void;
  reject: (error: Error) => void;
}

// A request to the model stays pending until the test settles it, so a test decides when a turn ends and how.
const model_stub = vi.hoisted(() => ({
  requests: [] as Model_request[],
}));

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return {
    ...original,
    create_anthropic_client: () => {
      throw new Error("A test must not create an Anthropic client.");
    },
    run_otis_tool_turn: (...call_arguments: Parameters<typeof original.run_otis_tool_turn>) =>
      new Promise<Otis_reply_outcome>((resolve, reject) => {
        const [, request, dispatch] = call_arguments;
        model_stub.requests.push({ request, dispatch, resolve, reject });
      }),
  };
});

// The development build waits five seconds before committing a turn; the stub instead lets a test hold a turn between the model's answer and its commit.
const commit_delay_stub = vi.hoisted(() => ({
  held_until: null as Promise<void> | null,
  release_hold: null as (() => void) | null,
  entered_count: 0,
}));

vi.mock("@src/dev/artificial_thinking_delay", () => ({
  apply_artificial_thinking_delay: async () => {
    commit_delay_stub.entered_count += 1;
    await commit_delay_stub.held_until;
  },
}));

// The page reads the stored tool results while it opens, to compose a ready reply, and after a reveal; while a test holds these reads, each one waits, so the test looks at the page in between.
const tool_result_read_stub = vi.hoisted(() => ({
  held_until: null as Promise<void> | null,
  release_hold: null as (() => void) | null,
  held_count: 0,
}));

vi.mock("@src/storage/tool_result_store", async (import_original) => {
  const original = await import_original<typeof import("@src/storage/tool_result_store")>();
  return {
    ...original,
    read_tool_results_for_turns: async (
      ...call_arguments: Parameters<typeof original.read_tool_results_for_turns>
    ) => {
      const hold = tool_result_read_stub.held_until;
      if (hold !== null) {
        tool_result_read_stub.held_count += 1;
        await hold;
      }
      return original.read_tool_results_for_turns(...call_arguments);
    },
  };
});

// The shelf offers whatever this list holds at the moment the page builds it.
const stub_catalog = vi.hoisted(() => ({ visuals: [] as Thinking_visual[] }));

vi.mock("@src/thinking_visuals/thinking_visual_catalog", () => ({
  thinking_visuals: stub_catalog.visuals,
  parked_thinking_visuals: [],
}));

// The scene pictures come from a generated asset tree that a fresh checkout lacks, so each scene is an image that names its scene.
vi.mock("@src/visual_representation/visual_representation_scene_image", async (import_original) => {
  const original = await import_original<typeof import("@src/visual_representation/visual_representation_scene_image")>();
  return {
    ...original,
    build_visual_representation_scene_image: (scene: string, alt_text: string) => {
      const image = document.createElement("img");
      image.dataset.scene = scene;
      image.alt = alt_text;
      return image;
    },
  };
});

vi.mock("@src/markdown/render_markdown", async (import_original) => {
  const original = await import_original<typeof import("@src/markdown/render_markdown")>();
  return { ...original, render_markdown_to_safe_html: vi.fn(original.render_markdown_to_safe_html) };
});

const API_key_for_tests = "sk-ant-key-for-tests";
const discuss_intent_id = "discuss";

interface App_instance {
  render_conversation_page: typeof render_conversation_page;
  mount_route_fixed_actions: typeof mount_route_fixed_actions;
  fixed_action_slot: typeof fixed_action_slot;
}

const first_app: App_instance = {
  render_conversation_page,
  mount_route_fixed_actions,
  fixed_action_slot,
};

// The modules of a fresh page load, which is all a reload, a closed tab, and a browser restart leave behind: no turn in flight, no unload guard, only the stored state.
let reloaded_app: App_instance | null = null;

async function load_reloaded_app(): Promise<App_instance> {
  if (reloaded_app !== null) return reloaded_app;
  vi.resetModules();
  const [page, fixed_actions, conversation_turn] = await Promise.all([
    import("@src/pages/conversation_page"),
    import("@src/ui/fixed_actions"),
    import("@src/otis/conversation_turn"),
  ]);
  if (conversation_turn.registered_conversation_turn === registered_conversation_turn) {
    throw new Error("The modules were not evaluated again, so no load was simulated.");
  }
  reloaded_app = {
    render_conversation_page: page.render_conversation_page,
    mount_route_fixed_actions: fixed_actions.mount_route_fixed_actions,
    fixed_action_slot: fixed_actions.fixed_action_slot,
  };
  return reloaded_app;
}

const visual_events: string[] = [];

function recording_visual(world_id: string, display_name: string): Thinking_visual {
  return {
    world_id,
    hint_icon: world_id,
    display_name,
    create() {
      visual_events.push(`create ${world_id}`);
      const element = document.createElement("div");
      element.dataset.visual = world_id;
      return {
        element,
        start() {
          visual_events.push(`start ${world_id}`);
        },
        finish() {
          visual_events.push(`finish ${world_id}`);
        },
        dispose() {
          visual_events.push(`dispose ${world_id}`);
          element.remove();
        },
      };
    },
  };
}

function events_of(event_name: string): string[] {
  return visual_events.filter((event) => event.startsWith(`${event_name} `));
}

async function until(condition: () => boolean): Promise<void> {
  await vi.waitFor(
    () => {
      if (!condition()) throw new Error("The awaited condition did not hold.");
    },
    { timeout: 4000, interval: 2 },
  );
}

function is_shown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function browser_asks_before_leaving(): boolean {
  const leaving_event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(leaving_event);
  return leaving_event.defaultPrevented;
}

function press_escape(): void {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
}

function discuss_intent(): Available_intent {
  const intent = find_intent_by_id(discuss_intent_id);
  if (intent === undefined) throw new Error("The discuss intent is not available.");
  return intent;
}

function hold_turns_before_commit(): void {
  commit_delay_stub.held_until = new Promise<void>((resolve) => {
    commit_delay_stub.release_hold = resolve;
  });
}

function release_held_turns(): void {
  commit_delay_stub.release_hold?.();
  commit_delay_stub.held_until = null;
  commit_delay_stub.release_hold = null;
}

function hold_tool_result_reads(): void {
  tool_result_read_stub.held_until = new Promise<void>((resolve) => {
    tool_result_read_stub.release_hold = resolve;
  });
}

function release_held_tool_result_reads(): void {
  tool_result_read_stub.release_hold?.();
  tool_result_read_stub.held_until = null;
  tool_result_read_stub.release_hold = null;
}

// The held read goes on and the next read waits, so a test steps through the page's reads one at a time.
function release_held_tool_result_read_and_hold_the_next(): void {
  release_held_tool_result_reads();
  hold_tool_result_reads();
}

async function until_tool_result_reads_held(held_count: number): Promise<void> {
  await until(() => tool_result_read_stub.held_count === held_count);
}

let message_counter = 0;

function reply_outcome(reply_text: string, entries: Tool_call_entry[] = []): Otis_reply_outcome {
  message_counter += 1;
  return {
    status: "reply_ready",
    reply_text,
    entries,
    messages: [{ role: "assistant", content: [{ type: "text", text: reply_text }] }],
    message_id: `message_${message_counter}`,
  };
}

async function take_model_request(): Promise<Model_request> {
  await until(() => model_stub.requests.length > 0);
  const model_request = model_stub.requests.shift();
  if (model_request === undefined) throw new Error("The turn sent no request to the model.");
  return model_request;
}

async function answer_with_reply(reply_text: string): Promise<void> {
  (await take_model_request()).resolve(reply_outcome(reply_text));
}

async function answer_with_failure(outcome: Otis_reply_outcome): Promise<void> {
  (await take_model_request()).resolve(outcome);
}

async function answer_with_exception(error_message: string): Promise<void> {
  (await take_model_request()).reject(new Error(error_message));
}

const person_information_tool_use = {
  type: "tool_use",
  id: "toolu_person_information",
  name: person_information_write_tool_name,
  input: { full_content: "A read of the person staged during the turn" },
} as Tool_use_block;

const stub_tool_entry: Tool_call_entry = {
  tool_name: "stub_tool",
  tool_use_id: "toolu_stub_tool",
  call_input: {},
  result: { outcome: "ok", record: { value: 1 } },
};

interface Seed_turn {
  prompt: string;
  reply: string;
  status: Stored_turn["turn_status"];
}

function stored_turn_from(seed_turn: Seed_turn, turn_index: number): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: discuss_intent_id,
    user_prompt: seed_turn.prompt,
    turn_status: seed_turn.status,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, turn_index)).toISOString(),
    messages: [
      { role: "user", content: seed_turn.prompt },
      { role: "assistant", content: [{ type: "text", text: seed_turn.reply }] },
    ],
    message_id: `seed_message_${turn_index}`,
  };
}

async function seed_conversation(seed_turns: Seed_turn[]): Promise<string> {
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: discuss_intent_id,
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  for (const [turn_index, seed_turn] of seed_turns.entries()) {
    await commit_conversation_turn({
      conversation_id,
      turn: stored_turn_from(seed_turn, turn_index),
      tool_results: [],
      staged_steps: [],
    });
  }
  set_active_conversation_id(conversation_id);
  return conversation_id;
}

async function stored_turn_statuses(conversation_id: string): Promise<string[]> {
  const conversation = await read_conversation_by_id(conversation_id);
  return (conversation?.turns ?? []).map((turn) => turn.turn_status);
}

interface Stored_traces_of_turn {
  turn_count: number | undefined;
  tool_result_count: number;
  person_information: string | null;
}

async function stored_traces_of_turn(conversation_id: string): Promise<Stored_traces_of_turn> {
  const conversation = await read_conversation_by_id(conversation_id);
  return {
    turn_count: conversation?.turns.length,
    tool_result_count: await count_records({ store_name: tool_results_store_name }),
    person_information: await read_person_information(),
  };
}

class Conversation_page_view {
  readonly app: App_instance;
  readonly mount_point: HTMLElement;

  constructor(app: App_instance, mount_point: HTMLElement) {
    this.app = app;
    this.mount_point = mount_point;
  }

  private find<Element_type extends Element>(selector: string, root: ParentNode = this.mount_point): Element_type {
    const found = root.querySelector<Element_type>(selector);
    if (found === null) throw new Error(`The page has no element matching "${selector}".`);
    return found;
  }

  get waiting_kind(): string {
    return this.waiting_area.dataset.waitingKind ?? "idle";
  }

  get waiting_area(): HTMLElement {
    return this.find(".waiting-area");
  }

  get conversation_view(): HTMLElement {
    return this.find(".conversation-view");
  }

  get reply_text(): string {
    return (this.find(".otis-reply").textContent ?? "").trim();
  }

  get turn_prompt_text(): string {
    return (this.find(".turn-prompt-text").textContent ?? "").trim();
  }

  get position_label(): string {
    const select = this.find<HTMLSelectElement>(".page-selector select", this.bottom_right_slot);
    return (select.options[select.selectedIndex]?.textContent ?? "").trim();
  }

  get flip_back_button(): HTMLButtonElement {
    return this.find(".page-selector button:first-of-type", this.bottom_right_slot);
  }

  get bottom_right_slot(): HTMLElement {
    return this.app.fixed_action_slot("bottom_right");
  }

  get prompt_box(): HTMLElement {
    return this.find(".prompt-box");
  }

  get prompt_input(): HTMLTextAreaElement {
    return this.find(".prompt-box textarea");
  }

  get send_button(): HTMLButtonElement {
    return this.find(".prompt-box button[data-send-shortcut]");
  }

  get shelf(): HTMLElement {
    return this.find(".thinking-visual-shelf");
  }

  get shelf_buttons(): HTMLButtonElement[] {
    return Array.from(this.shelf.querySelectorAll<HTMLButtonElement>(".thinking-visual-shelf__button"));
  }

  get failure_notice(): HTMLElement {
    return this.find(".waiting-area .system-notice");
  }

  get failure_detail(): HTMLElement {
    return this.find(".waiting-area .waiting-failure-detail");
  }

  get bottom_centre_slot(): HTMLElement {
    return this.app.fixed_action_slot("bottom_centre");
  }

  get page_reveal_button(): HTMLButtonElement {
    return this.find(".fixed-action-reveal", this.bottom_centre_slot);
  }

  get state_line(): HTMLElement {
    return this.find(".fixed-action-state-line", this.bottom_centre_slot);
  }

  get page_selector(): HTMLElement {
    return this.find(".page-selector", this.bottom_right_slot);
  }

  get sort_conversation_button(): HTMLButtonElement {
    const label = current_UI_strings().conversation.sort_conversation;
    const button = Array.from(this.app.fixed_action_slot("top_right").querySelectorAll("button")).find(
      (candidate) => candidate.textContent === label,
    );
    if (button === undefined) throw new Error("The page offers no Sort conversation.");
    return button;
  }

  get overlay(): HTMLElement {
    return this.find(".thinking-visual-overlay");
  }

  get overlay_host(): HTMLElement {
    return this.find(".thinking-visual-overlay-host");
  }

  get overlay_reveal_button(): HTMLButtonElement {
    return this.find(".thinking-visual-overlay-reveal");
  }

  scene_image(scene: string): HTMLImageElement {
    return this.find(`img[data-scene="${scene}"]`);
  }

  shelf_button_at(position: number): HTMLButtonElement {
    const button = this.shelf_buttons[position];
    if (button === undefined) throw new Error(`The shelf has no button at position ${position}.`);
    return button;
  }
}

const mount_points: HTMLElement[] = [];

// Returns at once, while the page reads what it opens with; open_conversation_page waits until the page is mounted.
function start_opening_conversation_page(app: App_instance = first_app): Conversation_page_view {
  for (const stale_mount_point of mount_points.splice(0)) stale_mount_point.remove();
  const mount_point = document.createElement("main");
  document.body.append(mount_point);
  mount_points.push(mount_point);
  const navigate = (): void => {};
  app.mount_route_fixed_actions({ name: "conversation" }, navigate);
  app.render_conversation_page(mount_point, navigate);
  return new Conversation_page_view(app, mount_point);
}

async function open_conversation_page(app: App_instance = first_app): Promise<Conversation_page_view> {
  const view = start_opening_conversation_page(app);
  await until(() => view.mount_point.querySelector(".waiting-area") !== null);
  return view;
}

// The router remounts the fixed actions and replaces the page, while the left page's closures stay alive for as long as their promises are pending.
function leave_page(view: Conversation_page_view): void {
  view.app.mount_route_fixed_actions({ name: "home" }, () => {});
  view.mount_point.remove();
}

async function wait_for_kind(view: Conversation_page_view, kind: string): Promise<void> {
  await until(() => view.waiting_kind === kind);
}

async function send_prompt(view: Conversation_page_view, prompt_text: string): Promise<void> {
  view.prompt_input.value = prompt_text;
  view.prompt_input.dispatchEvent(new Event("input", { bubbles: true }));
  view.send_button.click();
  await wait_for_kind(view, "thinking");
}

async function click_show_me(view: Conversation_page_view, button: HTMLButtonElement): Promise<void> {
  button.click();
  await until(() => view.waiting_kind === "idle" && !view.page_reveal_button.disabled);
}

async function reveal_with_page_show_me(view: Conversation_page_view): Promise<void> {
  await click_show_me(view, view.page_reveal_button);
}

async function reveal_with_overlay_show_me(view: Conversation_page_view): Promise<void> {
  await click_show_me(view, view.overlay_reveal_button);
}

// Every Show me a person could click: the page's and the overlay's, while shown.
function shown_show_me_buttons(): HTMLButtonElement[] {
  const reveal_label = current_UI_strings().conversation.reveal_button;
  return Array.from(document.querySelectorAll("button")).filter(
    (button) => button.textContent === reveal_label && is_shown(button),
  );
}

// A person clicks what is shown: each shown Show me takes one click, and the count says how many clicks landed.
function click_shown_show_me(): number {
  const shown_buttons = shown_show_me_buttons();
  for (const button of shown_buttons) button.click();
  return shown_buttons.length;
}

function reply_was_composed(reply_text: string): boolean {
  return vi.mocked(render_markdown_to_safe_html).mock.calls.some(([markdown]) => markdown === reply_text);
}

interface Page_arrangement {
  state_line: boolean;
  visual_shelf: boolean;
  prompt_box: boolean;
  conversation_view: boolean;
  page_selector: boolean;
  sort_conversation: boolean;
  looking_into_the_distance: boolean;
  turning_to_you: boolean;
  show_me: boolean;
}

// Which parts of the page are shown.
function page_arrangement(view: Conversation_page_view): Page_arrangement {
  return {
    state_line: is_shown(view.state_line),
    visual_shelf: is_shown(view.shelf),
    prompt_box: is_shown(view.prompt_box),
    conversation_view: is_shown(view.conversation_view),
    page_selector: is_shown(view.page_selector),
    sort_conversation: is_shown(view.sort_conversation_button),
    looking_into_the_distance: is_shown(view.scene_image("looking_into_the_distance")),
    turning_to_you: is_shown(view.scene_image("turning_to_you")),
    show_me: is_shown(view.page_reveal_button),
  };
}

const arrangement_while_thinking: Page_arrangement = {
  state_line: true,
  visual_shelf: true,
  prompt_box: false,
  conversation_view: false,
  page_selector: false,
  sort_conversation: false,
  looking_into_the_distance: true,
  turning_to_you: false,
  show_me: false,
};

const arrangement_in_ready: Page_arrangement = { ...arrangement_while_thinking, visual_shelf: false, show_me: true };

interface Reply_being_composed {
  view: Conversation_page_view;
  conversation_id: string;
}

// Each way into `ready` leaves the page with its read of the stored tool results for the ready reply held, so the reply is not composed yet.
interface Way_into_ready {
  way: string;
  reply_text: string;
  hold_the_page_while_it_composes_the_reply: () => Promise<Reply_being_composed>;
  arrangement_while_composing: Page_arrangement;
}

const reply_waiting_in_storage = "A reply that waits in storage for Show me";
const reply_of_the_running_turn = "A reply that ends the running turn";

const ways_into_ready: Way_into_ready[] = [
  {
    way: "the conversation page opens in `ready`",
    reply_text: reply_waiting_in_storage,
    hold_the_page_while_it_composes_the_reply: async () => {
      const conversation_id = await seed_conversation([
        { prompt: "First question", reply: "First answer", status: "complete" },
        { prompt: "Second question", reply: reply_waiting_in_storage, status: "ready_to_reveal" },
      ]);
      hold_tool_result_reads();
      const view = start_opening_conversation_page();
      // The first read is the one for the complete turns, before the page is mounted; the second is the one for the ready reply.
      await until_tool_result_reads_held(1);
      release_held_tool_result_read_and_hold_the_next();
      await until_tool_result_reads_held(2);
      return { view, conversation_id };
    },
    arrangement_while_composing: { ...arrangement_in_ready, show_me: false },
  },
  {
    way: "a turn ends in `reply_ready`",
    reply_text: reply_of_the_running_turn,
    hold_the_page_while_it_composes_the_reply: async () => {
      const conversation_id = await seed_conversation([
        { prompt: "First question", reply: "First answer", status: "complete" },
      ]);
      const view = await open_conversation_page();
      await send_prompt(view, "Second question");
      hold_tool_result_reads();
      await answer_with_reply(reply_of_the_running_turn);
      await until_tool_result_reads_held(1);
      return { view, conversation_id };
    },
    arrangement_while_composing: arrangement_while_thinking,
  },
];

function start_turn_in_the_background(conversation_id: string): void {
  start_conversation_turn({
    api_key: API_key_for_tests,
    conversation_id,
    intent: discuss_intent(),
    user_prompt: "A question",
  });
}

interface Opening_case {
  opens_in: string;
  prepare_conversation: () => Promise<void>;
  // The page reads the stored tool results once for the complete turns, and in `ready` once more for the ready reply.
  tool_result_reads_while_opening: number;
}

const opening_cases: Opening_case[] = [
  {
    opens_in: "idle",
    prepare_conversation: async () => {
      await seed_conversation([{ prompt: "A question", reply: "A reply", status: "complete" }]);
    },
    tool_result_reads_while_opening: 1,
  },
  {
    opens_in: "thinking",
    prepare_conversation: async () => {
      start_turn_in_the_background(await seed_conversation([]));
    },
    tool_result_reads_while_opening: 1,
  },
  {
    opens_in: "failed",
    prepare_conversation: async () => {
      const conversation_id = await seed_conversation([]);
      start_turn_in_the_background(conversation_id);
      await answer_with_failure({ status: "request_unreachable", message: "No route to the model" });
      await registered_conversation_turn(conversation_id)?.result;
    },
    tool_result_reads_while_opening: 1,
  },
  {
    opens_in: "ready",
    prepare_conversation: async () => {
      await seed_conversation([{ prompt: "A question", reply: "A reply", status: "ready_to_reveal" }]);
    },
    tool_result_reads_while_opening: 2,
  },
];

interface Show_me_observation {
  show_me_shown: boolean;
  ready_mark: boolean;
  show_me_focused: boolean;
}

// One observation after every change to a `hidden` attribute, to the waiting area's mark, or to the elements in the document: a step that changes Show me apart from the mark leaves an observation in which the two disagree.
function record_show_me_against_ready_mark(app: App_instance): { observations: Show_me_observation[]; stop: () => void } {
  const observations: Show_me_observation[] = [];
  const observe = (): void => {
    const reveal_button = app.fixed_action_slot("bottom_centre").querySelector<HTMLButtonElement>(".fixed-action-reveal");
    const waiting_area = document.querySelector<HTMLElement>(".waiting-area");
    observations.push({
      show_me_shown: reveal_button !== null && !reveal_button.hidden,
      ready_mark: waiting_area?.dataset.waitingKind === "ready",
      show_me_focused: reveal_button !== null && document.activeElement === reveal_button,
    });
  };
  const observer = new MutationObserver(observe);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["hidden", "data-waiting-kind"],
  });
  return {
    observations,
    stop: () => {
      if (observer.takeRecords().length > 0) observe();
      observer.disconnect();
    },
  };
}

function without_repeats<Value>(values: Value[]): Value[] {
  return values.filter((value, index) => index === 0 || value !== values[index - 1]);
}

async function settle_all_turns(): Promise<void> {
  release_held_turns();
  await until(() => {
    for (const pending_request of model_stub.requests.splice(0)) {
      pending_request.resolve({ status: "request_unreachable", message: "The test ended." });
    }
    return !browser_asks_before_leaving();
  });
}

function clear_fixed_actions(app: App_instance): void {
  app.mount_route_fixed_actions({ name: "home" }, () => {});
  const positions: Parameters<typeof fixed_action_slot>[0][] = [
    "top_left",
    "top_right",
    "bottom_left",
    "bottom_centre",
    "bottom_right",
  ];
  for (const position of positions) app.fixed_action_slot(position).replaceChildren();
}

interface Fresh_page_load_observation extends Stored_traces_of_turn {
  waiting_area_shown: boolean;
  prompt_box_shown: boolean;
}

// The reply is in memory and paid for while the commit has not run: the one moment in which a turn holds everything it would store.
async function observe_store_with_uncommitted_reply_across_fresh_page_load(): Promise<Fresh_page_load_observation> {
  const conversation_id = await seed_conversation([]);
  const first_view = await open_conversation_page();
  await send_prompt(first_view, "A question");
  const model_request = await take_model_request();
  await model_request.dispatch(person_information_tool_use);
  hold_turns_before_commit();
  model_request.resolve(reply_outcome("A reply", [stub_tool_entry]));
  await until(() => commit_delay_stub.entered_count === 1);
  leave_page(first_view);
  const fresh_view = await open_conversation_page(await load_reloaded_app());
  const waiting_area_shown = is_shown(fresh_view.waiting_area);
  const prompt_box_shown = is_shown(fresh_view.prompt_box);
  return { ...(await stored_traces_of_turn(conversation_id)), waiting_area_shown, prompt_box_shown };
}

interface Deferred_value<Value> {
  promise: Promise<Value>;
  resolve: (value: Value) => void;
}

function deferred_value<Value>(): Deferred_value<Value> {
  let resolve_promise: (value: Value) => void = () => {};
  const promise = new Promise<Value>((resolve) => {
    resolve_promise = resolve;
  });
  return { promise, resolve: resolve_promise };
}

interface Context_requests {
  request_salient_words: Deferred_value<string[]>;
  request_away_hint: Deferred_value<string>;
  request_soundscape: Deferred_value<string>;
}

// Every request stays pending until the test delivers its result, so the test decides when a result arrives.
function recording_context(): { context: Thinking_visual_context; pending: Context_requests } {
  const pending: Context_requests = {
    request_salient_words: deferred_value<string[]>(),
    request_away_hint: deferred_value<string>(),
    request_soundscape: deferred_value<string>(),
  };
  const context: Thinking_visual_context = {
    request_salient_words() {
      return pending.request_salient_words.promise;
    },
    request_away_hint() {
      return pending.request_away_hint.promise;
    },
    request_soundscape() {
      return pending.request_soundscape.promise;
    },
  };
  return { context, pending };
}

interface Content_visual_case {
  world_id: string;
  create: (context: Thinking_visual_context) => Active_thinking_visual;
  deliver: (requests: Context_requests) => void;
  delivered_content: string;
}

const content_visual_cases: Content_visual_case[] = [
  {
    world_id: "animated_typography",
    create: create_animated_typography,
    deliver: (requests) => requests.request_salient_words.resolve(["alpha", "beta"]),
    delivered_content: "alphabeta",
  },
  {
    world_id: "away",
    create: create_away,
    deliver: (requests) => requests.request_away_hint.resolve("a quiet hint"),
    delivered_content: "a quiet hint",
  },
  {
    world_id: "soundscape",
    create: create_soundscape,
    deliver: (requests) => requests.request_soundscape.resolve("a soft suggestion"),
    delivered_content: "a soft suggestion",
  },
];

const frame_driven_visual_factories: Record<string, () => Active_thinking_visual> = {
  clouds_in_the_sky: () => create_clouds_in_the_sky(),
  fractal_clouds: () => create_fractal_clouds(),
  fractal_clouds_WebGL: () => create_fractal_clouds_WebGL(),
};

async function flush_promises(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

// A queue the test steps by hand: a frame loop that is still alive keeps a request pending, and a disposed one leaves none.
function manual_animation_frames(): { pending_count: () => number; run: (frame_count: number) => void } {
  const pending = new Map<number, FrameRequestCallback>();
  let next_handle = 1;
  let clock_milliseconds = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const handle = next_handle;
    next_handle += 1;
    pending.set(handle, callback);
    return handle;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => {
    pending.delete(handle);
  });
  return {
    pending_count: () => pending.size,
    run(frame_count) {
      for (let frame_index = 0; frame_index < frame_count; frame_index += 1) {
        clock_milliseconds += 40;
        const callbacks = Array.from(pending.values());
        pending.clear();
        for (const callback of callbacks) callback(clock_milliseconds);
      }
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("fetch", () => Promise.reject(new Error("A test must not reach the network.")));
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  sessionStorage.clear();
  write_stored_api_key(API_key_for_tests);
  model_stub.requests.length = 0;
  commit_delay_stub.entered_count = 0;
  tool_result_read_stub.held_count = 0;
  visual_events.length = 0;
  stub_catalog.visuals.splice(
    0,
    stub_catalog.visuals.length,
    recording_visual("visual_a", "Visual A"),
    recording_visual("visual_b", "Visual B"),
  );
  vi.mocked(render_markdown_to_safe_html).mockClear();
});

afterEach(async () => {
  release_held_tool_result_reads();
  await settle_all_turns();
  press_escape();
  for (const mount_point of mount_points.splice(0)) mount_point.remove();
  clear_fixed_actions(first_app);
  if (reloaded_app !== null) clear_fixed_actions(reloaded_app);
  vi.unstubAllGlobals();
});

describe("The deferred reveal", () => {
  test("Through `thinking` and `ready`, the conversation view is hidden. A reply shows when the person asks for it, and Show me marks the turn `complete` (`mark_turn_revealed`).", async () => {
    const reply_text = "A reply that shows on request";
    const conversation_id = await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const conversation_view_hidden = [!is_shown(view.conversation_view)];
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    conversation_view_hidden.push(!is_shown(view.conversation_view));
    const reply_in_page_at_ready = (view.mount_point.textContent ?? "").includes(reply_text);
    await reveal_with_page_show_me(view);
    conversation_view_hidden.push(!is_shown(view.conversation_view));
    expect({
      conversation_view_hidden,
      reply_in_page_at_ready,
      reply_after_show_me: view.reply_text,
      stored_statuses: await stored_turn_statuses(conversation_id),
    }).toEqual({
      conversation_view_hidden: [true, true, false],
      reply_in_page_at_ready: false,
      reply_after_show_me: reply_text,
      stored_statuses: ["complete"],
    });
  });

  test("The conversation page composes the reply for display while the person waits.", async () => {
    const reply_text = "A reply composed during the wait";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    const rendered_markdown = vi.mocked(render_markdown_to_safe_html).mock.calls.map(([markdown]) => markdown);
    expect(rendered_markdown.includes(reply_text)).toBe(true);
  });

  test.each(ways_into_ready)(
    "The page composes the reply for display before Show me appears, so a click on Show me cannot come before the reply is composed.",
    async (way_into_ready) => {
      const { view, conversation_id } = await way_into_ready.hold_the_page_while_it_composes_the_reply();
      // What the person meets when they reach for Show me: whether the reply is composed, whether Show me holds the focus for Enter, and how many clicks land.
      const try_show_me = (): { reply_composed: boolean; show_me_focused: boolean; clicks_landed: number } => {
        const reply_composed = reply_was_composed(way_into_ready.reply_text);
        const show_me_focused = document.activeElement === view.page_reveal_button;
        return { reply_composed, show_me_focused, clicks_landed: click_shown_show_me() };
      };
      const while_composing = try_show_me();
      release_held_tool_result_reads();
      await wait_for_kind(view, "ready");
      const once_composed = try_show_me();
      if (once_composed.clicks_landed > 0) {
        await until(() => view.waiting_kind === "idle" && !view.page_reveal_button.disabled);
      }
      // The way is part of the compared value, so that a failure names the way that broke.
      expect({
        way: way_into_ready.way,
        while_composing,
        once_composed,
        reply_after_the_click: view.reply_text,
        stored_statuses: await stored_turn_statuses(conversation_id),
      }).toEqual({
        way: way_into_ready.way,
        while_composing: { reply_composed: false, show_me_focused: false, clicks_landed: 0 },
        once_composed: { reply_composed: true, show_me_focused: true, clicks_landed: 1 },
        reply_after_the_click: way_into_ready.reply_text,
        stored_statuses: ["complete", "complete"],
      });
    },
  );

  test.each(ways_into_ready)(
    "Once the reply is composed, Show me shows it at once: it marks the turn `complete` (`mark_turn_revealed`) and shows the reply.",
    async (way_into_ready) => {
      const { view, conversation_id } = await way_into_ready.hold_the_page_while_it_composes_the_reply();
      release_held_tool_result_reads();
      await wait_for_kind(view, "ready");
      // The reads of the stored tool results stay held through the reveal, so the reply that shows is the one the page composed before Show me appeared.
      hold_tool_result_reads();
      const clicks_landed = click_shown_show_me();
      if (clicks_landed > 0) await wait_for_kind(view, "idle");
      const at_the_reveal = {
        conversation_view_shown: is_shown(view.conversation_view),
        reply: view.reply_text,
        stored_statuses: await stored_turn_statuses(conversation_id),
      };
      release_held_tool_result_reads();
      await until(() => !view.page_reveal_button.disabled);
      expect({ way: way_into_ready.way, clicks_landed, at_the_reveal }).toEqual({
        way: way_into_ready.way,
        clicks_landed: 1,
        at_the_reveal: {
          conversation_view_shown: true,
          reply: way_into_ready.reply_text,
          stored_statuses: ["complete", "complete"],
        },
      });
    },
  );

  test.each(ways_into_ready)(
    "The page composes the reply for display before Show me appears, and only Show me waits for it: the state line, the shelf of thinking visuals, the prompt box, the conversation view, the page selector, Sort conversation, and the visual representation follow the waiting state.",
    async (way_into_ready) => {
      const { view } = await way_into_ready.hold_the_page_while_it_composes_the_reply();
      const while_composing = page_arrangement(view);
      release_held_tool_result_reads();
      await wait_for_kind(view, "ready");
      expect({ way: way_into_ready.way, while_composing, once_composed: page_arrangement(view) }).toEqual({
        way: way_into_ready.way,
        while_composing: way_into_ready.arrangement_while_composing,
        once_composed: arrangement_in_ready,
      });
    },
  );

  test("Otis's replies render through one pipeline.", async () => {
    const reply_words = "A reply that carries a script";
    await seed_conversation([
      { prompt: "A question", reply: `${reply_words} <script>probe()</script>`, status: "complete" },
    ]);
    const view = await open_conversation_page();
    expect({
      reply_words_shown: view.reply_text.includes(reply_words),
      script_elements_in_reply: view.mount_point.querySelectorAll(".otis-reply script").length,
    }).toEqual({ reply_words_shown: true, script_elements_in_reply: 0 });
  });

  test("The page selector pages through `complete` turns only.", async () => {
    await seed_conversation([
      { prompt: "First question", reply: "First answer", status: "complete" },
      { prompt: "Second question", reply: "Second answer", status: "ready_to_reveal" },
    ]);
    const view = await open_conversation_page();
    await wait_for_kind(view, "ready");
    const position_before_reveal = view.position_label;
    await reveal_with_page_show_me(view);
    const position_after_reveal = view.position_label;
    view.flip_back_button.click();
    expect({
      position_before_reveal,
      position_after_reveal,
      position_after_flipping_back: view.position_label,
      prompt_after_flipping_back: view.turn_prompt_text,
    }).toEqual({
      position_before_reveal: "1 / 1",
      position_after_reveal: "2 / 2",
      position_after_flipping_back: "1 / 2",
      prompt_after_flipping_back: "First question",
    });
  });

  test("The conversation page opens in `ready` when the conversation holds a `ready_to_reveal` turn.", async () => {
    await seed_conversation([{ prompt: "A question", reply: "A reply", status: "ready_to_reveal" }]);
    const view = await open_conversation_page();
    await wait_for_kind(view, "ready");
    expect(view.waiting_kind).toBe("ready");
  });

  test("A turn in flight runs on while the person moves elsewhere in the app.", async () => {
    const conversation_id = await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const entry = registered_conversation_turn(conversation_id);
    leave_page(view);
    await answer_with_reply("A reply");
    const result = await entry?.result;
    expect({ result: result?.kind, stored_statuses: await stored_turn_statuses(conversation_id) }).toEqual({
      result: "reply_ready",
      stored_statuses: ["ready_to_reveal"],
    });
  });

  test("When the person returns, the conversation page finds the turn in flight again (`registered_conversation_turn`).", async () => {
    const conversation_id = await seed_conversation([]);
    const first_view = await open_conversation_page();
    await send_prompt(first_view, "A question");
    leave_page(first_view);
    const returned_view = await open_conversation_page();
    await wait_for_kind(returned_view, "thinking");
    expect({
      kind: returned_view.waiting_kind,
      turn_in_flight: registered_conversation_turn(conversation_id)?.settled === false,
    }).toEqual({ kind: "thinking", turn_in_flight: true });
  });

  test("An unload guard (`begin_unload_guard`) spans the turn in flight.", async () => {
    const conversation_id = await seed_conversation([]);
    start_conversation_turn({
      api_key: API_key_for_tests,
      conversation_id,
      intent: discuss_intent(),
      user_prompt: "A question",
    });
    const entry = registered_conversation_turn(conversation_id);
    const guarded_while_waiting_for_model = browser_asks_before_leaving();
    const model_request = await take_model_request();
    hold_turns_before_commit();
    model_request.resolve(reply_outcome("A reply"));
    await until(() => commit_delay_stub.entered_count === 1);
    const guarded_while_reply_is_uncommitted = browser_asks_before_leaving();
    release_held_turns();
    await entry?.result;
    expect([
      guarded_while_waiting_for_model,
      guarded_while_reply_is_uncommitted,
      browser_asks_before_leaving(),
    ]).toEqual([true, true, false]);
  });

  test("A reload ends a turn in flight, and nothing of that turn is stored.", { timeout: 60_000 }, async () => {
    expect(await observe_store_with_uncommitted_reply_across_fresh_page_load()).toEqual({
      waiting_area_shown: false,
      prompt_box_shown: true,
      turn_count: 0,
      tool_result_count: 0,
      person_information: null,
    });
  });
});

describe("The waiting states", () => {
  test("The conversation page follows the turn through `Waiting_state`: `idle`, `thinking`, `ready`, and `failed`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const observed_kinds = [view.waiting_kind];
    await send_prompt(view, "A question that fails");
    observed_kinds.push(view.waiting_kind);
    await answer_with_failure({ status: "request_unreachable", message: "No route to the model" });
    await wait_for_kind(view, "failed");
    observed_kinds.push(view.waiting_kind);
    await send_prompt(view, "A question that succeeds");
    observed_kinds.push(view.waiting_kind);
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    observed_kinds.push(view.waiting_kind);
    await reveal_with_page_show_me(view);
    observed_kinds.push(view.waiting_kind);
    expect(observed_kinds).toEqual(["idle", "thinking", "failed", "thinking", "ready", "idle"]);
  });

  test("Through `thinking` and `ready`, the visual representation looks into the distance. The reveal turns the visual representation to the person.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const hidden_scenes = (): string[] =>
      ["looking_into_the_distance", "turning_to_you"].filter((scene) => !is_shown(view.scene_image(scene)));
    await send_prompt(view, "A question");
    const while_thinking = hidden_scenes();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    const at_ready = hidden_scenes();
    await reveal_with_page_show_me(view);
    expect([while_thinking, at_ready, hidden_scenes()]).toEqual([
      ["turning_to_you"],
      ["turning_to_you"],
      ["looking_into_the_distance"],
    ]);
  });

  test("In `thinking`, the conversation page shows the state line (`conversation.thinking_state_line`) at the bottom centre. In `ready`, the state line changes (`conversation.ready_state_line`), and Show me appears beneath the state line.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const shown_in_slot = (): (string | null)[][] =>
      Array.from(view.bottom_centre_slot.children)
        .filter(is_shown)
        .map((child) => [child.className, child.textContent]);
    await send_prompt(view, "A question");
    const while_thinking = shown_in_slot();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    const text = current_UI_strings();
    expect({ while_thinking, at_ready: shown_in_slot() }).toEqual({
      while_thinking: [["fixed-action-state-line", text.conversation.thinking_state_line]],
      at_ready: [
        ["fixed-action-state-line", text.conversation.ready_state_line],
        ["fixed-action-reveal", text.conversation.reveal_button],
      ],
    });
  });

  test("Show me shows exactly while the waiting area carries the `ready` mark, and it takes focus when it appears.", async () => {
    await seed_conversation([{ prompt: "First question", reply: "First answer", status: "ready_to_reveal" }]);
    const recording = record_show_me_against_ready_mark(first_app);
    try {
      const view = await open_conversation_page();
      await wait_for_kind(view, "ready");
      await reveal_with_page_show_me(view);
      await send_prompt(view, "Second question");
      await answer_with_reply("Second answer");
      await wait_for_kind(view, "ready");
      await reveal_with_page_show_me(view);
    } finally {
      recording.stop();
    }
    const observations = recording.observations;
    expect({
      show_me_apart_from_the_mark: observations.filter(
        (observation) => observation.show_me_shown !== observation.ready_mark,
      ),
      show_me_shown_in_order: without_repeats(observations.map((observation) => observation.show_me_shown)),
      focused_as_show_me_appears: observations
        .filter((observation, index) => observation.show_me_shown && observations[index - 1]?.show_me_shown !== true)
        .map((observation) => observation.show_me_focused),
    }).toEqual({
      show_me_apart_from_the_mark: [],
      show_me_shown_in_order: [false, true, false, true, false],
      focused_as_show_me_appears: [true, true],
    });
  });

  test.each(opening_cases)("While the conversation page opens, Show me is hidden in every waiting state.", async (opening_case) => {
    await opening_case.prepare_conversation();
    hold_tool_result_reads();
    const view = start_opening_conversation_page();
    const show_me_shown_while_opening: boolean[] = [];
    for (let read_number = 1; read_number <= opening_case.tool_result_reads_while_opening; read_number += 1) {
      await until_tool_result_reads_held(read_number);
      show_me_shown_while_opening.push(shown_show_me_buttons().length > 0);
      if (read_number < opening_case.tool_result_reads_while_opening) release_held_tool_result_read_and_hold_the_next();
      else release_held_tool_result_reads();
    }
    await until(
      () => view.mount_point.querySelector(".waiting-area") !== null && view.waiting_kind === opening_case.opens_in,
    );
    expect({
      opens_in: opening_case.opens_in,
      show_me_shown_while_opening,
      show_me_shown_once_open: is_shown(view.page_reveal_button),
    }).toEqual({
      opens_in: opening_case.opens_in,
      show_me_shown_while_opening: new Array<boolean>(opening_case.tool_result_reads_while_opening).fill(false),
      show_me_shown_once_open: opening_case.opens_in === "ready",
    });
  });

  test("In `failed`, the conversation page shows the latest `complete` turn, the failure line (`conversation.turn_failed`) with the failure beneath it, and the prompt box with the person's text.", async () => {
    const prompt_text = "Words the person typed";
    const failure_detail = "The model could not be reached";
    await seed_conversation([
      { prompt: "First question", reply: "First answer", status: "complete" },
      { prompt: "Second question", reply: "Second answer", status: "complete" },
    ]);
    const view = await open_conversation_page();
    await send_prompt(view, prompt_text);
    await answer_with_exception(failure_detail);
    await wait_for_kind(view, "failed");
    const shown_in_waiting_area = Array.from(view.waiting_area.children)
      .filter(is_shown)
      .map((child) => child.textContent);
    expect({
      conversation_view_shown: is_shown(view.conversation_view),
      prompt: view.turn_prompt_text,
      reply: view.reply_text,
      shown_in_waiting_area,
      prompt_box_shown: is_shown(view.prompt_box),
      typed_text: view.prompt_input.value,
    }).toEqual({
      conversation_view_shown: true,
      prompt: "Second question",
      reply: "Second answer",
      shown_in_waiting_area: [current_UI_strings().conversation.turn_failed, failure_detail],
      prompt_box_shown: true,
      typed_text: prompt_text,
    });
  });

  test("In `idle`, the conversation page shows the latest `complete` turn.", async () => {
    await seed_conversation([
      { prompt: "First question", reply: "First answer", status: "complete" },
      { prompt: "Second question", reply: "Second answer", status: "complete" },
    ]);
    const view = await open_conversation_page();
    expect({
      kind: view.waiting_kind,
      conversation_view_shown: is_shown(view.conversation_view),
      prompt: view.turn_prompt_text,
      reply: view.reply_text,
    }).toEqual({
      kind: "idle",
      conversation_view_shown: true,
      prompt: "Second question",
      reply: "Second answer",
    });
  });

  test("A `reply_failed` shows as its system notice (`chat_notice_for`).", async () => {
    const failure_outcome = { status: "provider_transient", http_status: 503, message: "Upstream unavailable" } as const;
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_failure(failure_outcome);
    await wait_for_kind(view, "failed");
    const expected_notice = document.createElement("div");
    expected_notice.innerHTML = render_markdown_to_safe_html(chat_notice_for(to_reply_failure(failure_outcome)));
    expect({
      notice_html: view.failure_notice.innerHTML,
      notice_shown: is_shown(view.failure_notice),
      detail_shown: is_shown(view.failure_detail),
    }).toEqual({ notice_html: expected_notice.innerHTML, notice_shown: true, detail_shown: false });
  });
});

describe("The thinking visuals", () => {
  test("The shelf offers the thinking visuals while the turn is `thinking`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const shelf_shown = [is_shown(view.shelf)];
    await send_prompt(view, "A question");
    shelf_shown.push(is_shown(view.shelf));
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    shelf_shown.push(is_shown(view.shelf));
    expect(shelf_shown).toEqual([false, true, false]);
  });

  test("A click on a shelf button starts that visual in the thinking visual overlay.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(1).click();
    expect({
      events: visual_events,
      hosted_visual: view.overlay_host.firstElementChild?.getAttribute("data-visual"),
    }).toEqual({ events: ["create visual_b", "start visual_b"], hosted_visual: "visual_b" });
  });

  test("While a visual runs, the overlay makes the page beneath it inert.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    const page_parts = Array.from(view.mount_point.children).filter((child) => child !== view.overlay);
    expect({
      page_parts_found: page_parts.length > 0,
      all_inert: page_parts.every((part) => part instanceof HTMLElement && part.inert),
    }).toEqual({ page_parts_found: true, all_inert: true });
  });

  test("While a visual runs, the overlay locks the document's scrolling.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const overflow_before = document.documentElement.style.overflow;
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    const overflow_while_running = document.documentElement.style.overflow;
    press_escape();
    expect([overflow_before, overflow_while_running, document.documentElement.style.overflow]).toEqual([
      "",
      "hidden",
      "",
    ]);
  });

  test("The result of that request arrives later.", async () => {
    const content_by_world: Record<string, { at_start: string; after_arrival: string }> = {};
    for (const content_case of content_visual_cases) {
      const running = recording_context();
      const visual = content_case.create(running.context);
      document.body.append(visual.element);
      visual.start();
      const at_start = (visual.element.textContent ?? "").trim();
      content_case.deliver(running.pending);
      await flush_promises();
      content_by_world[content_case.world_id] = { at_start, after_arrival: (visual.element.textContent ?? "").trim() };
      visual.dispose();
    }
    expect(content_by_world).toEqual(
      Object.fromEntries(
        content_visual_cases.map((content_case) => [
          content_case.world_id,
          { at_start: "", after_arrival: content_case.delivered_content },
        ]),
      ),
    );
  });

  test("In the life cycle step `finish`, when the turn enters `ready`, the overlay calls `finish` and its Show me appears. Until the overlay calls `dispose`, the visual runs on. Show me ends the visual, the overlay calls `dispose`, and the reply shows.", async () => {
    const reply_text = "A reply that shows on Show me";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    const overlay_snapshot = (): Record<string, boolean | number> => ({
      finishes: events_of("finish").length,
      disposals: events_of("dispose").length,
      hosted: view.overlay_host.firstElementChild?.getAttribute("data-visual") === "visual_a",
      overlay_shown: is_shown(view.overlay),
      show_me_shown: is_shown(view.overlay_reveal_button),
    });
    const while_thinking = overlay_snapshot();
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    const at_ready = overlay_snapshot();
    await reveal_with_overlay_show_me(view);
    expect({
      while_thinking,
      at_ready,
      disposals: events_of("dispose"),
      overlay_shown: is_shown(view.overlay),
      conversation_view_shown: is_shown(view.conversation_view),
      reply_text: view.reply_text,
    }).toEqual({
      while_thinking: { finishes: 0, disposals: 0, hosted: true, overlay_shown: true, show_me_shown: false },
      at_ready: { finishes: 1, disposals: 0, hosted: true, overlay_shown: true, show_me_shown: true },
      disposals: ["dispose visual_a"],
      overlay_shown: false,
      conversation_view_shown: true,
      reply_text,
    });
  });

  test.each([
    ["`Escape` ends the visual, and the overlay calls `dispose`.", press_escape],
    [
      "A failed turn ends the visual, and the overlay calls `dispose`.",
      async (view: Conversation_page_view) => {
        await answer_with_failure({ status: "request_unreachable", message: "No route to the model" });
        await wait_for_kind(view, "failed");
      },
    ],
  ] as const)("%s", async (_title, leave_the_visual) => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    await leave_the_visual(view);
    expect({ disposals: events_of("dispose"), overlay_shown: is_shown(view.overlay) }).toEqual({
      disposals: ["dispose visual_a"],
      overlay_shown: false,
    });
  });

  test("Until the overlay calls `dispose`, the visual's animation frames run on.", () => {
    const frames = manual_animation_frames();
    try {
      const outcomes: Record<string, { running_after_finish: boolean; pending_after_dispose: number }> = {};
      for (const [world_id, create_visual] of Object.entries(frame_driven_visual_factories)) {
        const visual = create_visual();
        document.body.append(visual.element);
        visual.start();
        frames.run(3);
        visual.finish();
        frames.run(3);
        const running_after_finish = frames.pending_count() > 0;
        visual.dispose();
        frames.run(3);
        outcomes[world_id] = { running_after_finish, pending_after_dispose: frames.pending_count() };
      }
      expect(outcomes).toEqual(
        Object.fromEntries(
          Object.keys(frame_driven_visual_factories).map((world_id) => [
            world_id,
            { running_after_finish: true, pending_after_dispose: 0 },
          ]),
        ),
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
