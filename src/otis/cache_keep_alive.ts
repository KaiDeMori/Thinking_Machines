import { send_cache_keep_alive, type Cache_keep_alive_outcome } from "../anthropic/anthropic_client_seam";
import type { Message_create_params } from "../anthropic/anthropic_types";
import type { Cache_TTL } from "../storage/technical_config_storage";

/**
 * Keeping a conversation's cache warm. The last request a conversation sent is remembered here,
 * in memory, exactly as it went out; a keep-alive re-sends it with no output, which reads the
 * cached prefix and restarts its timer (`send_cache_keep_alive`). The memory lives as long as the
 * page: a keep-alive is for a conversation the person is in the middle of, not for one reopened.
 *
 * The remembered request is the turn's first, the one that meets the conversation's cache. A tool
 * loop's later rounds extend it; the tail they add is written again by the next real turn.
 */
interface Remembered_request {
  request: Message_create_params;
  cache_TTL: Cache_TTL;
}

const remembered_requests = new Map<string, Remembered_request>();

// The last keep-alive of a conversation, the moment the cache's timer restarted from: read by the clock beside the stored turns.
export interface Keep_alive_moment {
  sent_at: Date;
  cache_TTL: Cache_TTL;
}

const last_keep_alives = new Map<string, Keep_alive_moment>();

export function remember_conversation_request(
  conversation_id: string,
  request: Message_create_params,
  cache_TTL: Cache_TTL | undefined,
): void {
  if (cache_TTL === undefined) {
    remembered_requests.delete(conversation_id);
    return;
  }
  remembered_requests.set(conversation_id, { request, cache_TTL });
}

export function read_last_keep_alive(conversation_id: string): Keep_alive_moment | null {
  return last_keep_alives.get(conversation_id) ?? null;
}

export type Keep_alive_result =
  | { kind: "kept_alive"; sent_at: Date; cache_TTL: Cache_TTL; cache_read_tokens: number; cache_creation_tokens: number }
  | { kind: "nothing_to_keep"; detail: string }
  | { kind: "refused"; detail: string };

export async function keep_conversation_cache_alive(api_key: string, conversation_id: string): Promise<Keep_alive_result> {
  const remembered = remembered_requests.get(conversation_id);
  if (!remembered) {
    return { kind: "nothing_to_keep", detail: "No request of this conversation was sent with caching on this page." };
  }
  const sent_at = new Date();
  const outcome: Cache_keep_alive_outcome = await send_cache_keep_alive(api_key, remembered.request, {
    purpose: "cache_keep_alive",
    conversation_id,
  });
  if (outcome.kind === "refused") return outcome;
  last_keep_alives.set(conversation_id, { sent_at, cache_TTL: remembered.cache_TTL });
  return {
    kind: "kept_alive",
    sent_at,
    cache_TTL: remembered.cache_TTL,
    cache_read_tokens: outcome.usage.cache_read_input_tokens ?? 0,
    cache_creation_tokens: outcome.usage.cache_creation_input_tokens ?? 0,
  };
}
