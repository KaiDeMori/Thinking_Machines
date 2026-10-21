import { read_stored_api_key, type Cache_TTL } from "../storage/technical_config_storage";
import { cache_TTL_milliseconds } from "../ui/cache_clock";
import { keep_conversation_cache_alive } from "./cache_keep_alive";
import { registered_conversation_turn } from "./conversation_turn";
import { read_last_send } from "./last_send";

/**
 * The cache keeper: keeps a conversation's cache warm while the person thinks, by sending a
 * keep-alive (`keep_conversation_cache_alive`) shortly before the cache would run out. One keeper
 * for the app, installed at boot and ticking while the tab is open, so a conversation kept warm
 * stays warm when the person goes to Home and back; the pages only switch it and show its state.
 *
 * Per conversation, off by default, and in memory only: a reload starts every conversation off
 * again. It spends money unattended, so it has a cap: at most an hour of keeping warm on the 5m
 * TTL, six hours on the 1h TTL, counted from the switch-on or the conversation's last real send,
 * whichever is later. When the cap runs out the keeper switches the conversation off, and the
 * clock runs down as it would have. A keep-alive that is refused switches it off as well.
 */
const tick_milliseconds = 10_000;

// The buffer: how much cache time is left when the keep-alive goes out. One minute of the 5m TTL, five minutes of the 1h TTL.
const keep_alive_buffer_milliseconds: Record<Cache_TTL, number> = { "5m": 60_000, "1h": 5 * 60_000 };

const cap_milliseconds: Record<Cache_TTL, number> = { "5m": 60 * 60_000, "1h": 6 * 60 * 60_000 };

interface Kept_conversation {
  // The moment the cap counts from: the switch-on, or the last real send since.
  cap_started_at: number;
  keep_alive_in_flight: boolean;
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
  kept_conversations.set(conversation_id, { cap_started_at: Date.now(), keep_alive_in_flight: false });
}

// A real send restarts the cap, since the person is plainly still here.
export function note_kept_warm_send(conversation_id: string): void {
  const kept = kept_conversations.get(conversation_id);
  if (kept) kept.cap_started_at = Date.now();
}

async function tend(conversation_id: string, kept: Kept_conversation): Promise<void> {
  if (kept.keep_alive_in_flight) return;
  const last_send = await read_last_send(conversation_id);
  if (!last_send) return;

  if (Date.now() - kept.cap_started_at >= cap_milliseconds[last_send.cache_TTL]) {
    kept_conversations.delete(conversation_id);
    return;
  }

  const length = cache_TTL_milliseconds[last_send.cache_TTL];
  const remaining = length - (Date.now() - last_send.sent_at.getTime());
  if (remaining > keep_alive_buffer_milliseconds[last_send.cache_TTL]) return;
  // A running turn restarts the cache by itself; a keep-alive beside it would only pay twice.
  const running_turn = registered_conversation_turn(conversation_id);
  if (running_turn && !running_turn.settled) return;
  const api_key = read_stored_api_key();
  if (!api_key) return;

  kept.keep_alive_in_flight = true;
  try {
    const result = await keep_conversation_cache_alive(api_key, conversation_id);
    if (result.kind !== "kept_alive") {
      console.warn(`[keep-alive] switched off: ${result.detail}`);
      kept_conversations.delete(conversation_id);
    }
  } finally {
    kept.keep_alive_in_flight = false;
  }
}

let installed = false;

export function install_cache_keeper(): void {
  if (installed) return;
  installed = true;
  setInterval(() => {
    for (const [conversation_id, kept] of kept_conversations) void tend(conversation_id, kept);
  }, tick_milliseconds);
}
