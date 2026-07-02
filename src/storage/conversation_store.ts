import type Anthropic from "@anthropic-ai/sdk";

import {
  await_request,
  conversations_store_name,
  open_thinking_machines_database,
  run_write_transaction,
} from "./indexed_db";

// Conversations outside the Topic loop — currently just meet-Otis (the store is keyed by kind,
// so another out-of-Topic flow could reuse it). Every
// conversation with Otis persists in full, turn by turn, persist-early: the user's message is
// written when it is sent and the reply lands in the same turn record when it arrives, so neither
// direction can be lost to a reload (see planning/data_and_storage.md). One record per user and
// kind. A turn carrying `wraps` is the user's closing message; the conversation-level `wrapped`
// flag is set in the same write that lands the closing reply, so an interrupted close simply
// resumes as a pending turn instead of stranding a half-closed conversation.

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

// Renders the persisted turns into the Messages shape. Every user message rides; a turn still
// awaiting its reply contributes only its user side — so the request for a pending turn is built
// straight from the same record the turn was persisted to.
export function conversation_turns_to_messages(
  turns: Stored_conversation_turn[],
): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = [];
  for (const turn of turns) {
    messages.push({ role: "user", content: turn.user_message });
    if (turn.otis_reply) {
      messages.push({ role: "assistant", content: turn.otis_reply });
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

// A closing reply carries its `wraps_conversation` in the same transaction: persisting the
// wrapped flag separately would open a gap in which a reload shows the closing reply but reopens the
// conversation.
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

// Read-modify-write inside one transaction; a missing record is born on its first mutation, so
// callers never need a separate create step.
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
