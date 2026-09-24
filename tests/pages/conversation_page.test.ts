import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

import type { Conversation_turn_result } from "@src/otis/conversation_turn";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation, Stored_reply_status, Stored_turn } from "@src/storage/conversation_store";
import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { UI_strings_english } from "@src/localisation/UI_strings_english";

vi.mock("@src/storage/conversation_store", async (import_original) => ({
  ...(await import_original<typeof import("@src/storage/conversation_store")>()),
  read_active_conversation: vi.fn(),
  mark_turn_revealed: vi.fn(),
  remove_awaiting_reply_turns: vi.fn(async () => {}),
}));

vi.mock("@src/storage/tool_result_store", async (import_original) => ({
  ...(await import_original<typeof import("@src/storage/tool_result_store")>()),
  read_tool_results_for_turns: vi.fn(async () => new Map()),
}));

vi.mock("@src/storage/conversation_category_store", async (import_original) => ({
  ...(await import_original<typeof import("@src/storage/conversation_category_store")>()),
  read_categories_for_user: vi.fn(async () => []),
}));

vi.mock("@src/otis/conversation_turn", () => ({
  registered_conversation_turn: vi.fn(() => null),
  dismiss_conversation_turn_failure: vi.fn(),
  // create_prompt_box (composed by the page) imports this too; unused here since no test below clicks Send.
  start_conversation_turn: vi.fn(),
}));

vi.mock("@src/conversation_history/sort_conversation_flow", () => ({
  run_sort_conversation_flow: vi.fn(),
}));

const { read_active_conversation, mark_turn_revealed, remove_awaiting_reply_turns } = await import(
  "@src/storage/conversation_store"
);
const { registered_conversation_turn, dismiss_conversation_turn_failure, start_conversation_turn } = await import(
  "@src/otis/conversation_turn"
);
const { run_sort_conversation_flow } = await import("@src/conversation_history/sort_conversation_flow");
const { read_categories_for_user } = await import("@src/storage/conversation_category_store");
const { render_conversation_page } = await import("@src/pages/conversation_page");
const { create_user } = await import("@src/storage/user_store");
const { fixed_action_slot } = await import("@src/ui/fixed_actions");
const { clear_stored_api_key, read_stored_api_key, write_stored_api_key } = await import(
  "@src/storage/technical_config_storage"
);

const read_active_conversation_mock = vi.mocked(read_active_conversation);
const mark_turn_revealed_mock = vi.mocked(mark_turn_revealed);
const remove_awaiting_reply_turns_mock = vi.mocked(remove_awaiting_reply_turns);
const registered_conversation_turn_mock = vi.mocked(registered_conversation_turn);
const dismiss_conversation_turn_failure_mock = vi.mocked(dismiss_conversation_turn_failure);
const start_conversation_turn_mock = vi.mocked(start_conversation_turn);
const run_sort_conversation_flow_mock = vi.mocked(run_sort_conversation_flow);
const read_categories_for_user_mock = vi.mocked(read_categories_for_user);

function turn(user_prompt: string, reply_text: string): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: "discuss",
    user_prompt,
    turn_status: "complete",
    created_at: "2026-03-12T12:00:00.000Z",
    messages: [
      { role: "user", content: user_prompt },
      { role: "assistant", content: reply_text },
    ],
  };
}

function conversation(turns: Stored_turn[]): Stored_conversation {
  return {
    conversation_id: "c1",
    user_id: "u1",
    intent_id: "discuss",
    created_at: "2026-03-12T12:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns,
  };
}

async function render(turns: Stored_turn[]): Promise<HTMLElement> {
  return render_stored(conversation(turns));
}

async function render_stored(stored: Stored_conversation): Promise<HTMLElement> {
  read_active_conversation_mock.mockResolvedValue(stored);
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  render_conversation_page(mount_point, vi.fn());
  await vi.waitFor(() => expect(mount_point.querySelector(".otis-reply")).not.toBeNull());
  return mount_point;
}

async function render_capturing_navigate(
  turns: Stored_turn[],
): Promise<{ mount_point: HTMLElement; navigate: ReturnType<typeof vi.fn> }> {
  read_active_conversation_mock.mockResolvedValue(conversation(turns));
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  const navigate = vi.fn();
  render_conversation_page(mount_point, navigate);
  await vi.waitFor(() => expect(mount_point.querySelector(".otis-reply")).not.toBeNull());
  return { mount_point, navigate };
}

function api_error(status: number, message = "denied"): APIError {
  return new Anthropic.APIError(status, undefined, message, undefined, null);
}

function turn_prompt_of(mount_point: HTMLElement): HTMLElement {
  return mount_point.querySelector<HTMLElement>(".turn-prompt")!;
}

function turn_prompt_text_of(mount_point: HTMLElement): string | null {
  return turn_prompt_of(mount_point).querySelector<HTMLElement>(".turn-prompt-text")!.textContent;
}

function turn_prompt_expanded(mount_point: HTMLElement): boolean {
  return turn_prompt_of(mount_point).classList.contains("turn-prompt-expanded");
}

function toggle_turn_prompt(mount_point: HTMLElement): void {
  turn_prompt_of(mount_point).querySelector<HTMLButtonElement>(".turn-prompt-toggle")!.click();
}

function reply_text_of(mount_point: HTMLElement): string {
  return mount_point.querySelector<HTMLElement>(".otis-reply")!.textContent!.trim();
}

function flip_back(mount_point: HTMLElement): void {
  mount_point.querySelectorAll<HTMLButtonElement>(".conversation-flip-controls button")[0].click();
}

function flip_forward(mount_point: HTMLElement): void {
  mount_point.querySelectorAll<HTMLButtonElement>(".conversation-flip-controls button")[1].click();
}

const tides = turn("Why do tides happen?", "The moon pulls the near side harder than the far side.");
const moon = turn("And the far side?", "It is left behind, so the water bulges on both sides.");
const sun = turn("Does the sun pull too?", "It does, and when it lines up with the moon the tides are highest.");

describe("conversation_page — the turn's prompt on every page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    fixed_action_slot("bottom_centre").replaceChildren();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("shows the prompt of the latest turn above its reply, collapsed", async () => {
    const mount_point = await render([tides, moon, sun]);
    expect(turn_prompt_of(mount_point).hidden).toBe(false);
    expect(turn_prompt_text_of(mount_point)).toBe("Does the sun pull too?");
    expect(turn_prompt_expanded(mount_point)).toBe(false);
    expect(reply_text_of(mount_point)).toContain("tides are highest");
  });

  it("puts the prompt before the reply that answers it", async () => {
    const mount_point = await render([tides]);
    const order = turn_prompt_of(mount_point).compareDocumentPosition(
      mount_point.querySelector<HTMLElement>(".otis-reply")!,
    );
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows each page's own prompt when the person flips back, the first page included, collapsed on every page", async () => {
    const mount_point = await render([tides, moon, sun]);

    flip_back(mount_point);
    expect(turn_prompt_text_of(mount_point)).toBe("And the far side?");
    expect(turn_prompt_expanded(mount_point)).toBe(false);
    expect(reply_text_of(mount_point)).toContain("bulges on both sides");

    flip_back(mount_point);
    expect(turn_prompt_of(mount_point).hidden).toBe(false);
    expect(turn_prompt_text_of(mount_point)).toBe("Why do tides happen?");
    expect(turn_prompt_expanded(mount_point)).toBe(false);
    expect(reply_text_of(mount_point)).toContain("The moon pulls");
  });

  it("opens every page collapsed, also after the person expanded the prompt on the page before", async () => {
    const mount_point = await render([tides, moon, sun]);
    toggle_turn_prompt(mount_point);
    expect(turn_prompt_expanded(mount_point)).toBe(true);

    flip_back(mount_point);
    expect(turn_prompt_expanded(mount_point)).toBe(false);

    toggle_turn_prompt(mount_point);
    flip_forward(mount_point);
    expect(turn_prompt_text_of(mount_point)).toBe("Does the sun pull too?");
    expect(turn_prompt_expanded(mount_point)).toBe(false);
  });

  it("shows the prompt trimmed of leading and trailing whitespace", async () => {
    const padded = turn("  \n Why is the sea salty? \n\n", "Rivers carry minerals into it.");
    const mount_point = await render([padded]);
    expect(turn_prompt_text_of(mount_point)).toBe("Why is the sea salty?");
  });

  it("keeps the person's words verbatim rather than rendering them as markdown", async () => {
    const written_as_markdown = turn("# tides *and* the moon", "A reply.");
    const mount_point = await render([written_as_markdown]);
    const prompt = turn_prompt_of(mount_point);
    expect(turn_prompt_text_of(mount_point)).toBe("# tides *and* the moon");
    expect(prompt.querySelector("h1")).toBeNull();
    expect(prompt.querySelector("em")).toBeNull();
  });

  it("shows nothing of a prompt for a conversation with no complete turn", async () => {
    const mount_point = await render([]);
    expect(turn_prompt_of(mount_point).hidden).toBe(true);
  });

  it("shows the revealed turn's prompt, collapsed, once the person presses Show me", async () => {
    const ready_turn: Stored_turn = { ...moon, turn_status: "ready_to_reveal" };
    const mount_point = await render([tides, ready_turn]);
    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("ready"));
    toggle_turn_prompt(mount_point);

    mark_turn_revealed_mock.mockImplementationOnce(async () => {
      read_active_conversation_mock.mockResolvedValue(conversation([tides, moon]));
    });
    fixed_action_slot("bottom_centre").querySelector<HTMLButtonElement>(".fixed-action-reveal")!.click();

    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("idle"));
    await vi.waitFor(() => expect(turn_prompt_text_of(mount_point)).toBe("And the far side?"));
    expect(turn_prompt_expanded(mount_point)).toBe(false);
    expect(reply_text_of(mount_point)).toContain("bulges on both sides");
  });

  it("renders no element of the class first-prompt", async () => {
    const mount_point = await render([tides, moon]);
    expect(mount_point.querySelector(".first-prompt")).toBeNull();
    flip_back(mount_point);
    expect(mount_point.querySelector(".first-prompt")).toBeNull();
  });
});

const physics: Stored_conversation_category = {
  category_id: "k1",
  user_id: "u1",
  name: "Physics",
  created_at: "2026-03-12T12:00:00.000Z",
};

function sorted_conversation(turns: Stored_turn[], title: string, category_id: string): Stored_conversation {
  return { ...conversation(turns), title, summary: "", category_id, sorted_at: "2026-03-13T12:00:00.000Z" };
}

function title_and_category_of(mount_point: HTMLElement): HTMLElement {
  return mount_point.querySelector<HTMLElement>(".conversation-title-and-category")!;
}

function title_line_of(mount_point: HTMLElement): HTMLElement {
  return title_and_category_of(mount_point).querySelector<HTMLElement>(".conversation-title")!;
}

function category_line_of(mount_point: HTMLElement): HTMLElement {
  return title_and_category_of(mount_point).querySelector<HTMLElement>(".conversation-category")!;
}

describe("conversation_page — the conversation's title and category", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    registered_conversation_turn_mock.mockReturnValue(null);
    run_sort_conversation_flow_mock.mockReset();
    read_categories_for_user_mock.mockResolvedValue([physics]);
    fixed_action_slot("top_right").replaceChildren();
    fixed_action_slot("bottom_centre").replaceChildren();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  it("shows Unsorted alone for an unsorted conversation, between the heading and the flip controls", async () => {
    const mount_point = await render([tides]);
    const block = title_and_category_of(mount_point);

    expect(title_line_of(mount_point).hidden).toBe(true);
    expect(category_line_of(mount_point).textContent).toBe(UI_strings_english.home.unsorted_heading);
    expect(mount_point.querySelector("h1")!.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      block.compareDocumentPosition(mount_point.querySelector(".conversation-flip-controls")!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows the title and the category name of a sorted conversation", async () => {
    const mount_point = await render_stored(sorted_conversation([tides], "Tides", "k1"));
    expect(title_line_of(mount_point).hidden).toBe(false);
    expect(title_line_of(mount_point).textContent).toBe("Tides");
    expect(category_line_of(mount_point).textContent).toBe("Physics");
  });

  it("keeps the block visible while a turn is thinking", async () => {
    const pending = deferred<Conversation_turn_result>();
    registered_conversation_turn_mock.mockReturnValue({ result: pending.promise, settled: false });

    const mount_point = await render_stored(sorted_conversation([tides], "Tides", "k1"));
    expect(waiting_kind_of(mount_point)).toBe("thinking");

    const block = title_and_category_of(mount_point);
    expect(block.hidden).toBe(false);
    expect(block.closest(".is-invisible")).toBeNull();
    expect(title_line_of(mount_point).textContent).toBe("Tides");
    pending.resolve({ kind: "reply_ready" });
  });

  it("leaves both lines unchanged when the person flips back", async () => {
    const mount_point = await render_stored(sorted_conversation([tides, moon], "Tides", "k1"));
    flip_back(mount_point);
    expect(title_line_of(mount_point).textContent).toBe("Tides");
    expect(category_line_of(mount_point).textContent).toBe("Physics");
  });

  it("shows the new title and category once the Sort conversation flow has sorted the conversation", async () => {
    const mount_point = await render([tides]);
    run_sort_conversation_flow_mock.mockImplementationOnce(async () => {
      read_active_conversation_mock.mockResolvedValue(sorted_conversation([tides], "Tides", "k1"));
      return "sorted";
    });

    const sort_button = Array.from(fixed_action_slot("top_right").querySelectorAll("button")).find(
      (button) => button.textContent === UI_strings_english.conversation.sort_conversation,
    )!;
    sort_button.click();

    await vi.waitFor(() => expect(title_line_of(mount_point).textContent).toBe("Tides"));
    expect(title_line_of(mount_point).hidden).toBe(false);
    expect(category_line_of(mount_point).textContent).toBe("Physics");
  });

  it("shows a title that the re-read after Show me returns", async () => {
    const ready_turn: Stored_turn = { ...moon, turn_status: "ready_to_reveal" };
    const mount_point = await render([tides, ready_turn]);
    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("ready"));
    expect(title_line_of(mount_point).hidden).toBe(true);

    mark_turn_revealed_mock.mockImplementationOnce(async () => {
      read_active_conversation_mock.mockResolvedValue(sorted_conversation([tides, moon], "Tides and the far side", "k1"));
    });
    fixed_action_slot("bottom_centre").querySelector<HTMLButtonElement>(".fixed-action-reveal")!.click();

    await vi.waitFor(() => expect(title_line_of(mount_point).textContent).toBe("Tides and the far side"));
    expect(category_line_of(mount_point).textContent).toBe("Physics");
  });
});

function textarea_of(mount_point: HTMLElement): HTMLTextAreaElement {
  return mount_point.querySelector<HTMLTextAreaElement>(".prompt-box textarea")!;
}

function page_reveal_button(): HTMLButtonElement {
  return fixed_action_slot("bottom_centre").querySelector<HTMLButtonElement>(".fixed-action-reveal")!;
}

function next_timer_tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("conversation_page — focus", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    registered_conversation_turn_mock.mockReturnValue(null);
    fixed_action_slot("top_right").replaceChildren();
    fixed_action_slot("bottom_centre").replaceChildren();
    // The fixed actions live in a layer on the body, which an earlier test's cleanup may have detached; focus needs it in the document.
    document.body.append(fixed_action_slot("bottom_centre").parentElement!);
  });

  afterEach(() => {
    document.body.replaceChildren();
    delete document.documentElement.dataset.thinkingVisualActive;
    document.documentElement.style.overflow = "";
    vi.clearAllMocks();
    vi.restoreAllMocks();
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  it("focuses the prompt box without scrolling when a conversation opens with no turn in flight", async () => {
    const focus_spy = vi.spyOn(HTMLElement.prototype, "focus");
    const mount_point = await render([tides]);
    const textarea = textarea_of(mount_point);

    await vi.waitFor(() => expect(document.activeElement).toBe(textarea));
    const textarea_call_index = focus_spy.mock.contexts.indexOf(textarea);
    expect(focus_spy.mock.calls[textarea_call_index]).toEqual([{ preventScroll: true }]);
  });

  it("focuses the page's Show me when a registered turn settles to a reply", async () => {
    registered_conversation_turn_mock.mockReturnValue({ result: Promise.resolve({ kind: "reply_ready" }), settled: true });
    const mount_point = await render([tides]);

    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("ready"));
    expect(document.activeElement).toBe(page_reveal_button());
  });

  it("focuses the prompt box when a registered turn settles to a failure", async () => {
    registered_conversation_turn_mock.mockReturnValue({
      result: Promise.resolve({ kind: "could_not_complete", detail: "network unreachable" }),
      settled: true,
    });
    const mount_point = await render([tides]);

    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("failed"));
    expect(document.activeElement).toBe(textarea_of(mount_point));
  });

  it("releases focus from the hidden prompt box once a sent turn is thinking", async () => {
    write_stored_api_key("test-key");
    const mount_point = await render([tides]);
    const textarea = textarea_of(mount_point);
    await vi.waitFor(() => expect(document.activeElement).toBe(textarea));

    const pending = deferred<Conversation_turn_result>();
    registered_conversation_turn_mock.mockReturnValue({ result: pending.promise, settled: false });
    textarea.value = "And the far side?";
    textarea.dispatchEvent(new Event("input"));
    mount_point.querySelector<HTMLButtonElement>(".prompt-box button")!.click();

    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("thinking"));
    expect(document.activeElement).toBe(document.body);
    pending.resolve({ kind: "reply_ready" });
  });

  it("focuses the prompt box once the person has pressed Show me", async () => {
    const ready_turn: Stored_turn = { ...moon, turn_status: "ready_to_reveal" };
    const mount_point = await render([tides, ready_turn]);
    await vi.waitFor(() => expect(document.activeElement).toBe(page_reveal_button()));

    mark_turn_revealed_mock.mockImplementationOnce(async () => {
      read_active_conversation_mock.mockResolvedValue(conversation([tides, moon]));
    });
    page_reveal_button().click();

    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("idle"));
    await vi.waitFor(() => expect(document.activeElement).toBe(textarea_of(mount_point)));
  });

  it("takes focus back to the page's Show me after a blur into nothing, and leaves it on a control that took it", async () => {
    const ready_turn: Stored_turn = { ...moon, turn_status: "ready_to_reveal" };
    await render([tides, ready_turn]);
    const reveal_button = page_reveal_button();
    await vi.waitFor(() => expect(document.activeElement).toBe(reveal_button));

    reveal_button.blur();
    await next_timer_tick();
    expect(document.activeElement).toBe(reveal_button);

    const other_control = document.createElement("button");
    other_control.type = "button";
    document.body.append(other_control);
    other_control.focus();
    await next_timer_tick();
    expect(document.activeElement).toBe(other_control);
  });

  it("returns focus to the page's Show me when the person leaves a thinking visual with Escape after the reply is ready", async () => {
    const pending = deferred<Conversation_turn_result>();
    registered_conversation_turn_mock.mockReturnValue({ result: pending.promise, settled: false });
    const mount_point = await render([tides]);
    const shelf_button = mount_point.querySelector<HTMLButtonElement>(".thinking-visual-shelf__button")!;
    shelf_button.focus();
    shelf_button.click();
    expect(document.documentElement.dataset.thinkingVisualActive).toBe("");

    pending.resolve({ kind: "reply_ready" });
    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("ready"));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));

    expect(document.documentElement.dataset.thinkingVisualActive).toBeUndefined();
    expect(document.activeElement).toBe(page_reveal_button());
  });

  it("releases focus on an older page and focuses the prompt box again on the latest one", async () => {
    const mount_point = await render([tides, moon]);
    await vi.waitFor(() => expect(document.activeElement).toBe(textarea_of(mount_point)));

    flip_back(mount_point);
    expect(document.activeElement).toBe(document.body);

    flip_forward(mount_point);
    expect(document.activeElement).toBe(textarea_of(mount_point));
  });
});

function awaiting_reply_turn(): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: "discuss",
    user_prompt: "typed but never resolved",
    turn_status: "awaiting_reply",
    created_at: "2026-03-12T12:00:00.000Z",
  };
}

function resolved_failure_turn(resolved_status: Stored_reply_status): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: "discuss",
    user_prompt: "a question that failed",
    turn_status: "complete",
    created_at: "2026-03-12T12:00:00.000Z",
    resolved_status,
    messages: [],
  };
}

function waiting_kind_of(mount_point: HTMLElement): string | undefined {
  return mount_point.querySelector<HTMLElement>(".waiting-area")?.dataset.waitingKind;
}

function deferred<Value_type>(): { promise: Promise<Value_type>; resolve: (value: Value_type) => void } {
  let resolve!: (value: Value_type) => void;
  const promise = new Promise<Value_type>((resolve_promise) => {
    resolve = resolve_promise;
  });
  return { promise, resolve };
}

describe("conversation_page — legacy awaiting_reply turns", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  it("removes awaiting_reply turns on mount and renders the filtered conversation afterward", async () => {
    read_active_conversation_mock
      .mockResolvedValueOnce(conversation([awaiting_reply_turn(), tides]))
      .mockResolvedValueOnce(conversation([tides]));

    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    render_conversation_page(mount_point, vi.fn());
    await vi.waitFor(() => expect(mount_point.querySelector(".otis-reply")).not.toBeNull());

    expect(remove_awaiting_reply_turns_mock).toHaveBeenCalledWith("c1");
    expect(reply_text_of(mount_point)).toContain("The moon pulls");
  });

  it("does not call remove_awaiting_reply_turns when there is no such turn", async () => {
    await render([tides]);
    expect(remove_awaiting_reply_turns_mock).not.toHaveBeenCalled();
  });

  it("never starts a turn on mount — nothing re-sends on load", async () => {
    await render([awaiting_reply_turn(), tides]);
    expect(start_conversation_turn_mock).not.toHaveBeenCalled();
  });
});

describe("conversation_page — following a registered turn", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  it("shows thinking on mount when a turn is already registered and running", async () => {
    const pending = deferred<Conversation_turn_result>();
    registered_conversation_turn_mock.mockReturnValue({ result: pending.promise, settled: false });

    const mount_point = await render([tides]);

    expect(waiting_kind_of(mount_point)).toBe("thinking");
    pending.resolve({ kind: "reply_ready" });
  });

  it("shows failed on the next mount when a turn settled to a failure while no page was following it, and dismisses it once shown", async () => {
    registered_conversation_turn_mock.mockReturnValue({
      result: Promise.resolve({ kind: "reply_failed", reply_status: { status: "context_exhausted" } }),
      settled: true,
    });

    const mount_point = await render([tides]);

    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("failed"));
    expect(dismiss_conversation_turn_failure_mock).toHaveBeenCalledTimes(1);
  });

  it("the failed state shows the turn_failed line and the system notice for a reply_failed status, with the prompt box visible", async () => {
    registered_conversation_turn_mock.mockReturnValue({
      result: Promise.resolve({ kind: "reply_failed", reply_status: { status: "context_exhausted" } }),
      settled: true,
    });

    const mount_point = await render([tides]);
    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("failed"));

    const waiting_area = mount_point.querySelector<HTMLElement>(".waiting-area")!;
    expect(waiting_area.querySelector(":scope > p")?.textContent).toBe(UI_strings_english.conversation.turn_failed);
    expect(waiting_area.querySelector(".system-notice")?.innerHTML).not.toBe("");
    expect(mount_point.querySelector<HTMLElement>(".prompt-box")?.hidden).toBe(false);
  });

  it("the failed state shows the detail for a could_not_complete outcome instead of a system notice", async () => {
    registered_conversation_turn_mock.mockReturnValue({
      result: Promise.resolve({ kind: "could_not_complete", detail: "network unreachable" }),
      settled: true,
    });

    const mount_point = await render([tides]);
    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("failed"));

    const waiting_area = mount_point.querySelector<HTMLElement>(".waiting-area")!;
    expect(waiting_area.querySelector(".waiting-failure-detail")?.textContent).toBe("network unreachable");
    expect(waiting_area.querySelector(".system-notice")?.innerHTML).toBe("");
  });
});

describe("conversation_page — stored resolved-failure turns", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    registered_conversation_turn_mock.mockReturnValue(null);
  });

  it("still renders the notice of a stored resolved-failure turn", async () => {
    const failed_turn = resolved_failure_turn({ status: "context_exhausted" });
    const mount_point = await render([failed_turn]);

    expect(mount_point.querySelector(".otis-reply .system-notice")).not.toBeNull();
    expect(mount_point.querySelector(".otis-reply .system-notice")?.textContent).not.toBe("");
  });
});

describe("conversation_page — a confirmed-invalid API key is removed", () => {
  let alert_spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    registered_conversation_turn_mock.mockReturnValue(null);
    run_sort_conversation_flow_mock.mockReset();
    fixed_action_slot("top_right").replaceChildren();
    fixed_action_slot("bottom_centre").replaceChildren();
    alert_spy = vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    document.body.replaceChildren();
    delete document.documentElement.dataset.thinkingVisualActive;
    document.documentElement.style.overflow = "";
    vi.clearAllMocks();
    registered_conversation_turn_mock.mockReturnValue(null);
    alert_spy.mockRestore();
  });

  it("navigates to technical_config once after a turn whose request receives HTTP 401", async () => {
    write_stored_api_key("test-key");
    registered_conversation_turn_mock.mockReturnValue({
      result: (async () => {
        remove_confirmed_invalid_API_key("test-key", api_error(401));
        return { kind: "reply_failed", reply_status: { status: "access_rejected", http_status: 401, message: "invalid x-api-key" } };
      })(),
      settled: true,
    });

    const { navigate } = await render_capturing_navigate([tides]);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "technical_config" }));
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("clears the active thinking visual's document markers after a turn whose request receives HTTP 401", async () => {
    write_stored_api_key("test-key");
    const pending = deferred<Conversation_turn_result>();
    registered_conversation_turn_mock.mockReturnValue({ result: pending.promise, settled: false });

    const { mount_point, navigate } = await render_capturing_navigate([tides]);
    mount_point.querySelector<HTMLButtonElement>(".thinking-visual-shelf__button")!.click();
    expect(document.documentElement.dataset.thinkingVisualActive).toBe("");

    remove_confirmed_invalid_API_key("test-key", api_error(401));
    pending.resolve({ kind: "reply_ready" });

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "technical_config" }));
    expect(document.documentElement.dataset.thinkingVisualActive).toBeUndefined();
    expect(document.documentElement.style.overflow).not.toBe("hidden");
  });

  it("clears the active thinking visual's document markers after a turn that fails because its request received HTTP 401", async () => {
    write_stored_api_key("test-key");
    const pending = deferred<Conversation_turn_result>();
    registered_conversation_turn_mock.mockReturnValue({ result: pending.promise, settled: false });

    const { mount_point, navigate } = await render_capturing_navigate([tides]);
    mount_point.querySelector<HTMLButtonElement>(".thinking-visual-shelf__button")!.click();
    expect(document.documentElement.dataset.thinkingVisualActive).toBe("");

    remove_confirmed_invalid_API_key("test-key", api_error(401));
    pending.resolve({
      kind: "reply_failed",
      reply_status: { status: "access_rejected", http_status: 401, message: "invalid x-api-key" },
    });

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "technical_config" }));
    expect(document.documentElement.dataset.thinkingVisualActive).toBeUndefined();
    expect(document.documentElement.style.overflow).not.toBe("hidden");
  });

  it("alerts once and leaves this page's own navigate uncalled after a turn whose request receives HTTP 401 once the mount point's children have been replaced", async () => {
    write_stored_api_key("test-key");
    const pending = deferred<Conversation_turn_result>();
    registered_conversation_turn_mock.mockReturnValue({ result: pending.promise, settled: false });

    const { mount_point, navigate } = await render_capturing_navigate([tides]);
    mount_point.replaceChildren();

    remove_confirmed_invalid_API_key("test-key", api_error(401));
    pending.resolve({
      kind: "reply_failed",
      reply_status: { status: "access_rejected", http_status: 401, message: "invalid x-api-key" },
    });
    await pending.promise;
    // Checked after pending work has had a chance to run, not synchronously right after the resolve.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(alert_spy).toHaveBeenCalledTimes(1);
    expect(read_stored_api_key()).toBeNull();
    expect(navigate).not.toHaveBeenCalledWith({ name: "technical_config" });
  });

  it("shows the failed state and does not navigate to technical_config after a turn that fails with HTTP 403", async () => {
    write_stored_api_key("test-key");
    registered_conversation_turn_mock.mockReturnValue({
      result: Promise.resolve({
        kind: "reply_failed",
        reply_status: { status: "access_rejected", http_status: 403, message: "denied" },
      }),
      settled: true,
    });

    const { mount_point, navigate } = await render_capturing_navigate([tides]);
    await vi.waitFor(() => expect(waiting_kind_of(mount_point)).toBe("failed"));
    // Checked after pending work has had a chance to run, not synchronously right after the settle.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(navigate).not.toHaveBeenCalledWith({ name: "technical_config" });
    expect(read_stored_api_key()).toBe("test-key");
  });

  it("navigates to technical_config once after the Sort conversation action's flow resolves having removed the API key", async () => {
    write_stored_api_key("test-key");
    run_sort_conversation_flow_mock.mockImplementationOnce(async () => {
      clear_stored_api_key();
      return "cancelled";
    });

    const { navigate } = await render_capturing_navigate([tides]);
    const sort_button = Array.from(fixed_action_slot("top_right").querySelectorAll("button")).find(
      (button) => button.textContent === UI_strings_english.conversation.sort_conversation,
    )!;
    sort_button.click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "technical_config" }));
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
