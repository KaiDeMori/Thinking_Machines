import type { Message_param } from "../anthropic/anthropic_types";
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
  wraps: boolean;
  created_at: string;
  // Absent until the turn's reply is stored.
  messages?: Message_param[];
  message_id?: string | null;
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
    wraps,
    created_at: new Date().toISOString(),
  };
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

// The wrapped flag and the closing reply are set in a single mutate call so both commit in one transaction.
// Setting them separately would allow a reload to land between the two writes, leaving the closing reply visible while the conversation still appears open.
export async function store_conversation_reply(
  user_id: string,
  conversation_kind: Conversation_kind,
  turn_id: string,
  parts: { messages: Message_param[]; message_id: string | null },
  wraps_conversation: boolean = false,
): Promise<void> {
  await mutate_conversation(user_id, conversation_kind, (conversation) => {
    const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.messages = parts.messages;
      turn.message_id = parts.message_id;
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
