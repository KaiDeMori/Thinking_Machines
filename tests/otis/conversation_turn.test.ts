import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@src/dev/thinking_visuals_debug_mode", () => ({
  thinking_visuals_debug_mode_active: vi.fn(() => true),
  resolve_thinking_visuals_debug_outcome: vi.fn(),
}));

// A failure always waits out the artificial thinking delay, debug mode or not; mocked away so a failing turn settles immediately in these tests.
vi.mock("@src/dev/artificial_thinking_delay", () => ({
  apply_artificial_thinking_delay: vi.fn(async () => {}),
}));

import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import type { Message_param } from "@src/anthropic/anthropic_types";
import { resolve_thinking_visuals_debug_outcome } from "@src/dev/thinking_visuals_debug_mode";
import { available_intents } from "@src/otis/otis_prose_layers";
import {
  compose_new_user_message,
  compose_turn_transcript,
  dismiss_conversation_turn_failure,
  registered_conversation_turn,
  replayed_prefix_from_turns,
  start_conversation_turn,
  to_stored_reply_status,
} from "@src/otis/conversation_turn";
import { reply_text_of_transcript, tool_use_ids_in_transcript_order } from "@src/otis/transcript_text";
import {
  create_conversation,
  read_conversation_by_id,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { set_active_conversation_pointer } from "@src/storage/session_state_store";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { create_user, set_current_user } from "@src/storage/user_store";

const resolve_debug_outcome_mock = vi.mocked(resolve_thinking_visuals_debug_outcome);
const discuss_intent = available_intents.find((intent) => intent.intent_id === "discuss")!;

function turn_with_messages(turn_id: string, messages: Message_param[]): Stored_turn {
  return {
    turn_id,
    intent_id: "discussion",
    user_prompt: "irrelevant to replay — the stored transcript is what replays",
    turn_status: "complete",
    created_at: "2026-01-01T00:00:00.000Z",
    messages,
  };
}

describe("replayed_prefix_from_turns — replay is concatenation, nothing rebuilt", () => {
  it("concatenates each prior turn's stored transcript in order, tool round-trips included", () => {
    const turn_a = turn_with_messages("a", [
      { role: "user", content: "first question" },
      { role: "assistant", content: "first reply" },
    ]);
    const turn_b = turn_with_messages("b", [
      { role: "user", content: "second question" },
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "toolu_1", name: "some_tool", input: { note: "hi" } }],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "result", is_error: false }],
      },
      { role: "assistant", content: "second reply" },
    ]);

    expect(replayed_prefix_from_turns([turn_a, turn_b])).toEqual([
      ...(turn_a.messages ?? []),
      ...(turn_b.messages ?? []),
    ]);
  });

  it("drops a turn with an empty stored transcript for free — a request failure that exchanged nothing", () => {
    const turn_a = turn_with_messages("a", [
      { role: "user", content: "question" },
      { role: "assistant", content: "reply" },
    ]);
    const failed_turn = turn_with_messages("b", []);
    const turn_c = turn_with_messages("c", [
      { role: "user", content: "another question" },
      { role: "assistant", content: "another reply" },
    ]);

    expect(replayed_prefix_from_turns([turn_a, failed_turn, turn_c])).toEqual([
      ...(turn_a.messages ?? []),
      ...(turn_c.messages ?? []),
    ]);
  });
});

describe("compose_turn_transcript — what a turn stores", () => {
  const new_user_message: Message_param = { role: "user", content: "a question" };

  it("prepends new_user_message ahead of the outcome's own contribution when a response came back", () => {
    const outcome: Otis_reply_outcome = {
      status: "reply_ready",
      reply_text: "an answer",
      entries: [],
      messages: [{ role: "assistant", content: "an answer" }],
      message_id: "msg_1",
    };
    expect(compose_turn_transcript(null, new_user_message, outcome)).toEqual([
      new_user_message,
      { role: "assistant", content: "an answer" },
    ]);
  });

  it("carries the synthetic closing tool_result along on a tool_rounds_exhausted outcome", () => {
    const outcome: Otis_reply_outcome = {
      status: "tool_rounds_exhausted",
      entries: [],
      round_limit: 10,
      message_id: "msg_2",
      messages: [
        { role: "assistant", content: [{ type: "tool_use", id: "toolu_9", name: "x", input: {} }] },
        {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "toolu_9",
              content: "Tool round limit reached before this call could run.",
              is_error: true,
            },
          ],
        },
      ],
    };
    expect(compose_turn_transcript(null, new_user_message, outcome)).toEqual([
      new_user_message,
      ...outcome.messages,
    ]);
  });

  it("prepends the appended recall ahead of the new user message when one travels with the turn", () => {
    const outcome: Otis_reply_outcome = {
      status: "reply_ready",
      reply_text: "an answer",
      entries: [],
      messages: [{ role: "assistant", content: "an answer" }],
      message_id: "msg_1",
    };
    const recall_message: Message_param = { role: "assistant", content: "<my_notes_on_this_person>…</my_notes_on_this_person>" };
    expect(compose_turn_transcript(recall_message, new_user_message, outcome)).toEqual([
      recall_message,
      new_user_message,
      { role: "assistant", content: "an answer" },
    ]);
  });

  it("stores an empty transcript for every request-failure status — no response came back", () => {
    const statuses: Array<Otis_reply_outcome["status"]> = [
      "request_unreachable",
      "access_rejected",
      "provider_transient",
      "request_invalid",
    ];
    for (const status of statuses) {
      const outcome = {
        status,
        entries: [],
        messages: [],
        message_id: null,
        message: "failed before any response",
      } as Otis_reply_outcome;
      expect(compose_turn_transcript(null, new_user_message, outcome)).toEqual([]);
      expect(
        compose_turn_transcript(
          { role: "assistant", content: "<my_notes_on_this_person>…</my_notes_on_this_person>" },
          new_user_message,
          outcome,
        ),
      ).toEqual([]);
    }
  });
});

describe("compose_new_user_message — the outgoing user message", () => {
  it("is a plain string message carrying the escaped prompt alone", () => {
    expect(compose_new_user_message("Tell me about tides.")).toEqual({
      role: "user",
      content: "Tell me about tides.",
    });
  });

  it("escapes a stray shown_in_chat marker in the prompt", () => {
    const open = "<shown_in_chat>";
    const escaped_open = "`&lt;shown_in_chat&gt;`";
    expect(compose_new_user_message(`before ${open} after`)).toEqual({
      role: "user",
      content: `before ${escaped_open} after`,
    });
  });
});

describe("to_stored_reply_status — outcome to persisted arm", () => {
  it("drops the entries, keeping the discriminant and payload", () => {
    expect(
      to_stored_reply_status({
        status: "tool_rounds_exhausted",
        entries: [],
        round_limit: 10,
        messages: [],
        message_id: "msg_1",
      }),
    ).toEqual({
      status: "tool_rounds_exhausted",
      round_limit: 10,
    });
  });

  it("maps a request failure and omits absent fields", () => {
    expect(
      to_stored_reply_status({
        status: "request_unreachable",
        entries: [],
        message: "offline",
        messages: [],
        message_id: null,
      }),
    ).toEqual({
      status: "request_unreachable",
      message: "offline",
    });
  });

  it("keeps only the present optional fields of a refusal", () => {
    expect(
      to_stored_reply_status({
        status: "refused",
        entries: [],
        category: "bio",
        messages: [],
        message_id: "msg_1",
      }),
    ).toEqual({
      status: "refused",
      category: "bio",
    });
  });
});

describe("reply_text_of_transcript — what the UI shows as Otis's reply", () => {
  it("returns an empty string for an empty transcript", () => {
    expect(reply_text_of_transcript([])).toBe("");
  });

  it("joins the text blocks of the closing assistant message", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      {
        role: "assistant",
        content: [
          { type: "text", text: "first part." },
          { type: "text", text: "second part." },
        ],
      },
    ];
    expect(reply_text_of_transcript(messages)).toBe("first part.\nsecond part.");
  });

  it("skips thinking and tool_use blocks in the closing message", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "reasoning about it", signature: "sig" },
          { type: "text", text: "the answer." },
          { type: "tool_use", id: "toolu_1", name: "some_tool", input: {} },
        ],
      },
    ];
    expect(reply_text_of_transcript(messages)).toBe("the answer.");
  });

  it("returns the reply, not the recall, for a transcript that starts with a recall", () => {
    const messages: Message_param[] = [
      { role: "assistant", content: "<my_notes_on_this_person>…</my_notes_on_this_person>" },
      { role: "user", content: "a question" },
      { role: "assistant", content: "the answer." },
    ];
    expect(reply_text_of_transcript(messages)).toBe("the answer.");
  });

  it("returns an empty string for a transcript that holds only a recall", () => {
    const messages: Message_param[] = [
      { role: "assistant", content: "<my_notes_on_this_person>…</my_notes_on_this_person>" },
    ];
    expect(reply_text_of_transcript(messages)).toBe("");
  });

  it("finds the last assistant message, not the transcript's last element", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      { role: "assistant", content: [{ type: "tool_use", id: "toolu_9", name: "x", input: {} }] },
      {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "toolu_9",
            content: "Tool round limit reached before this call could run.",
            is_error: true,
          },
        ],
      },
    ];
    expect(reply_text_of_transcript(messages)).toBe("");
  });
});

describe("tool_use_ids_in_transcript_order — call order, not storage order", () => {
  it("returns no ids for a transcript with no tool calls", () => {
    expect(
      tool_use_ids_in_transcript_order([
        { role: "user", content: "a question" },
        { role: "assistant", content: "an answer" },
      ]),
    ).toEqual([]);
  });

  it("collects tool_use ids across rounds in appearance order", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      {
        role: "assistant",
        content: [
          { type: "tool_use", id: "toolu_2", name: "b", input: {} },
          { type: "tool_use", id: "toolu_1", name: "a", input: {} },
        ],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: "toolu_2", content: "result b", is_error: false },
          { type: "tool_result", tool_use_id: "toolu_1", content: "result a", is_error: false },
        ],
      },
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "toolu_3", name: "c", input: {} }],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "toolu_3", content: "result c", is_error: false }],
      },
      { role: "assistant", content: "done" },
    ];
    expect(tool_use_ids_in_transcript_order(messages)).toEqual(["toolu_2", "toolu_1", "toolu_3"]);
  });
});

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

function deferred<Value_type>(): {
  promise: Promise<Value_type>;
  resolve: (value: Value_type) => void;
} {
  let resolve!: (value: Value_type) => void;
  const promise = new Promise<Value_type>((resolve_promise) => {
    resolve = resolve_promise;
  });
  return { promise, resolve };
}

function reply_ready_outcome(overrides: Partial<Extract<Otis_reply_outcome, { status: "reply_ready" }>> = {}): Otis_reply_outcome {
  return {
    status: "reply_ready",
    reply_text: "an answer",
    entries: [],
    messages: [{ role: "assistant", content: "an answer" }],
    message_id: "msg-1",
    ...overrides,
  };
}

function context_exhausted_outcome(): Otis_reply_outcome {
  return { status: "context_exhausted", entries: [], messages: [], message_id: "msg-1" };
}

async function seed_user_and_conversation(conversation_id: string): Promise<string> {
  const user = create_user("Robin");
  set_current_user(user.user_id);
  await create_conversation({
    conversation_id,
    user_id: user.user_id,
    intent_id: "discuss",
    conversation_opening: { role: "user", content: "opening" },
  });
  return user.user_id;
}

// The debug-mode outcome resolver stands in for the whole model call: it bypasses the tool loop entirely, so a turn's storage effects can be driven deterministically without stubbing the Anthropic wire.
describe("start_conversation_turn / registered_conversation_turn — the registry", () => {
  beforeEach(async () => {
    await reset_database();
    window.localStorage.clear();
    resolve_debug_outcome_mock.mockReset();
  });

  it("registers a running turn as unsettled, and a second start for the same conversation does nothing", async () => {
    const conversation_id = "reg-inflight";
    const user_id = await seed_user_and_conversation(conversation_id);
    const pending = deferred<Otis_reply_outcome>();
    resolve_debug_outcome_mock.mockReturnValueOnce(pending.promise);

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "hello" });

    const entry = registered_conversation_turn(conversation_id);
    expect(entry).not.toBeNull();
    expect(entry!.settled).toBe(false);
    // Waits until the turn has genuinely reached the model call and is in flight, so the second start below finds it unsettled rather than racing it.
    await vi.waitFor(() => expect(resolve_debug_outcome_mock).toHaveBeenCalledTimes(1));

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "ignored" });
    expect(resolve_debug_outcome_mock).toHaveBeenCalledTimes(1);
    expect(registered_conversation_turn(conversation_id)).toBe(entry);

    pending.resolve(reply_ready_outcome());
    await entry!.result;
  });

  it("a reply_ready turn deletes the registry entry once it settles", async () => {
    const conversation_id = "reg-ready-delete";
    const user_id = await seed_user_and_conversation(conversation_id);
    resolve_debug_outcome_mock.mockResolvedValueOnce(reply_ready_outcome());

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "hello" });
    const entry = registered_conversation_turn(conversation_id)!;
    const result = await entry.result;

    expect(result).toEqual({ kind: "reply_ready" });
    expect(registered_conversation_turn(conversation_id)).toBeNull();
  });

  it("a failure keeps its entry registered and settled until dismissed", async () => {
    const conversation_id = "reg-failure-keeps";
    const user_id = await seed_user_and_conversation(conversation_id);
    resolve_debug_outcome_mock.mockResolvedValueOnce(context_exhausted_outcome());

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "hello" });
    await registered_conversation_turn(conversation_id)!.result;

    const settled_entry = registered_conversation_turn(conversation_id);
    expect(settled_entry).not.toBeNull();
    expect(settled_entry!.settled).toBe(true);
    expect(await settled_entry!.result).toEqual({
      kind: "reply_failed",
      reply_status: { status: "context_exhausted" },
    });

    dismiss_conversation_turn_failure(conversation_id);
    expect(registered_conversation_turn(conversation_id)).toBeNull();
  });

  it("a start after a settled failure replaces the entry with a new run", async () => {
    const conversation_id = "reg-replace";
    const user_id = await seed_user_and_conversation(conversation_id);
    resolve_debug_outcome_mock.mockResolvedValueOnce(context_exhausted_outcome());

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "first" });
    const first_entry = registered_conversation_turn(conversation_id)!;
    await first_entry.result;

    resolve_debug_outcome_mock.mockResolvedValueOnce(reply_ready_outcome());
    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "second" });

    const second_entry = registered_conversation_turn(conversation_id);
    expect(second_entry).not.toBe(first_entry);
    await second_entry!.result;
    expect(resolve_debug_outcome_mock).toHaveBeenCalledTimes(2);
  });
});

describe("start_conversation_turn — the commit", () => {
  beforeEach(async () => {
    await reset_database();
    window.localStorage.clear();
    resolve_debug_outcome_mock.mockReset();
  });

  it("a reply_ready outcome commits the turn as ready_to_reveal and removes the unsent prompt", async () => {
    const conversation_id = "commit-ready";
    const user_id = await seed_user_and_conversation(conversation_id);
    save_unsent_prompt(user_id, conversation_id, "hello");
    resolve_debug_outcome_mock.mockResolvedValueOnce(reply_ready_outcome());

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "hello" });
    const result = await registered_conversation_turn(conversation_id)!.result;

    expect(result).toEqual({ kind: "reply_ready" });
    const conversation = await read_conversation_by_id(conversation_id);
    expect(conversation?.turns).toHaveLength(1);
    expect(conversation?.turns[0]).toMatchObject({
      turn_status: "ready_to_reveal",
      user_prompt: "hello",
      messages: [{ role: "user", content: "hello" }, { role: "assistant", content: "an answer" }],
      message_id: "msg-1",
    });
    expect(read_unsent_prompt(user_id, conversation_id)).toBeNull();
  });

  it("any outcome other than reply_ready stores nothing, and the unsent prompt stays", async () => {
    const conversation_id = "commit-failure";
    const user_id = await seed_user_and_conversation(conversation_id);
    save_unsent_prompt(user_id, conversation_id, "hello");
    resolve_debug_outcome_mock.mockResolvedValueOnce(context_exhausted_outcome());

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "hello" });
    const result = await registered_conversation_turn(conversation_id)!.result;

    expect(result).toEqual({ kind: "reply_failed", reply_status: { status: "context_exhausted" } });
    expect((await read_conversation_by_id(conversation_id))?.turns).toEqual([]);
    expect(read_unsent_prompt(user_id, conversation_id)).toBe("hello");
  });

  it("reads the conversation by id, not through the active-conversation pointer, which may point elsewhere", async () => {
    const conversation_id = "commit-pointer-a";
    const other_conversation_id = "commit-pointer-b";
    const user_id = await seed_user_and_conversation(conversation_id);
    await create_conversation({
      conversation_id: other_conversation_id,
      user_id,
      intent_id: "discuss",
      conversation_opening: { role: "user", content: "opening" },
    });
    set_active_conversation_pointer(other_conversation_id);
    resolve_debug_outcome_mock.mockResolvedValueOnce(reply_ready_outcome());

    start_conversation_turn({ api_key: "key", user_id, conversation_id, intent: discuss_intent, user_prompt: "hello" });
    await registered_conversation_turn(conversation_id)!.result;

    expect((await read_conversation_by_id(conversation_id))?.turns).toHaveLength(1);
    expect((await read_conversation_by_id(other_conversation_id))?.turns).toEqual([]);
  });

  it("an absent conversation resolves to could_not_complete, naming it, and stores nothing", async () => {
    const user_id = await seed_user_and_conversation("commit-absent-seed");

    start_conversation_turn({
      api_key: "key",
      user_id,
      conversation_id: "commit-absent-missing",
      intent: discuss_intent,
      user_prompt: "hello",
    });
    const result = await registered_conversation_turn("commit-absent-missing")!.result;

    expect(result.kind).toBe("could_not_complete");
    expect((result as { kind: "could_not_complete"; detail: string }).detail).toContain("commit-absent-missing");
    expect(resolve_debug_outcome_mock).not.toHaveBeenCalled();
  });

  it("no current user resolves to could_not_complete", async () => {
    const conversation_id = "commit-no-user";
    await create_conversation({
      conversation_id,
      user_id: "some-user",
      intent_id: "discuss",
      conversation_opening: { role: "user", content: "opening" },
    });
    // No user created at all, so read_current_user() is null regardless of the user_id passed here.

    start_conversation_turn({ api_key: "key", user_id: "some-user", conversation_id, intent: discuss_intent, user_prompt: "hello" });
    const result = await registered_conversation_turn(conversation_id)!.result;

    expect(result).toEqual({ kind: "could_not_complete", detail: "No current user for this turn." });
  });
});
