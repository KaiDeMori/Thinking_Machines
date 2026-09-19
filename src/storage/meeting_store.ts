import type { Message_param } from "../anthropic/anthropic_types";
import {
  await_request,
  meetings_store_name,
  open_thinking_machines_database,
  run_write_transaction,
} from "./indexed_db";

export type Meeting_kind = "meet_otis";

export interface Stored_meeting_turn {
  turn_id: string;
  user_message: string;
  wraps: boolean;
  created_at: string;
  // Absent until the turn's reply is stored.
  messages?: Message_param[];
  message_id?: string | null;
}

export interface Stored_meeting {
  user_id: string;
  meeting_kind: Meeting_kind;
  wrapped: boolean;
  created_at: string;
  turns: Stored_meeting_turn[];
}

export function build_meeting_turn_record(
  user_message: string,
  wraps: boolean,
): Stored_meeting_turn {
  return {
    turn_id: crypto.randomUUID(),
    user_message,
    wraps,
    created_at: new Date().toISOString(),
  };
}

export async function read_meeting(
  user_id: string,
  meeting_kind: Meeting_kind,
): Promise<Stored_meeting | null> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(meetings_store_name, "readonly");
    const store = transaction.objectStore(meetings_store_name);
    const meeting = await await_request(
      store.get([user_id, meeting_kind]) as IDBRequest<Stored_meeting | undefined>,
    );
    return meeting ?? null;
  } finally {
    database.close();
  }
}

export async function append_meeting_turn(
  user_id: string,
  meeting_kind: Meeting_kind,
  turn: Stored_meeting_turn,
): Promise<void> {
  await mutate_meeting(user_id, meeting_kind, (meeting) => {
    meeting.turns.push(turn);
  });
}

// The wrapped flag and the closing reply are set in a single mutate call so both commit in one transaction.
// Setting them separately would allow a reload to land between the two writes, leaving the closing reply visible while the meeting still appears open.
export async function store_meeting_reply(
  user_id: string,
  meeting_kind: Meeting_kind,
  turn_id: string,
  parts: { messages: Message_param[]; message_id: string | null },
  wraps_meeting: boolean = false,
): Promise<void> {
  await mutate_meeting(user_id, meeting_kind, (meeting) => {
    const turn = meeting.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.messages = parts.messages;
      turn.message_id = parts.message_id;
    }
    if (wraps_meeting) {
      meeting.wrapped = true;
    }
  });
}

async function mutate_meeting(
  user_id: string,
  meeting_kind: Meeting_kind,
  change: (meeting: Stored_meeting) => void,
): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, meetings_store_name, (store) => {
      const get_request = store.get([user_id, meeting_kind]);
      get_request.onsuccess = () => {
        const meeting = (get_request.result as Stored_meeting | undefined) ?? {
          user_id,
          meeting_kind,
          wrapped: false,
          created_at: new Date().toISOString(),
          turns: [],
        };
        change(meeting);
        store.put(meeting);
      };
    });
  } finally {
    database.close();
  }
}
