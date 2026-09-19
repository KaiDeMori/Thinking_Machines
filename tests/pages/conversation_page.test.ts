import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import type { Stored_conversation, Stored_turn } from "@src/storage/conversation_store";

vi.mock("@src/storage/conversation_store", async (import_original) => ({
  ...(await import_original<typeof import("@src/storage/conversation_store")>()),
  read_active_conversation: vi.fn(),
  mark_turn_revealed: vi.fn(),
}));

vi.mock("@src/storage/tool_result_store", async (import_original) => ({
  ...(await import_original<typeof import("@src/storage/tool_result_store")>()),
  read_tool_results_for_turns: vi.fn(async () => new Map()),
}));

const { read_active_conversation } = await import("@src/storage/conversation_store");
const { render_conversation_page } = await import("@src/pages/conversation_page");
const { create_user } = await import("@src/storage/user_store");

const read_active_conversation_mock = vi.mocked(read_active_conversation);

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
