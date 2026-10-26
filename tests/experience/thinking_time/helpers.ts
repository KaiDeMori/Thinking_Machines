import { IDBFactory } from "fake-indexeddb";

import { run_otis_tool_turn, type Otis_reply_outcome, type Tool_dispatch } from "@src/anthropic/anthropic_client_seam";
import { apply_artificial_thinking_delay } from "@src/dev/artificial_thinking_delay";
import { registered_conversation_turn } from "@src/otis/conversation_turn";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { render_conversation_page } from "@src/pages/conversation_page";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_conversation, type Stored_turn } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { fixed_action_slot, mount_route_fixed_actions } from "@src/ui/fixed_actions";

// Only a test file can call vi.mock, so each test file here mocks `run_otis_tool_turn` and `apply_artificial_thinking_delay` as a bare vi.fn(), and prepare_a_fresh_browser gives the two their behaviour.

export const API_key_for_tests = "sk-ant-key-for-tests";
export const discuss_intent_id = "discuss";

export interface Model_request {
  dispatch: Tool_dispatch;
  resolve: (outcome: Otis_reply_outcome) => void;
  reject: (error: Error) => void;
}

// A request to the model stays pending until the test settles it, so a test decides when a turn ends and how.
const model_requests: Model_request[] = [];

// The development build waits five seconds before committing a turn; the stub instead lets a test hold a turn between the model's answer and its commit.
export const commit_delay_stub = {
  held_until: null as Promise<void> | null,
  release_hold: null as (() => void) | null,
  entered_count: 0,
};

export interface App_instance {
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

export async function load_reloaded_app(): Promise<App_instance> {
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

export async function until(condition: () => boolean): Promise<void> {
  await vi.waitFor(
    () => {
      if (!condition()) throw new Error("The awaited condition did not hold.");
    },
    { timeout: 4000, interval: 2 },
  );
}

export function is_shown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

export function browser_asks_before_leaving(): boolean {
  const leaving_event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(leaving_event);
  return leaving_event.defaultPrevented;
}

export function hold_turns_before_commit(): void {
  commit_delay_stub.held_until = new Promise<void>((resolve) => {
    commit_delay_stub.release_hold = resolve;
  });
}

export function release_held_turns(): void {
  commit_delay_stub.release_hold?.();
  commit_delay_stub.held_until = null;
  commit_delay_stub.release_hold = null;
}

export async function take_model_request(): Promise<Model_request> {
  await until(() => model_requests.length > 0);
  const model_request = model_requests.shift();
  if (model_request === undefined) throw new Error("The turn sent no request to the model.");
  return model_request;
}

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

export async function seed_conversation(seed_turns: Seed_turn[]): Promise<string> {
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

export class Conversation_page_view {
  readonly app: App_instance;
  readonly mount_point: HTMLElement;

  constructor(app: App_instance, mount_point: HTMLElement) {
    this.app = app;
    this.mount_point = mount_point;
  }

  private find<Element_type extends Element>(selector: string): Element_type {
    const found = this.mount_point.querySelector<Element_type>(selector);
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

  get prompt_box(): HTMLElement {
    return this.find(".prompt-box");
  }

  get prompt_input(): HTMLTextAreaElement {
    return this.find(".prompt-box textarea");
  }

  get send_button(): HTMLButtonElement {
    return this.find(".prompt-box button[data-send-shortcut]");
  }
}

const mount_points: HTMLElement[] = [];

export async function open_conversation_page(app: App_instance = first_app): Promise<Conversation_page_view> {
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

export async function wait_for_kind(view: Conversation_page_view, kind: string): Promise<void> {
  await until(() => view.waiting_kind === kind);
}

export async function send_prompt(view: Conversation_page_view, prompt_text: string): Promise<void> {
  view.prompt_input.value = prompt_text;
  view.prompt_input.dispatchEvent(new Event("input", { bubbles: true }));
  view.send_button.click();
  await wait_for_kind(view, "thinking");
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

export function prepare_a_fresh_browser(): void {
  vi.stubGlobal("fetch", () => Promise.reject(new Error("A test must not reach the network.")));
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  sessionStorage.clear();
  write_stored_api_key(API_key_for_tests);
  model_requests.length = 0;
  commit_delay_stub.entered_count = 0;
  vi.mocked(run_otis_tool_turn).mockImplementation(
    (...call_arguments) =>
      new Promise<Otis_reply_outcome>((resolve, reject) => {
        const [, , dispatch] = call_arguments;
        model_requests.push({ dispatch, resolve, reject });
      }),
  );
  vi.mocked(apply_artificial_thinking_delay).mockImplementation(async () => {
    commit_delay_stub.entered_count += 1;
    await commit_delay_stub.held_until;
  });
}

// Every turn still pending settles, so no turn of one test runs on into the next.
export async function clean_up_after_the_test(): Promise<void> {
  release_held_turns();
  await until(() => {
    for (const pending_request of model_requests.splice(0)) {
      pending_request.resolve({ status: "request_unreachable", message: "The test ended." });
    }
    return !browser_asks_before_leaving();
  });
  for (const mount_point of mount_points.splice(0)) mount_point.remove();
  clear_fixed_actions(first_app);
  if (reloaded_app !== null) clear_fixed_actions(reloaded_app);
  vi.unstubAllGlobals();
}
