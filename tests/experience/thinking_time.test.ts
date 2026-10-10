import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { readFileSync } from "node:fs";
import { join } from "node:path";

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
import {
  create_thinking_visual_overlay,
  type Thinking_visual_overlay,
} from "@src/thinking_visuals/thinking_visual_overlay";
import { create_animated_typography } from "@src/thinking_visuals/visuals/animated_typography";
import { create_away } from "@src/thinking_visuals/visuals/away";
import { blank_screen_world_id, create_blank_screen } from "@src/thinking_visuals/visuals/blank_screen";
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
  request_count: 0,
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
        model_stub.request_count += 1;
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
  registered_conversation_turn: typeof registered_conversation_turn;
}

const first_app: App_instance = {
  render_conversation_page,
  mount_route_fixed_actions,
  fixed_action_slot,
  registered_conversation_turn,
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
    registered_conversation_turn: conversation_turn.registered_conversation_turn,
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

async function let_time_pass(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 40));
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

function visual_mark_is_set(): boolean {
  return document.documentElement.hasAttribute("data-thinking-visual-active");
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
    return (this.find(".conversation-flip-controls span").textContent ?? "").trim();
  }

  get flip_back_button(): HTMLButtonElement {
    return this.find(".conversation-flip-controls button:first-of-type");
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

  get shelf_captions(): string[] {
    return Array.from(this.shelf.querySelectorAll(".thinking-visual-shelf__caption")).map(
      (caption) => caption.textContent ?? "",
    );
  }

  get failure_line(): HTMLElement {
    const line = Array.from(this.waiting_area.children).find((child) => child.tagName === "P");
    if (!(line instanceof HTMLElement)) throw new Error("The waiting area has no failure line.");
    return line;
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

  get state_line(): HTMLElement {
    return this.find(".fixed-action-state-line", this.bottom_centre_slot);
  }

  get page_reveal_button(): HTMLButtonElement {
    return this.find(".fixed-action-reveal", this.bottom_centre_slot);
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

const applied_stylesheets: HTMLStyleElement[] = [];

// The test environment drops every stylesheet import, so a test that needs computed style applies the production stylesheet itself.
function apply_production_stylesheets(...file_names: string[]): void {
  const stylesheet = document.createElement("style");
  stylesheet.textContent = file_names
    .map((file_name) => readFileSync(join(import.meta.dirname, "../../src/styles", file_name), "utf8"))
    .join("\n");
  document.head.append(stylesheet);
  applied_stylesheets.push(stylesheet);
}

async function open_conversation_page(app: App_instance = first_app): Promise<Conversation_page_view> {
  for (const stale_mount_point of mount_points.splice(0)) stale_mount_point.remove();
  const mount_point = document.createElement("main");
  document.body.append(mount_point);
  mount_points.push(mount_point);
  const navigate = (): void => {};
  app.mount_route_fixed_actions({ name: "conversation" }, navigate);
  app.render_conversation_page(mount_point, navigate);
  await until(() => mount_point.querySelector(".waiting-area") !== null);
  return new Conversation_page_view(app, mount_point);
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

interface Ready_turn_observation {
  kind: string;
  show_me_shown: boolean;
  stored_statuses: string[];
}

// Reload, closed tab, and browser restart all end in the same place for the page: a page load that has nothing but the stored state.
async function observe_ready_turn_after_fresh_page_load(options: {
  forgets_session_storage: boolean;
}): Promise<Ready_turn_observation> {
  const conversation_id = await seed_conversation([]);
  const first_view = await open_conversation_page();
  await send_prompt(first_view, "A question");
  await answer_with_reply("A reply");
  await wait_for_kind(first_view, "ready");
  leave_page(first_view);
  if (options.forgets_session_storage) sessionStorage.clear();
  const fresh_view = await open_conversation_page(await load_reloaded_app());
  await wait_for_kind(fresh_view, "ready");
  return {
    kind: fresh_view.waiting_kind,
    show_me_shown: is_shown(fresh_view.page_reveal_button),
    stored_statuses: await stored_turn_statuses(conversation_id),
  };
}

interface In_flight_turn_observation {
  turn_in_flight_before: boolean;
  turn_in_flight_after: boolean;
  waiting_area_shown: boolean;
  prompt_box_shown: boolean;
}

async function observe_turn_in_flight_across_fresh_page_load(): Promise<In_flight_turn_observation> {
  const conversation_id = await seed_conversation([]);
  const first_view = await open_conversation_page();
  await send_prompt(first_view, "A question");
  const turn_in_flight_before = registered_conversation_turn(conversation_id)?.settled === false;
  leave_page(first_view);
  const fresh_app = await load_reloaded_app();
  const fresh_view = await open_conversation_page(fresh_app);
  return {
    turn_in_flight_before,
    turn_in_flight_after: fresh_app.registered_conversation_turn(conversation_id) !== null,
    waiting_area_shown: is_shown(fresh_view.waiting_area),
    prompt_box_shown: is_shown(fresh_view.prompt_box),
  };
}

// The reply is in memory and paid for while the commit has not run: the one moment in which a turn holds everything it would store.
async function observe_store_with_uncommitted_reply_across_fresh_page_load(): Promise<Stored_traces_of_turn> {
  const conversation_id = await seed_conversation([]);
  const first_view = await open_conversation_page();
  await send_prompt(first_view, "A question");
  const model_request = await take_model_request();
  await model_request.dispatch(person_information_tool_use);
  hold_turns_before_commit();
  model_request.resolve(reply_outcome("A reply", [stub_tool_entry]));
  await until(() => commit_delay_stub.entered_count === 1);
  leave_page(first_view);
  await open_conversation_page(await load_reloaded_app());
  return stored_traces_of_turn(conversation_id);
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
function recording_context(): { context: Thinking_visual_context; requested: string[]; pending: Context_requests } {
  const requested: string[] = [];
  const pending: Context_requests = {
    request_salient_words: deferred_value<string[]>(),
    request_away_hint: deferred_value<string>(),
    request_soundscape: deferred_value<string>(),
  };
  const context: Thinking_visual_context = {
    request_salient_words() {
      requested.push("request_salient_words");
      return pending.request_salient_words.promise;
    },
    request_away_hint() {
      requested.push("request_away_hint");
      return pending.request_away_hint.promise;
    },
    request_soundscape() {
      requested.push("request_soundscape");
      return pending.request_soundscape.promise;
    },
  };
  return { context, requested, pending };
}

interface Content_visual_case {
  world_id: string;
  create: (context: Thinking_visual_context) => Active_thinking_visual;
  request_name: keyof Context_requests;
  deliver: (requests: Context_requests) => void;
  delivered_content: string;
}

const content_visual_cases: Content_visual_case[] = [
  {
    world_id: "animated_typography",
    create: create_animated_typography,
    request_name: "request_salient_words",
    deliver: (requests) => requests.request_salient_words.resolve(["alpha", "beta"]),
    delivered_content: "alphabeta",
  },
  {
    world_id: "away",
    create: create_away,
    request_name: "request_away_hint",
    deliver: (requests) => requests.request_away_hint.resolve("a quiet hint"),
    delivered_content: "a quiet hint",
  },
  {
    world_id: "soundscape",
    create: create_soundscape,
    request_name: "request_soundscape",
    deliver: (requests) => requests.request_soundscape.resolve("a soft suggestion"),
    delivered_content: "a soft suggestion",
  },
];

const frame_driven_visual_factories: Record<string, () => Active_thinking_visual> = {
  clouds_in_the_sky: () => create_clouds_in_the_sky(),
  fractal_clouds: () => create_fractal_clouds(),
  fractal_clouds_WebGL: () => create_fractal_clouds_WebGL(),
};

const visual_factories: Record<string, (context: Thinking_visual_context) => Active_thinking_visual> = {
  blank_screen: () => create_blank_screen(),
  ...frame_driven_visual_factories,
  ...Object.fromEntries(content_visual_cases.map((content_case) => [content_case.world_id, content_case.create])),
};

interface Phase_trace {
  before_start: string | undefined;
  after_start: string | undefined;
  after_finish: string | undefined;
  start_result: unknown;
}

function trace_phases(create_visual: (context: Thinking_visual_context) => Active_thinking_visual): Phase_trace {
  const visual = create_visual(recording_context().context);
  document.body.append(visual.element);
  const before_start = visual.element.dataset.phase;
  const start_result: unknown = visual.start();
  const after_start = visual.element.dataset.phase;
  visual.finish();
  const after_finish = visual.element.dataset.phase;
  visual.dispose();
  return { before_start, after_start, after_finish, start_result };
}

function per_visual<Result>(describe_trace: (trace: Phase_trace) => Result): Record<string, Result> {
  return Object.fromEntries(
    Object.entries(visual_factories).map(([world_id, create_visual]) => [
      world_id,
      describe_trace(trace_phases(create_visual)),
    ]),
  );
}

function every_visual_is<Value>(value: Value): Record<string, Value> {
  return Object.fromEntries(Object.keys(visual_factories).map((world_id) => [world_id, value]));
}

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

function probe_active_visual(): Active_thinking_visual {
  return {
    element: document.createElement("div"),
    start: () => {},
    finish: () => {},
    dispose: () => {},
  };
}

// Mounted in a container of its own, so its inert background is only that container and not the pages of other tests.
function standalone_overlay(
  visual_context: Thinking_visual_context = recording_context().context,
): Thinking_visual_overlay {
  const overlay = create_thinking_visual_overlay({ reveal_label: "Show me", on_reveal: () => {}, visual_context });
  const container = document.createElement("div");
  container.append(overlay.element);
  document.body.append(container);
  mount_points.push(container);
  return overlay;
}

function placement_of(element: Element): string {
  const style = getComputedStyle(element);
  return `${style.position} ${inset_of(style)}`;
}

function inset_of(style: CSSStyleDeclaration): string {
  const shorthand = style.getPropertyValue("inset");
  if (shorthand !== "") return shorthand;
  const sides = [style.top, style.right, style.bottom, style.left];
  return sides.every((side) => side === sides[0]) ? (sides[0] ?? "") : sides.join(" ");
}

beforeEach(() => {
  vi.stubGlobal("fetch", () => Promise.reject(new Error("A test must not reach the network.")));
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  sessionStorage.clear();
  write_stored_api_key(API_key_for_tests);
  model_stub.requests.length = 0;
  model_stub.request_count = 0;
  commit_delay_stub.entered_count = 0;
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
  await settle_all_turns();
  press_escape();
  for (const mount_point of mount_points.splice(0)) mount_point.remove();
  for (const stylesheet of applied_stylesheets.splice(0)) stylesheet.remove();
  clear_fixed_actions(first_app);
  if (reloaded_app !== null) clear_fixed_actions(reloaded_app);
  vi.unstubAllGlobals();
});

describe("Thinking time — the deferred reveal and the thinking visuals", () => {
  test("Thinking time spans the waiting states `thinking` and `ready`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const observed_kinds = [view.waiting_kind];
    await send_prompt(view, "A question");
    observed_kinds.push(view.waiting_kind);
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    observed_kinds.push(view.waiting_kind);
    await reveal_with_page_show_me(view);
    observed_kinds.push(view.waiting_kind);
    expect(observed_kinds).toEqual(["idle", "thinking", "ready", "idle"]);
  });

  test("In the waiting state `thinking`, the person can step into a thinking visual.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const overlay_shown_before = is_shown(view.overlay);
    view.shelf_button_at(0).click();
    expect([overlay_shown_before, is_shown(view.overlay)]).toEqual([false, true]);
  });

  test("In the waiting state `ready`, the reply waits for the person.", async () => {
    const reply_text = "A reply that waits";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    expect({
      reply_in_page: (view.mount_point.textContent ?? "").includes(reply_text),
      show_me_shown: is_shown(view.page_reveal_button),
    }).toEqual({ reply_in_page: false, show_me_shown: true });
  });
});

describe("The deferred reveal", () => {
  test("A reply shows when the person asks for it.", async () => {
    const reply_text = "A reply that shows on request";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    const reply_in_page = (): boolean => (view.mount_point.textContent ?? "").includes(reply_text);
    const shown_before_asking = reply_in_page();
    await reveal_with_page_show_me(view);
    expect([shown_before_asking, reply_in_page()]).toEqual([false, true]);
  });

  test("When a conversation turn ends in `reply_ready`, it is committed with `turn_status` `ready_to_reveal`.", async () => {
    const conversation_id = await seed_conversation([]);
    start_conversation_turn({
      api_key: API_key_for_tests,
      conversation_id,
      intent: discuss_intent(),
      user_prompt: "A question",
      documents: [],
    });
    const entry = registered_conversation_turn(conversation_id);
    await answer_with_reply("A reply");
    await entry?.result;
    expect(await stored_turn_statuses(conversation_id)).toEqual(["ready_to_reveal"]);
  });

  test("When a conversation turn ends in `reply_ready`, the conversation page enters `ready`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect(view.waiting_kind).toBe("ready");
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

  test("Show me shows the reply at once.", async () => {
    const reply_text = "A reply that shows at once";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    const requests_before_asking = model_stub.request_count;
    await reveal_with_page_show_me(view);
    expect({
      reply_shown: view.reply_text.includes(reply_text),
      requests_after_asking: model_stub.request_count - requests_before_asking,
    }).toEqual({ reply_shown: true, requests_after_asking: 0 });
  });

  test("Show me marks the turn `complete` (`mark_turn_revealed`).", async () => {
    const conversation_id = await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    await reveal_with_page_show_me(view);
    expect(await stored_turn_statuses(conversation_id)).toEqual(["complete"]);
  });

  test("The flip controls page through `complete` turns only.", async () => {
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

  test("A `ready_to_reveal` turn waits for Show me across navigation.", async () => {
    const conversation_id = await seed_conversation([]);
    const first_view = await open_conversation_page();
    await send_prompt(first_view, "A question");
    await answer_with_reply("A reply");
    await wait_for_kind(first_view, "ready");
    leave_page(first_view);
    const returned_view = await open_conversation_page();
    await wait_for_kind(returned_view, "ready");
    expect({
      kind: returned_view.waiting_kind,
      show_me_shown: is_shown(returned_view.page_reveal_button),
      stored_statuses: await stored_turn_statuses(conversation_id),
    }).toEqual({ kind: "ready", show_me_shown: true, stored_statuses: ["ready_to_reveal"] });
  });

  test("A `ready_to_reveal` turn waits for Show me across reloads.", { timeout: 60_000 }, async () => {
    expect(await observe_ready_turn_after_fresh_page_load({ forgets_session_storage: false })).toEqual({
      kind: "ready",
      show_me_shown: true,
      stored_statuses: ["ready_to_reveal"],
    });
  });

  test("A `ready_to_reveal` turn waits for Show me across browser restarts.", { timeout: 60_000 }, async () => {
    expect(await observe_ready_turn_after_fresh_page_load({ forgets_session_storage: true })).toEqual({
      kind: "ready",
      show_me_shown: true,
      stored_statuses: ["ready_to_reveal"],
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
      documents: [],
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

  test("While a turn is in flight, the browser shows its own leave-site dialog before a reload.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    expect(browser_asks_before_leaving()).toBe(true);
  });

  test("While a turn is in flight, the browser shows its own leave-site dialog before a closed tab.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    expect(browser_asks_before_leaving()).toBe(true);
  });

  test("A reload ends a turn in flight.", { timeout: 60_000 }, async () => {
    expect(await observe_turn_in_flight_across_fresh_page_load()).toEqual({
      turn_in_flight_before: true,
      turn_in_flight_after: false,
      waiting_area_shown: false,
      prompt_box_shown: true,
    });
  });

  test("A closed tab ends a turn in flight.", { timeout: 60_000 }, async () => {
    expect(await observe_turn_in_flight_across_fresh_page_load()).toEqual({
      turn_in_flight_before: true,
      turn_in_flight_after: false,
      waiting_area_shown: false,
      prompt_box_shown: true,
    });
  });

  test("When a reload ends a turn in flight, nothing of that turn is stored.", { timeout: 60_000 }, async () => {
    expect(await observe_store_with_uncommitted_reply_across_fresh_page_load()).toEqual({
      turn_count: 0,
      tool_result_count: 0,
      person_information: null,
    });
  });

  test("When a closed tab ends a turn in flight, nothing of that turn is stored.", { timeout: 60_000 }, async () => {
    expect(await observe_store_with_uncommitted_reply_across_fresh_page_load()).toEqual({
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

  test("The waiting state `thinking` lasts until the turn settles.", async () => {
    const conversation_id = await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const entry = registered_conversation_turn(conversation_id);
    await let_time_pass();
    const while_waiting = { settled: entry?.settled, kind: view.waiting_kind };
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect({ ...while_waiting, kind_after_settling: view.waiting_kind }).toEqual({
      settled: false,
      kind: "thinking",
      kind_after_settling: "ready",
    });
  });

  test("When the turn settles with a reply, the waiting state changes from `thinking` to `ready`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const kind_before_settling = view.waiting_kind;
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect([kind_before_settling, view.waiting_kind]).toEqual(["thinking", "ready"]);
  });

  test("When the turn settles with any other outcome, the waiting state changes from `thinking` to `failed`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const observed_kinds: string[] = [];
    await send_prompt(view, "A question");
    observed_kinds.push(view.waiting_kind);
    await answer_with_failure({ status: "provider_transient", http_status: 503, message: "Upstream unavailable" });
    await wait_for_kind(view, "failed");
    observed_kinds.push(view.waiting_kind);
    await send_prompt(view, "A question");
    observed_kinds.push(view.waiting_kind);
    await answer_with_exception("The turn could not be completed");
    await wait_for_kind(view, "failed");
    observed_kinds.push(view.waiting_kind);
    expect(observed_kinds).toEqual(["thinking", "failed", "thinking", "failed"]);
  });

  test("Through `thinking` and `ready`, the conversation view is hidden.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const hidden_flags = [!is_shown(view.conversation_view)];
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    hidden_flags.push(!is_shown(view.conversation_view));
    await reveal_with_page_show_me(view);
    hidden_flags.push(!is_shown(view.conversation_view));
    expect(hidden_flags).toEqual([true, true, false]);
  });

  test("Through `thinking` and `ready`, the visual representation looks into the distance.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const hidden_scene_images = (): boolean[] => [
      !is_shown(view.scene_image("looking_into_the_distance")),
      !is_shown(view.scene_image("turning_to_you")),
    ];
    await send_prompt(view, "A question");
    const while_thinking = hidden_scene_images();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect([while_thinking, hidden_scene_images()]).toEqual([
      [false, true],
      [false, true],
    ]);
  });

  test("The reveal shows the reply.", async () => {
    const reply_text = "A reply that the reveal shows";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    await reveal_with_page_show_me(view);
    expect({ conversation_view_shown: is_shown(view.conversation_view), reply_text: view.reply_text }).toEqual({
      conversation_view_shown: true,
      reply_text,
    });
  });

  test("The reveal turns the visual representation to the person.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    await reveal_with_page_show_me(view);
    expect([
      !is_shown(view.scene_image("looking_into_the_distance")),
      !is_shown(view.scene_image("turning_to_you")),
    ]).toEqual([true, false]);
  });

  test("In `thinking`, the conversation page shows the shelf of thinking visuals.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    expect({ shelf_shown: is_shown(view.shelf), captions: view.shelf_captions }).toEqual({
      shelf_shown: true,
      captions: ["Visual A", "Visual B"],
    });
  });

  test("In `thinking`, the conversation page shows the state line (`conversation.thinking_state_line`) at the bottom centre.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    expect({
      line: view.state_line.textContent,
      shown: is_shown(view.state_line),
      slot_is_bottom_centre: view.state_line.parentElement === view.bottom_centre_slot,
    }).toEqual({
      line: current_UI_strings().conversation.thinking_state_line,
      shown: true,
      slot_is_bottom_centre: true,
    });
  });

  test("In `ready`, the state line changes (`conversation.ready_state_line`).", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const line_in_thinking = view.state_line.textContent;
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    const line_in_ready = view.state_line.textContent;
    const text = current_UI_strings();
    expect([line_in_thinking, line_in_ready, line_in_thinking !== line_in_ready]).toEqual([
      text.conversation.thinking_state_line,
      text.conversation.ready_state_line,
      true,
    ]);
  });

  test("In `ready`, Show me appears beneath the state line.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    const shown_in_slot = Array.from(view.bottom_centre_slot.children)
      .filter(is_shown)
      .map((child) => child.className);
    expect(shown_in_slot).toEqual(["fixed-action-state-line", "fixed-action-reveal"]);
  });

  test("In `failed`, the conversation page shows the latest `complete` turn.", async () => {
    await seed_conversation([
      { prompt: "First question", reply: "First answer", status: "complete" },
      { prompt: "Second question", reply: "Second answer", status: "complete" },
    ]);
    const view = await open_conversation_page();
    await send_prompt(view, "A third question");
    await answer_with_failure({ status: "request_unreachable", message: "No route to the model" });
    await wait_for_kind(view, "failed");
    expect({
      conversation_view_shown: is_shown(view.conversation_view),
      prompt: view.turn_prompt_text,
      reply: view.reply_text,
    }).toEqual({ conversation_view_shown: true, prompt: "Second question", reply: "Second answer" });
  });

  test("In `failed`, the conversation page shows the failure line (`conversation.turn_failed`) with the failure beneath it.", async () => {
    const failure_detail = "The model could not be reached";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_exception(failure_detail);
    await wait_for_kind(view, "failed");
    const shown_in_waiting_area = Array.from(view.waiting_area.children)
      .filter(is_shown)
      .map((child) => child.textContent);
    expect(shown_in_waiting_area).toEqual([current_UI_strings().conversation.turn_failed, failure_detail]);
  });

  test("In `failed`, the conversation page shows the prompt box with the person's text.", async () => {
    const prompt_text = "Words the person typed";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, prompt_text);
    await answer_with_failure({ status: "request_unreachable", message: "No route to the model" });
    await wait_for_kind(view, "failed");
    expect({ prompt_box_shown: is_shown(view.prompt_box), text: view.prompt_input.value }).toEqual({
      prompt_box_shown: true,
      text: prompt_text,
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

  test("In `idle`, the conversation page shows the prompt box.", async () => {
    await seed_conversation([{ prompt: "A question", reply: "An answer", status: "complete" }]);
    const view = await open_conversation_page();
    expect({ kind: view.waiting_kind, prompt_box_shown: is_shown(view.prompt_box) }).toEqual({
      kind: "idle",
      prompt_box_shown: true,
    });
  });

  test("The state line is one fixed sentence per state.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    const sentences: Array<string | null> = [];
    await send_prompt(view, "A first question");
    sentences.push(view.state_line.textContent);
    await answer_with_reply("A first reply");
    await wait_for_kind(view, "ready");
    sentences.push(view.state_line.textContent);
    await reveal_with_page_show_me(view);
    await send_prompt(view, "A second question with other words");
    sentences.push(view.state_line.textContent);
    await answer_with_reply("A second reply with other words");
    await wait_for_kind(view, "ready");
    sentences.push(view.state_line.textContent);
    const text = current_UI_strings();
    expect(sentences).toEqual([
      text.conversation.thinking_state_line,
      text.conversation.ready_state_line,
      text.conversation.thinking_state_line,
      text.conversation.ready_state_line,
    ]);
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

  test("A `could_not_complete` shows as its detail in a monospace block.", async () => {
    const failure_detail = "The model could not be reached";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_exception(failure_detail);
    await wait_for_kind(view, "failed");
    expect({
      tag: view.failure_detail.tagName,
      text: view.failure_detail.textContent,
      detail_shown: is_shown(view.failure_detail),
      notice_shown: is_shown(view.failure_notice),
    }).toEqual({ tag: "PRE", text: failure_detail, detail_shown: true, notice_shown: false });
  });

  // Expected failure: the page that was left dismisses the failure before the person returns; the item is under Work for the code phase in documentation/documentation_rewrite_todo.md.
  test.fails("A turn that fails while the person is elsewhere shows its failure once, when they return to the conversation.", async () => {
    const conversation_id = await seed_conversation([]);
    const first_view = await open_conversation_page();
    await send_prompt(first_view, "A question");
    const entry = registered_conversation_turn(conversation_id);
    leave_page(first_view);
    await answer_with_exception("The model could not be reached");
    await entry?.result;
    await let_time_pass();
    const first_return = await open_conversation_page();
    const failure_shown_on_first_return = is_shown(first_return.failure_line);
    leave_page(first_return);
    const second_return = await open_conversation_page();
    expect([failure_shown_on_first_return, is_shown(second_return.failure_line)]).toEqual([true, false]);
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

  test("In the thinking visual overlay, the visual fills the whole viewport.", () => {
    apply_production_stylesheets("thinking_visual_overlay.css");
    const overlay = standalone_overlay();
    const host = overlay.element.querySelector(".thinking-visual-overlay-host");
    if (host === null) throw new Error("The overlay has no host for the visual.");
    const placement_of_visual_roots: Record<string, string> = {};
    for (const [world_id, create_visual] of Object.entries(visual_factories)) {
      overlay.activate({ world_id, hint_icon: world_id, display_name: world_id, create: create_visual });
      const visual_root = host.firstElementChild;
      placement_of_visual_roots[world_id] = visual_root === null ? "no visual" : placement_of(visual_root);
    }
    expect({
      overlay: placement_of(overlay.element),
      host: placement_of(host),
      visual_roots: placement_of_visual_roots,
    }).toEqual({ overlay: "fixed 0px", host: "absolute 0px", visual_roots: every_visual_is("absolute 0px") });
  });

  test("Every `thinking` state begins without a visual.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A first question");
    view.shelf_button_at(0).click();
    await answer_with_reply("A first reply");
    await wait_for_kind(view, "ready");
    await reveal_with_overlay_show_me(view);
    const creations_before_second_turn = events_of("create").length;
    await send_prompt(view, "A second question");
    expect({
      overlay_shown: is_shown(view.overlay),
      mark_set: visual_mark_is_set(),
      creations_since: events_of("create").length - creations_before_second_turn,
    }).toEqual({ overlay_shown: false, mark_set: false, creations_since: 0 });
  });

  test("The person picks a visual anew for every turn, or none.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A first question");
    view.shelf_button_at(0).click();
    await answer_with_reply("A first reply");
    await wait_for_kind(view, "ready");
    await reveal_with_overlay_show_me(view);
    await send_prompt(view, "A second question");
    await answer_with_reply("A second reply");
    await wait_for_kind(view, "ready");
    await reveal_with_page_show_me(view);
    await send_prompt(view, "A third question");
    view.shelf_button_at(1).click();
    expect(events_of("create")).toEqual(["create visual_a", "create visual_b"]);
  });

  test("`Escape` leaves the visual for the waiting screen.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    press_escape();
    expect({
      overlay_shown: is_shown(view.overlay),
      waiting_area_shown: is_shown(view.waiting_area),
      shelf_shown: is_shown(view.shelf),
      state_line_shown: is_shown(view.state_line),
    }).toEqual({ overlay_shown: false, waiting_area_shown: true, shelf_shown: true, state_line_shown: true });
  });

  test("When `Escape` leaves the visual, the turn runs on.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    press_escape();
    const kind_after_escape = view.waiting_kind;
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect([kind_after_escape, view.waiting_kind]).toEqual(["thinking", "ready"]);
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

  test("While a visual runs, the overlay hides the page's fixed actions.", async () => {
    apply_production_stylesheets("fixed_actions.css", "thinking_visual_overlay.css");
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    const fixed_actions_layer = view.bottom_centre_slot.closest(".fixed-actions");
    if (fixed_actions_layer === null) throw new Error("The page's fixed actions are not in a fixed actions layer.");
    const visibilities_of_fixed_actions = (): string[] => {
      const fixed_actions = [fixed_actions_layer, ...fixed_actions_layer.querySelectorAll("button, p")];
      return Array.from(new Set(fixed_actions.map((action) => getComputedStyle(action).visibility)));
    };
    const visibilities_before_starting = visibilities_of_fixed_actions();
    view.shelf_button_at(0).click();
    const visibilities_while_running = visibilities_of_fixed_actions();
    press_escape();
    expect([visibilities_before_starting, visibilities_while_running, visibilities_of_fixed_actions()]).toEqual([
      ["visible"],
      ["hidden"],
      ["visible"],
    ]);
  });

  test("While a visual runs, the overlay hides the page's Show me.", async () => {
    apply_production_stylesheets("fixed_actions.css", "thinking_visual_overlay.css");
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    const visibility_while_running = getComputedStyle(view.page_reveal_button).visibility;
    press_escape();
    expect([visibility_while_running, getComputedStyle(view.page_reveal_button).visibility]).toEqual([
      "hidden",
      "visible",
    ]);
  });

  test("The overlay carries its own Show me.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    expect({
      inside_overlay: view.overlay.contains(view.overlay_reveal_button),
      label: view.overlay_reveal_button.textContent,
    }).toEqual({ inside_overlay: true, label: current_UI_strings().conversation.reveal_button });
  });

  test("In the life cycle step `start`, the overlay creates the visual.", () => {
    const received_contexts: Thinking_visual_context[] = [];
    const overlay_context = recording_context().context;
    const overlay = standalone_overlay(overlay_context);
    overlay.activate({
      world_id: "probe",
      hint_icon: "probe",
      display_name: "Probe",
      create(context) {
        received_contexts.push(context);
        return probe_active_visual();
      },
    });
    expect(received_contexts.map((context) => context === overlay_context)).toEqual([true]);
  });

  test("In the life cycle step `start`, the overlay shows the visual.", () => {
    const overlay = standalone_overlay();
    const host = overlay.element.querySelector(".thinking-visual-overlay-host");
    const probe = probe_active_visual();
    const seen_at_start = { overlay_shown: false, visual_in_host: false };
    probe.start = () => {
      seen_at_start.overlay_shown = is_shown(overlay.element);
      seen_at_start.visual_in_host = host?.contains(probe.element) ?? false;
    };
    overlay.activate({ world_id: "probe", hint_icon: "probe", display_name: "Probe", create: () => probe });
    expect(seen_at_start).toEqual({ overlay_shown: true, visual_in_host: true });
  });

  test("In the life cycle step `start`, the overlay calls `start`.", () => {
    const calls: string[] = [];
    const overlay = standalone_overlay();
    overlay.activate({
      world_id: "probe",
      hint_icon: "probe",
      display_name: "Probe",
      create() {
        calls.push("create");
        const probe = probe_active_visual();
        probe.start = () => {
          calls.push("start");
        };
        return probe;
      },
    });
    expect(calls).toEqual(["create", "start"]);
  });

  test("`start` begins the visual's opening transition.", () => {
    const phase_changed_by_start = per_visual((trace) => trace.after_start !== trace.before_start);
    expect(phase_changed_by_start).toEqual(every_visual_is(true));
  });

  test("`start` returns at once.", () => {
    const start_results = per_visual((trace) => typeof trace.start_result);
    expect(start_results).toEqual(every_visual_is("undefined"));
  });

  test("A visual that fetches content through its `Thinking_visual_context` issues that request in the life cycle step `start`.", () => {
    const requests_by_world: Record<string, { at_create: string[]; at_start: string[] }> = {};
    for (const content_case of content_visual_cases) {
      const running = recording_context();
      const visual = content_case.create(running.context);
      const at_create = [...running.requested];
      visual.start();
      requests_by_world[content_case.world_id] = { at_create, at_start: [...running.requested] };
      visual.dispose();
    }
    expect(requests_by_world).toEqual(
      Object.fromEntries(
        content_visual_cases.map((content_case) => [
          content_case.world_id,
          { at_create: [], at_start: [content_case.request_name] },
        ]),
      ),
    );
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

  test("In the life cycle step `finish`, when the turn enters `ready`, the overlay calls `finish`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    const finishes_while_thinking = events_of("finish").length;
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect({ finishes_while_thinking, finishes_after_ready: events_of("finish").length }).toEqual({
      finishes_while_thinking: 0,
      finishes_after_ready: 1,
    });
  });

  test("`finish` begins the visual's transition to its rest state.", () => {
    const phase_changed_by_finish = per_visual((trace) => trace.after_finish !== trace.after_start);
    expect(phase_changed_by_finish).toEqual(every_visual_is(true));
  });

  test("When the turn enters `ready`, the overlay's Show me appears.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    const shown_while_thinking = is_shown(view.overlay_reveal_button);
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect([shown_while_thinking, is_shown(view.overlay_reveal_button)]).toEqual([false, true]);
  });

  test("The reply shows on Show me.", async () => {
    const reply_text = "A reply that shows on Show me";
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    await answer_with_reply(reply_text);
    await wait_for_kind(view, "ready");
    await reveal_with_overlay_show_me(view);
    expect({ conversation_view_shown: is_shown(view.conversation_view), reply_text: view.reply_text }).toEqual({
      conversation_view_shown: true,
      reply_text,
    });
  });

  test("Show me ends the visual, and the overlay calls `dispose`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    await reveal_with_overlay_show_me(view);
    expect({ disposals: events_of("dispose"), overlay_shown: is_shown(view.overlay) }).toEqual({
      disposals: ["dispose visual_a"],
      overlay_shown: false,
    });
  });

  test("`Escape` ends the visual, and the overlay calls `dispose`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    press_escape();
    expect({ disposals: events_of("dispose"), overlay_shown: is_shown(view.overlay) }).toEqual({
      disposals: ["dispose visual_a"],
      overlay_shown: false,
    });
  });

  test("A failed turn ends the visual, and the overlay calls `dispose`.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    await answer_with_failure({ status: "request_unreachable", message: "No route to the model" });
    await wait_for_kind(view, "failed");
    expect({ disposals: events_of("dispose"), overlay_shown: is_shown(view.overlay) }).toEqual({
      disposals: ["dispose visual_a"],
      overlay_shown: false,
    });
  });

  test("Until the overlay calls `dispose`, the visual runs on.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    const running = (): { disposals: number; hosted: boolean } => ({
      disposals: events_of("dispose").length,
      hosted: view.overlay_host.firstElementChild?.getAttribute("data-visual") === "visual_a",
    });
    const while_thinking = running();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect([while_thinking, running()]).toEqual([
      { disposals: 0, hosted: true },
      { disposals: 0, hosted: true },
    ]);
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

  test("Until the overlay calls `dispose`, the visual's pending requests run on.", async () => {
    const content_by_world: Record<string, { after_finish: string; after_dispose: string }> = {};
    for (const content_case of content_visual_cases) {
      const running = recording_context();
      const running_visual = content_case.create(running.context);
      document.body.append(running_visual.element);
      running_visual.start();
      running_visual.finish();
      content_case.deliver(running.pending);
      await flush_promises();
      const after_finish = (running_visual.element.textContent ?? "").trim();
      running_visual.dispose();

      const disposed = recording_context();
      const disposed_visual = content_case.create(disposed.context);
      document.body.append(disposed_visual.element);
      disposed_visual.start();
      disposed_visual.dispose();
      content_case.deliver(disposed.pending);
      await flush_promises();
      content_by_world[content_case.world_id] = {
        after_finish,
        after_dispose: (disposed_visual.element.textContent ?? "").trim(),
      };
    }
    expect(content_by_world).toEqual(
      Object.fromEntries(
        content_visual_cases.map((content_case) => [
          content_case.world_id,
          { after_finish: content_case.delivered_content, after_dispose: "" },
        ]),
      ),
    );
  });
});

describe("The ambient readiness cue", () => {
  test("When the turn enters `ready`, a running visual begins its transition to its rest state.", async () => {
    stub_catalog.visuals.push({
      world_id: blank_screen_world_id,
      hint_icon: "blank",
      display_name: "Blank screen",
      create: () => create_blank_screen(),
    });
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(2).click();
    const running_phase = (): string | undefined => {
      const running_element = view.overlay_host.firstElementChild;
      return running_element instanceof HTMLElement ? running_element.dataset.phase : undefined;
    };
    const phase_while_thinking = running_phase();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect([phase_while_thinking !== undefined, running_phase() !== phase_while_thinking]).toEqual([true, true]);
  });

  test("When the turn enters `ready` while no visual runs, the page's own Show me appears at the bottom centre of the viewport, beneath the state line.", async () => {
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    expect({
      overlay_shown: is_shown(view.overlay),
      shown_in_bottom_centre_slot: Array.from(view.bottom_centre_slot.children)
        .filter(is_shown)
        .map((child) => child.className),
    }).toEqual({
      overlay_shown: false,
      shown_in_bottom_centre_slot: ["fixed-action-state-line", "fixed-action-reveal"],
    });
  });

  test("When the turn enters `ready` while a visual runs, the overlay's Show me appears at the bottom centre of the viewport.", async () => {
    apply_production_stylesheets("thinking_visual_overlay.css");
    await seed_conversation([]);
    const view = await open_conversation_page();
    await send_prompt(view, "A question");
    view.shelf_button_at(0).click();
    await answer_with_reply("A reply");
    await wait_for_kind(view, "ready");
    const reveal_style = getComputedStyle(view.overlay_reveal_button);
    expect({
      shown: is_shown(view.overlay_reveal_button),
      overlay: placement_of(view.overlay),
      position: reveal_style.position,
      left: reveal_style.left,
      transform: reveal_style.transform,
      offset_from_bottom_declared: reveal_style.bottom !== "auto" && reveal_style.bottom !== "",
    }).toEqual({
      shown: true,
      overlay: "fixed 0px",
      position: "absolute",
      left: "50%",
      transform: "translateX(-50%)",
      offset_from_bottom_declared: true,
    });
  });
});
