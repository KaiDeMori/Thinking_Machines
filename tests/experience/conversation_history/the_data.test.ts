import "fake-indexeddb/auto";

import { drive_tool_loop, type Tool_dispatch } from "@src/anthropic/anthropic_client_seam";
import type { Message_create_params } from "@src/anthropic/anthropic_types";
import {
  registered_conversation_turn,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { find_intent_by_id, type Intent_id } from "@src/otis/otis_prose_layers";
import { delete_conversation, type Stored_turn } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { read_tool_results_for_turns, to_stored_tool_results } from "@src/storage/tool_result_store";

import {
  clean_up_after_the_test,
  model_message,
  must_find,
  prepare_a_fresh_browser,
  read_shelf,
  read_stored,
  seed_category,
  seed_conversation,
  show_home,
  stored_turn_of,
  test_API_key,
  type Shelf_entry,
} from "./helpers";

const model_fakes = vi.hoisted(() => ({
  create_message: vi.fn(),
  run_tool_turn: vi.fn(),
}));

// The seam is replaced so that no request leaves the process; what the stubbed model answers is each test's own data.
vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return {
    ...original,
    create_anthropic_client: () => ({
      beta: {
        messages: {
          create: model_fakes.create_message,
          stream: (request: unknown) => ({ finalMessage: () => model_fakes.create_message(request) }),
        },
      },
    }),
    run_otis_tool_turn: model_fakes.run_tool_turn,
  };
});

vi.mock("@src/dev/artificial_thinking_delay", () => ({ apply_artificial_thinking_delay: async () => {} }));

// The polling below can outlast the default limit when the machine is busy.
vi.setConfig({ testTimeout: 30_000 });

beforeEach(() => {
  prepare_a_fresh_browser();
  model_fakes.create_message.mockReset();
  model_fakes.run_tool_turn.mockReset();
});

afterEach(clean_up_after_the_test);

type Tool_turn_arguments = [API_key: string, request: Message_create_params, dispatch: Tool_dispatch];

// Every model step of a turn answers with the one reply.
function answer_turns_with(reply_text: string): void {
  model_fakes.run_tool_turn.mockImplementation(async (...[, request, dispatch]: Tool_turn_arguments) =>
    drive_tool_loop(
      async () => model_message({ content: [{ type: "text", text: reply_text }], stop_reason: "end_turn" }),
      request.messages,
      dispatch,
    ),
  );
}

async function run_turn(parts: {
  conversation_id: string;
  intent_id: Intent_id;
  user_prompt?: string;
}): Promise<void> {
  const intent = must_find(find_intent_by_id(parts.intent_id), `the intent ${parts.intent_id}`);
  start_conversation_turn({
    api_key: test_API_key,
    conversation_id: parts.conversation_id,
    intent,
    user_prompt: parts.user_prompt ?? "Please go on.",
  });
  const result: Conversation_turn_result = await must_find(
    registered_conversation_turn(parts.conversation_id),
    "the registered turn",
  ).result;
  if (result.kind !== "reply_ready") throw new Error(`The turn did not end in a reply: ${JSON.stringify(result)}`);
}

async function last_turn_of(conversation_id: string): Promise<Stored_turn> {
  const stored = await read_stored(conversation_id);
  return must_find(stored.turns[stored.turns.length - 1], "the last turn");
}

type Shelf_category_header = Extract<Shelf_entry, { kind: "category_header" }>;

function shelf_headers(): Shelf_category_header[] {
  return read_shelf().filter((entry): entry is Shelf_category_header => entry.kind === "category_header");
}

const folded_categories_key = "otis_dio_folded_categories";

function stored_folded_category_ids(): unknown {
  const raw = localStorage.getItem(folded_categories_key);
  return raw === null ? null : JSON.parse(raw);
}

describe("The data", () => {
  test("The person's words are stored once, as the `user_prompt` of the turn that carries them.", async () => {
    const prompt = "ZEBRAQUARTZ opening line\nand a second line";
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    answer_turns_with("A reply");

    await run_turn({ conversation_id: conversation.conversation_id, intent_id: "discuss", user_prompt: prompt });
    const stored = await read_stored(conversation.conversation_id);
    const turn = await last_turn_of(conversation.conversation_id);

    expect({
      user_prompt: turn.user_prompt,
      turn_fields_holding_the_words: Object.entries(turn)
        .filter(([field, value]) => field !== "messages" && JSON.stringify(value).includes("ZEBRAQUARTZ"))
        .map(([field]) => field),
      conversation_fields_holding_the_words: Object.entries(stored)
        .filter(([field, value]) => field !== "turns" && JSON.stringify(value).includes("ZEBRAQUARTZ"))
        .map(([field]) => field),
    }).toEqual({
      user_prompt: prompt,
      turn_fields_holding_the_words: ["user_prompt"],
      conversation_fields_holding_the_words: [],
    });
  });

  test("`delete_conversation` also removes the conversation's `tool_results` rows.", async () => {
    const doomed = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    const survivor = await seed_conversation({ created_at: "2026-03-01T11:00:00.000Z" });
    const doomed_turn = stored_turn_of({ user_prompt: "A prompt", reply: "A reply" }, "2026-03-01T12:00:00.000Z", "discuss");
    const survivor_turn = stored_turn_of({ user_prompt: "A prompt", reply: "A reply" }, "2026-03-01T12:00:00.000Z", "discuss");
    for (const [conversation, turn] of [
      [doomed, doomed_turn],
      [survivor, survivor_turn],
    ] as const) {
      await commit_conversation_turn({
        conversation_id: conversation.conversation_id,
        turn,
        tool_results: to_stored_tool_results(turn.turn_id, [
          { tool_use_id: `toolu_${turn.turn_id}`, tool_name: "conversation_history_taxonomize", result: { outcome: "ok", record: {} } },
        ]),
        staged_steps: [],
      });
    }

    await delete_conversation(doomed.conversation_id);

    const remaining = await read_tool_results_for_turns([doomed_turn.turn_id, survivor_turn.turn_id]);
    expect([...remaining.keys()]).toEqual([survivor_turn.turn_id]);
  });

  test("The ids of the categories the person folded shut on Home are stored as a JSON entry", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_conversation({
      created_at: "2026-03-01T10:00:00.000Z",
      taxonomized: { title: "Dune notes", summary: "", category: books },
    });
    await show_home();

    shelf_headers()[0]?.element.click();

    expect(stored_folded_category_ids()).toEqual([books.category_id]);
  });
});
