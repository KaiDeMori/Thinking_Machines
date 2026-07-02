import {
  await_request,
  conversations_store_name,
  open_thinking_machines_database,
} from "../storage/indexed_db";
import type { Stored_conversation } from "../storage/conversation_store";
import { read_named_users } from "../storage/user_store";

// Dev-console convenience: print every stored out-of-Topic conversation, turn by turn, in a form
// that copies cleanly out of the browser dev tools — one string, one console.log, so it selects
// and copies as a single block (same reasoning as the notebook dump helper). Installed on window
// (see main.ts).
//
// Usage, in the browser dev tools:
//   await dump_conversations()
async function dump_conversations(): Promise<void> {
  console.log(await format_all_conversations());
}

async function format_all_conversations(): Promise<string> {
  const conversations = await read_all_conversations();
  if (conversations.length === 0) return "No conversations stored yet.";

  const username_by_user_id = new Map(
    read_named_users().map((user) => [user.user_id, user.username]),
  );

  return conversations
    .map((conversation) => {
      const owner = username_by_user_id.get(conversation.user_id) ?? "(unnamed / in-progress)";
      const wrap_state = conversation.wrapped ? "wrapped" : "open";
      const header = `══ ${conversation.conversation_kind} — ${owner} — ${conversation.user_id} — ${conversation.turns.length} turn(s), ${wrap_state} ══`;
      if (conversation.turns.length === 0) return `${header}\n(no turns yet)`;
      const turns = conversation.turns
        .map(
          (turn) =>
            `─── user ───\n${turn.user_message}\n─── otis ───\n${turn.otis_reply ?? "(awaiting reply)"}`,
        )
        .join("\n\n");
      return `${header}\n\n${turns}`;
    })
    .join("\n\n\n");
}

async function read_all_conversations(): Promise<Stored_conversation[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(conversations_store_name, "readonly");
    const store = transaction.objectStore(conversations_store_name);
    return await await_request(store.getAll() as IDBRequest<Stored_conversation[]>);
  } finally {
    database.close();
  }
}

export function install_conversation_dump_console_helper(): void {
  Object.assign(window, { dump_conversations });
}
