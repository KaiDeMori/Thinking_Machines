import { read_conversation_by_id } from "../storage/conversation_store";
import { registered_conversation_turn } from "./conversation_turn";

/**
 * The moment of a conversation's last send: the running turn's, else the newest stored turn's
 * `created_at`, else none. The cache clock counts from it. It is the app's own reading, not
 * Anthropic's: the cache's clock runs on their side, so the count is an estimate and never more.
 */
export async function read_last_send(conversation_id: string): Promise<Date | null> {
  const running_turn = registered_conversation_turn(conversation_id);
  if (running_turn && !running_turn.settled) return running_turn.sent_at;

  const conversation = await read_conversation_by_id(conversation_id);
  if (!conversation || conversation.turns.length === 0) return null;
  const newest = conversation.turns.reduce((latest, turn) => (turn.created_at > latest.created_at ? turn : latest));
  return new Date(newest.created_at);
}
