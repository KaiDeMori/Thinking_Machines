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
  clear_fixed_actions(first_app);
  if (reloaded_app !== null) clear_fixed_actions(reloaded_app);
  vi.unstubAllGlobals();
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

  test("A reload ends a turn in flight.", { timeout: 60_000 }, async () => {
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
});
