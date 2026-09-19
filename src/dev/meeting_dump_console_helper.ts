import {
  await_request,
  meetings_store_name,
  open_thinking_machines_database,
} from "../storage/indexed_db";
import type { Stored_meeting } from "../storage/meeting_store";
import { reply_text_of_transcript } from "../otis/conversation_turn";
import { read_named_users } from "../storage/user_store";
import { register_otis_console } from "./otis_console";

async function dump_meetings(): Promise<void> {
  console.log(await format_all_meetings());
}

async function format_all_meetings(): Promise<string> {
  const meetings = await read_all_meetings();
  if (meetings.length === 0) return "No meetings stored yet.";

  const username_by_user_id = new Map(
    read_named_users().map((user) => [user.user_id, user.username]),
  );

  return meetings
    .map((meeting) => {
      const owner = username_by_user_id.get(meeting.user_id) ?? "(unnamed / in-progress)";
      const wrap_state = meeting.wrapped ? "wrapped" : "open";
      const header = `══ ${meeting.meeting_kind} — ${owner} — ${meeting.user_id} — ${meeting.turns.length} turn(s), ${wrap_state} ══`;
      if (meeting.turns.length === 0) return `${header}\n(no turns yet)`;
      const turns = meeting.turns
        .map(
          (turn) =>
            `─── user ───\n${turn.user_message}\n─── otis ───\n${
              turn.messages ? reply_text_of_transcript(turn.messages) : "(awaiting reply)"
            }`,
        )
        .join("\n\n");
      return `${header}\n\n${turns}`;
    })
    .join("\n\n\n");
}

async function read_all_meetings(): Promise<Stored_meeting[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(meetings_store_name, "readonly");
    const store = transaction.objectStore(meetings_store_name);
    return await await_request(store.getAll() as IDBRequest<Stored_meeting[]>);
  } finally {
    database.close();
  }
}

export function install_meeting_dump_console_helper(): void {
  register_otis_console({ dump_meetings });
}
