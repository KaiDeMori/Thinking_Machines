import { send_cache_keep_warm, type Cache_keep_warm_outcome } from "../anthropic/anthropic_client_seam";
import type { Message_create_params } from "../anthropic/anthropic_types";
import { cache_TTL_milliseconds, read_stored_api_key, type Cache_TTL } from "../storage/technical_config_storage";

/**
 * Keeping a conversation's cache warm. The last request a conversation sent is remembered here,
 * in memory, exactly as it went out, with the moment it went out; a keep-warm re-sends it with no
 * output, which reads the cached prefix and restarts its timer (`send_cache_keep_warm`). The memory
 * lives as long as the page: a keep-warm is for a conversation the person is in the middle of, not
 * for one reopened.
 *
 * The remembered request is the turn's last: every round of a tool loop replaces it, so the
 * keep-warm repeats the longest prefix the cache holds, tool results included, and the moment is
 * the last round's, the one the cache's timer restarted from.
 *
 * A conversation is kept warm while it is switched on: one tick for the app, installed at boot and
 * running while the tab is open, sends a keep-warm shortly before the cache would run out, so a
 * conversation kept warm stays warm when the person goes to Home and back; the pages only switch
 * it and show its state. Per conversation, off by default, and in memory only: a reload starts
 * every conversation off again. It spends money unattended, so it has a cap: at most an hour of
 * keeping warm on the 5m TTL, six hours on the 1h TTL, counted from the switch-on or the
 * conversation's last real send, whichever is later. When the cap runs out the conversation is
 * switched off, and the clock runs down as it would have. A keep-warm that is refused switches
 * it off as well.
 */
interface Remembered_request {
  request: Message_create_params;
  cache_TTL: Cache_TTL;
  // The moment the request went out, or the last keep-warm since: the moment the cache's timer restarted from.
  sent_at: Date;
}

const remembered_requests = new Map<string, Remembered_request>();

// The last keep-warm of a conversation, the moment the cache's timer restarted from: read by the clock beside the stored turns.
export interface Keep_warm_moment {
  sent_at: Date;
  cache_TTL: Cache_TTL;
}

const last_keep_warms = new Map<string, Keep_warm_moment>();

export function remember_conversation_request(
  conversation_id: string,
  request: Message_create_params,
  cache_TTL: Cache_TTL | undefined,
): void {
  if (cache_TTL === undefined) {
    remembered_requests.delete(conversation_id);
    return;
  }
  remembered_requests.set(conversation_id, { request, cache_TTL, sent_at: new Date() });
}

export function read_last_keep_warm(conversation_id: string): Keep_warm_moment | null {
  return last_keep_warms.get(conversation_id) ?? null;
}

export type Keep_warm_result =
  | { kind: "kept_warm"; sent_at: Date; cache_TTL: Cache_TTL; cache_read_tokens: number; cache_creation_tokens: number }
  | { kind: "nothing_to_keep"; detail: string }
  | { kind: "refused"; detail: string };

export async function keep_conversation_cache_warm(api_key: string, conversation_id: string): Promise<Keep_warm_result> {
  const remembered = remembered_requests.get(conversation_id);
  if (!remembered) {
    return { kind: "nothing_to_keep", detail: "No request of this conversation was sent with caching on this page." };
  }
  const sent_at = new Date();
  const outcome: Cache_keep_warm_outcome = await send_cache_keep_warm(api_key, remembered.request, {
    purpose: "cache_keep_warm",
    conversation_id,
  });
  if (outcome.kind === "refused") return outcome;
  last_keep_warms.set(conversation_id, { sent_at, cache_TTL: remembered.cache_TTL });
  remembered.sent_at = sent_at;
  return {
    kind: "kept_warm",
    sent_at,
    cache_TTL: remembered.cache_TTL,
    cache_read_tokens: outcome.usage.cache_read_input_tokens ?? 0,
    cache_creation_tokens: outcome.usage.cache_creation_input_tokens ?? 0,
  };
}

const tick_milliseconds = 10_000;

// The buffer: how much cache time is left when the keep-warm goes out. One minute of the 5m TTL, five minutes of the 1h TTL.
const keep_warm_buffer_milliseconds: Record<Cache_TTL, number> = { "5m": 60_000, "1h": 5 * 60_000 };

const cap_milliseconds: Record<Cache_TTL, number> = { "5m": 60 * 60_000, "1h": 6 * 60 * 60_000 };

interface Kept_conversation {
  // The moment the cap counts from: the switch-on, or the last real send since.
  cap_started_at: number;
  keep_warm_in_flight: boolean;
}

const kept_conversations = new Map<string, Kept_conversation>();

export function is_kept_warm(conversation_id: string): boolean {
  return kept_conversations.has(conversation_id);
}

export function set_kept_warm(conversation_id: string, on: boolean): void {
  if (!on) {
    kept_conversations.delete(conversation_id);
    return;
  }
  kept_conversations.set(conversation_id, { cap_started_at: Date.now(), keep_warm_in_flight: false });
}

// A real send restarts the cap, since the person is plainly still here.
export function note_kept_warm_send(conversation_id: string): void {
  const kept = kept_conversations.get(conversation_id);
  if (kept) kept.cap_started_at = Date.now();
}

// A conversation without a remembered request has sent nothing with caching on this page, so there is nothing to keep yet; the switch stays on and waits for the first send. A running turn re-stamps the moment with every round, so a keep-warm goes out beside a turn only when a round has run longer than the TTL less the buffer; it then reads the prefix the turn is reading, and nothing more.
async function tend(conversation_id: string, kept: Kept_conversation): Promise<void> {
  if (kept.keep_warm_in_flight) return;
  const remembered = remembered_requests.get(conversation_id);
  if (!remembered) return;

  if (Date.now() - kept.cap_started_at >= cap_milliseconds[remembered.cache_TTL]) {
    kept_conversations.delete(conversation_id);
    return;
  }

  const length = cache_TTL_milliseconds[remembered.cache_TTL];
  const remaining = length - (Date.now() - remembered.sent_at.getTime());
  if (remaining > keep_warm_buffer_milliseconds[remembered.cache_TTL]) return;
  const api_key = read_stored_api_key();
  if (!api_key) return;

  kept.keep_warm_in_flight = true;
  try {
    const result = await keep_conversation_cache_warm(api_key, conversation_id);
    if (result.kind !== "kept_warm") {
      console.warn(`[keep-warm] switched off: ${result.detail}`);
      kept_conversations.delete(conversation_id);
    }
  } finally {
    kept.keep_warm_in_flight = false;
  }
}

let installed = false;

export function install_cache_keep_warm(): void {
  if (installed) return;
  installed = true;
  setInterval(() => {
    for (const [conversation_id, kept] of kept_conversations) void tend(conversation_id, kept);
  }, tick_milliseconds);
}
