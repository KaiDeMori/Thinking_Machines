import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import type { Conversation_turn_result } from "@src/otis/conversation_turn";
import type { Stored_conversation, Stored_reply_status, Stored_turn } from "@src/storage/conversation_store";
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

vi.mock("@src/otis/conversation_turn", () => ({
  registered_conversation_turn: vi.fn(() => null),
  dismiss_conversation_turn_failure: vi.fn(),
  // create_prompt_box (composed by the page) imports this too; unused here since no test below clicks Send.
  start_conversation_turn: vi.fn(),
}));

const { read_active_conversation, remove_awaiting_reply_turns } = await import("@src/storage/conversation_store");
const { registered_conversation_turn, dismiss_conversation_turn_failure, start_conversation_turn } = await import(
  "@src/otis/conversation_turn"
);
const { render_conversation_page } = await import("@src/pages/conversation_page");
const { create_user } = await import("@src/storage/user_store");

const read_active_conversation_mock = vi.mocked(read_active_conversation);
const remove_awaiting_reply_turns_mock = vi.mocked(remove_awaiting_reply_turns);
const registered_conversation_turn_mock = vi.mocked(registered_conversation_turn);
const dismiss_conversation_turn_failure_mock = vi.mocked(dismiss_conversation_turn_failure);
const start_conversation_turn_mock = vi.mocked(start_conversation_turn);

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
  read_active_conversation_mock.mockResolvedValue(conversation(turns));
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  render_conversation_page(mount_point, vi.fn());
  await vi.waitFor(() => expect(mount_point.querySelector(".otis-reply")).not.toBeNull());
  return mount_point;
}

function first_prompt_of(mount_point: HTMLElement): HTMLElement {
  return mount_point.querySelector<HTMLElement>(".first-prompt")!;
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

describe("conversation_page — the first prompt on the first page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("shows the opening prompt above the reply on the first page", async () => {
    const mount_point = await render([tides]);
    const prompt = first_prompt_of(mount_point);
    expect(prompt.hidden).toBe(false);
    expect(prompt.textContent).toBe("Why do tides happen?");
    expect(reply_text_of(mount_point)).toContain("The moon pulls");
  });

  it("puts the prompt before the reply it opened", async () => {
    const mount_point = await render([tides]);
    const order = first_prompt_of(mount_point).compareDocumentPosition(
      mount_point.querySelector<HTMLElement>(".otis-reply")!,
    );
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("lands on the last page of a longer conversation, where no prompt is shown", async () => {
    const mount_point = await render([tides, moon]);
    expect(first_prompt_of(mount_point).hidden).toBe(true);
    expect(reply_text_of(mount_point)).toContain("bulges on both sides");
  });

  it("brings the prompt back when the person flips back to the first page, and drops it again on the way forward", async () => {
    const mount_point = await render([tides, moon]);

    flip_back(mount_point);
    expect(first_prompt_of(mount_point).hidden).toBe(false);
    expect(first_prompt_of(mount_point).textContent).toBe("Why do tides happen?");
    expect(reply_text_of(mount_point)).toContain("The moon pulls");

    flip_forward(mount_point);
    expect(first_prompt_of(mount_point).hidden).toBe(true);
  });

  it("shows the prompt of the first turn only, never the prompt of a later one", async () => {
    const mount_point = await render([tides, moon]);
    flip_back(mount_point);
    expect(first_prompt_of(mount_point).textContent).not.toContain("And the far side?");
  });

  it("keeps the person's words verbatim rather than rendering them as markdown", async () => {
    const written_as_markdown = turn("# tides *and* the moon", "A reply.");
    const mount_point = await render([written_as_markdown]);
    const prompt = first_prompt_of(mount_point);
    expect(prompt.textContent).toBe("# tides *and* the moon");
    expect(prompt.querySelector("h1")).toBeNull();
    expect(prompt.querySelector("em")).toBeNull();
  });

  it("shows nothing of a prompt for a conversation with no complete turn", async () => {
    const mount_point = await render([]);
    expect(first_prompt_of(mount_point).hidden).toBe(true);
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
