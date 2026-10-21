import { read_conversation_by_id } from "../storage/conversation_store";
import { read_cache_enabled, read_cache_TTL, type Cache_TTL } from "../storage/technical_config_storage";
import { read_last_keep_alive } from "./cache_keep_alive";
import { registered_conversation_turn } from "./conversation_turn";

/**
 * A conversation's last send: its moment and the cache TTL it went out with, the length of the
 * cache entry it wrote or refreshed. The running turn's, else the latest of the newest stored
 * turn and the last keep-alive of this page, else none. The cache clock counts from it. It is
 * the app's own reading, not Anthropic's: the cache's clock runs on their side, so the count is
 * an estimate and never more.
 *
 * A send made without caching has no TTL and warms nothing: none. A stored turn from before the
 * field existed has no TTL either; for it, the stored setting stands in, the best guess there is.
 */
export interface Last_send {
  sent_at: Date;
  cache_TTL: Cache_TTL;
}

export async function read_last_send(conversation_id: string): Promise<Last_send | null> {
  const running_turn = registered_conversation_turn(conversation_id);
  if (running_turn && !running_turn.settled) {
    return read_cache_enabled() ? { sent_at: running_turn.sent_at, cache_TTL: read_cache_TTL() } : null;
  }

  const stored = await read_stored_last_send(conversation_id);
  const keep_alive = read_last_keep_alive(conversation_id);
  if (!keep_alive) return stored;
  if (!stored || keep_alive.sent_at > stored.sent_at) return keep_alive;
  return stored;
}

async function read_stored_last_send(conversation_id: string): Promise<Last_send | null> {
  const conversation = await read_conversation_by_id(conversation_id);
  if (!conversation || conversation.turns.length === 0) return null;
  const newest = conversation.turns.reduce((latest, turn) => (turn.created_at > latest.created_at ? turn : latest));
  if ("cache_TTL" in newest) {
    return newest.cache_TTL === undefined ? null : { sent_at: new Date(newest.created_at), cache_TTL: newest.cache_TTL };
  }
  return { sent_at: new Date(newest.created_at), cache_TTL: read_cache_TTL() };
}
