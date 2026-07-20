import type Anthropic from "@anthropic-ai/sdk";

import {
  await_request,
  conversations_store_name,
  open_thinking_machines_database,
  run_write_transaction,
} from "./indexed_db";

export type Conversation_kind = "meet_otis";

export interface Stored_conversation_turn {
  turn_id: string;
  user_message: string;
  otis_reply: string | null;
  wraps: boolean;
  created_at: string;
}

export interface Stored_conversation {
  user_id: string;
  conversation_kind: Conversation_kind;
  wrapped: boolean;
  created_at: string;
  turns: Stored_conversation_turn[];
}

export function build_conversation_turn_record(
  user_message: string,
  wraps: boolean,
): Stored_conversation_turn {
  return {
    turn_id: crypto.randomUUID(),
    user_message,
    otis_reply: null,
    wraps,
    created_at: new Date().toISOString(),
  };
}

// escape_text is injected by the otis-layer caller (the shown_in_chat marker guarantee is an
// otis-prompt concern; storage stays free of that dependency). It defaults to identity so this
// pure storage→message mapping is unchanged for any caller that does not opt in.
export function conversation_turns_to_messages(
  turns: Stored_conversation_turn[],
  escape_text: (text: string) => string = (text) => text,
): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = [];
  for (const turn of turns) {
    messages.push({ role: "user", content: escape_text(turn.user_message) });
    if (turn.otis_reply) {
      messages.push({ role: "assistant", content: escape_text(turn.otis_reply) });
    }
  }
  return messages;
}

export async function read_conversation(
  user_id: string,
  conversation_kind: Conversation_kind,
): Promise<Stored_conversation | null> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(conversations_store_name, "readonly");
    const store = transaction.objectStore(conversations_store_name);
    const conversation = await await_request(
      store.get([user_id, conversation_kind]) as IDBRequest<Stored_conversation | undefined>,
    );
    return conversation ?? null;
  } finally {
    database.close();
  }
}

export async function append_conversation_turn(
  user_id: string,
  conversation_kind: Conversation_kind,
  turn: Stored_conversation_turn,
): Promise<void> {
  await mutate_conversation(user_id, conversation_kind, (conversation) => {
    conversation.turns.push(turn);
  });
}

// The wrapped flag and the closing reply are set in one mutate call (one transaction). Writing
// them separately would let a reload land between the two — the closing reply shown, yet the
// conversation reopened.
export async function store_conversation_reply(
  user_id: string,
  conversation_kind: Conversation_kind,
  turn_id: string,
  otis_reply: string,
  wraps_conversation: boolean = false,
): Promise<void> {
  await mutate_conversation(user_id, conversation_kind, (conversation) => {
    const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.otis_reply = otis_reply;
    }
    if (wraps_conversation) {
      conversation.wrapped = true;
    }
  });
}

async function mutate_conversation(
  user_id: string,
  conversation_kind: Conversation_kind,
  change: (conversation: Stored_conversation) => void,
): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, conversations_store_name, (store) => {
      const get_request = store.get([user_id, conversation_kind]);
      get_request.onsuccess = () => {
        const conversation = (get_request.result as Stored_conversation | undefined) ?? {
          user_id,
          conversation_kind,
          wrapped: false,
          created_at: new Date().toISOString(),
          turns: [],
        };
        change(conversation);
        store.put(conversation);
      };
    });
  } finally {
    database.close();
  }
}
