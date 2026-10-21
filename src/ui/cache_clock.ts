import { read_last_send } from "../otis/last_send";
import type { Cache_TTL } from "../storage/technical_config_storage";

/**
 * The cache clock, an expert element: how much of the cache TTL is left since the conversation's
 * last send. It shows minutes, never seconds, moves every ten seconds, and is shown only while
 * there is something to count: no last send, or a TTL that has run out, and the clock is not
 * there. It is the app's own estimate, since the cache's clock runs on Anthropic's side.
 *
 * The clock's face is replaceable: anything that can draw a fraction and a number of minutes.
 */
export interface Cache_clock_state {
  // 0 at the send, 1 when the TTL has run out.
  fraction_run_out: number;
  minutes_left: number;
}

export interface Cache_clock_face {
  element: Element;
  render(state: Cache_clock_state): void;
}

export interface Cache_clock {
  element: HTMLElement;
  refresh(): Promise<void>;
}

const minute_milliseconds = 60_000;
// The tick: the faces move this often, gliding to each new position over the tick's length (`--cache-clock-tick` in the stylesheet); the minutes they show change only once a minute.
const tick_milliseconds = 10_000;

export const cache_TTL_milliseconds: Record<Cache_TTL, number> = {
  "5m": 5 * minute_milliseconds,
  "1h": 60 * minute_milliseconds,
};

export function create_cache_clock(get_conversation_id: () => string | null, face: Cache_clock_face): Cache_clock {
  const element = document.createElement("span");
  element.className = "expert cache-clock";
  element.hidden = true;
  element.append(face.element);

  // The last send brings its own TTL, the length of the cache entry it wrote or refreshed, so the
  // switch, which sets the next send's TTL, moves the clock not at all; only a send does.
  async function refresh(): Promise<void> {
    const conversation_id = get_conversation_id();
    const last_send = conversation_id ? await read_last_send(conversation_id) : null;
    if (!last_send) {
      element.hidden = true;
      return;
    }
    const length = cache_TTL_milliseconds[last_send.cache_TTL];
    const elapsed = Date.now() - last_send.sent_at.getTime();
    if (elapsed < 0 || elapsed >= length) {
      element.hidden = true;
      return;
    }
    face.render({
      fraction_run_out: elapsed / length,
      minutes_left: Math.ceil((length - elapsed) / minute_milliseconds),
    });
    element.hidden = false;
  }

  // Every tick while the clock is on a page; the tick stops itself once the element is gone.
  const ticker = setInterval(() => {
    if (!element.isConnected) {
      clearInterval(ticker);
      return;
    }
    void refresh();
  }, tick_milliseconds);

  void refresh();

  return { element, refresh };
}
