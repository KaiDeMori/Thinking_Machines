import type { Message } from "../anthropic/anthropic_types";
import type { Stored_conversation } from "../storage/conversation_store";
import { read_cache_TTL, type Cache_TTL } from "../storage/technical_config_storage";
import { cache_TTL_milliseconds } from "../ui/cache_clock";
import { read_last_keep_alive } from "../otis/cache_keep_alive";

/**
 * The cache check, a dev line in the browser console: what the cache clock said before a send,
 * against what the response's usage block says the cache did. The clock's guess is the app's;
 * the usage block is Anthropic's count of their own cache, and it is what they bill by.
 *
 * The expectation is formed before the request goes out, from the conversation's newest stored
 * turn: its moment, the TTL it was sent with, and the size of its request. The judgement reads
 * the first response of the turn, the one request that meets the conversation's cache; the later
 * rounds of a tool loop extend that same prefix and always read it.
 *
 * Never the person, never Otis, never the diagnostics log: the console only, like the [usage] line.
 */
export interface Cache_expectation {
  said: "warm" | "cold" | "nothing before";
  // How long after the previous send this one goes out, in milliseconds.
  gap_milliseconds: number | null;
  cache_TTL: Cache_TTL | null;
  // The size of the previous turn's last request, as the server reported it: the prefix the cache holds
  // after that turn, and so the most the next request can read. The reply the turn drew and the message
  // that follows are never cached by the time the next request arrives, and are written new.
  previous_request_tokens: number | null;
}

// The cache is warm when the gap is inside the previous send's TTL, which is the clock's rule.
export function expect_cache(conversation: Stored_conversation, sent_at: Date): Cache_expectation {
  if (conversation.turns.length === 0) {
    return { said: "nothing before", gap_milliseconds: null, cache_TTL: null, previous_request_tokens: null };
  }
  const newest = conversation.turns.reduce((latest, turn) => (turn.created_at > latest.created_at ? turn : latest));
  const previous_request_tokens = newest.request_tokens ?? null;
  // A turn from before the field existed counts with the stored TTL, as the clock does; a turn sent without caching warmed nothing.
  let cache_TTL = "cache_TTL" in newest ? (newest.cache_TTL ?? null) : read_cache_TTL();
  let previous_sent_at = new Date(newest.created_at);
  // A keep-alive since the newest turn restarted the timer, as the clock knows.
  const keep_alive = read_last_keep_alive(conversation.conversation_id);
  if (keep_alive && keep_alive.sent_at > previous_sent_at) {
    cache_TTL = keep_alive.cache_TTL;
    previous_sent_at = keep_alive.sent_at;
  }
  const gap_milliseconds = sent_at.getTime() - previous_sent_at.getTime();
  if (cache_TTL === null) return { said: "cold", gap_milliseconds, cache_TTL, previous_request_tokens };
  const said = gap_milliseconds >= 0 && gap_milliseconds < cache_TTL_milliseconds[cache_TTL] ? "warm" : "cold";
  return { said, gap_milliseconds, cache_TTL, previous_request_tokens };
}

// Below this share of the previous request, a warm read is a partial one: the prefix changed somewhere, or a keep-alive repeated a shorter request than the turn's last.
const whole_prefix_share = 0.9;

export function judge_cache(expectation: Cache_expectation, message: Message): string {
  const usage = message.usage;
  const reads = usage?.cache_read_input_tokens ?? 0;
  const writes = usage?.cache_creation_input_tokens ?? 0;
  const was: "warm" | "cold" = reads > 0 ? "warm" : "cold";
  const gap =
    expectation.gap_milliseconds === null ? "first send" : `gap=${(expectation.gap_milliseconds / 60_000).toFixed(1)}m`;
  const counts = `reads=${reads} writes=${writes}` + (expectation.previous_request_tokens === null ? "" : ` previous_request=${expectation.previous_request_tokens}`);

  let verdict: string;
  if (expectation.said === "nothing before") {
    verdict = was === "cold" ? "first send, cold as it must be" : "first send, yet a read: a shared prefix from elsewhere";
  } else if (expectation.said === "warm" && was === "cold") {
    verdict = "SAID WARM, WAS COLD: the TTL was misjudged, or the prefix changed from the start";
  } else if (expectation.said === "warm" && expectation.previous_request_tokens !== null && reads < expectation.previous_request_tokens * whole_prefix_share) {
    verdict = `SAID WARM, PARTIAL: the prefix changed after about ${reads} tokens`;
  } else if (expectation.said === "cold" && was === "warm") {
    verdict = "said cold, was warm: the clock was pessimistic, no harm";
  } else {
    verdict = `said ${expectation.said}, was ${was}, as said`;
  }
  return `[cache check] ${verdict} · ${gap}` + (expectation.cache_TTL ? ` TTL=${expectation.cache_TTL}` : "") + ` · ${counts}`;
}

// The observer for a turn: judges the first response it sees and says nothing about the rest.
export function cache_check_observer(expectation: Cache_expectation): (message: Message) => void {
  let judged = false;
  return (message) => {
    if (judged) return;
    judged = true;
    try {
      console.log(judge_cache(expectation, message));
    } catch (caught_error) {
      console.warn("cache check failed", caught_error);
    }
  };
}
