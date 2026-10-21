import { keep_conversation_cache_alive } from "../otis/cache_keep_alive";
import { registered_conversation_turn } from "../otis/conversation_turn";
import { read_last_send } from "../otis/last_send";
import type { Cache_TTL } from "../storage/technical_config_storage";
import { cache_TTL_milliseconds, type Cache_clock } from "./cache_clock";

/**
 * The keep-alive switch, an expert element beside the cache clock: while it is on, a keep-alive
 * (`keep_conversation_cache_alive`) goes out shortly before the conversation's cache would run out,
 * so the cache stays warm while the person thinks. Per conversation, off by default, and in memory
 * only: a reload starts it off again.
 *
 * It spends money unattended, so it has a cap: at most an hour of keeping warm on the 5m TTL,
 * six hours on the 1h TTL, counted from the moment it was switched on or the conversation's last
 * real send, whichever is later. When the cap runs out, the switch turns itself off, and the clock
 * runs down as it would have. A keep-alive that is refused turns it off as well.
 */
const tick_milliseconds = 10_000;

// The buffer: how much cache time is left when the keep-alive goes out. One minute of the 5m TTL, five minutes of the 1h TTL.
const keep_alive_buffer_milliseconds: Record<Cache_TTL, number> = { "5m": 60_000, "1h": 5 * 60_000 };

const cap_milliseconds: Record<Cache_TTL, number> = { "5m": 60 * 60_000, "1h": 6 * 60 * 60_000 };

interface Switch_state {
  on: boolean;
  // The moment the cap counts from: the switch-on, or the last real send since.
  cap_started_at: number;
}

// Per conversation, for the page: a conversation left and reopened shows the state it had.
const states = new Map<string, Switch_state>();

export interface Cache_keep_alive_switch {
  element: HTMLElement;
  // A real send restarts the cap, since the person is plainly still here.
  note_send(): void;
}

export function create_cache_keep_alive_switch(config: {
  get_conversation_id: () => string | null;
  get_api_key: () => string | null;
  clock: Cache_clock;
  label: string;
  title: string;
}): Cache_keep_alive_switch {
  const element = document.createElement("label");
  element.className = "expert cache-keep-alive";
  element.title = config.title;
  element.hidden = true;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  element.append(checkbox, ` ${config.label}`);

  const state_of = (conversation_id: string): Switch_state => {
    let state = states.get(conversation_id);
    if (!state) {
      state = { on: false, cap_started_at: 0 };
      states.set(conversation_id, state);
    }
    return state;
  };

  function reflect(): void {
    const conversation_id = config.get_conversation_id();
    checkbox.checked = conversation_id ? state_of(conversation_id).on : false;
  }

  checkbox.addEventListener("change", () => {
    const conversation_id = config.get_conversation_id();
    if (!conversation_id) {
      checkbox.checked = false;
      return;
    }
    const state = state_of(conversation_id);
    state.on = checkbox.checked;
    if (state.on) state.cap_started_at = Date.now();
  });

  let keep_alive_in_flight = false;

  async function tick(): Promise<void> {
    const conversation_id = config.get_conversation_id();
    const last_send = conversation_id ? await read_last_send(conversation_id) : null;
    // Nothing to keep warm, nothing to switch: hidden with the clock.
    element.hidden = !last_send;
    if (!conversation_id || !last_send) return;

    const state = state_of(conversation_id);
    reflect();
    if (!state.on || keep_alive_in_flight) return;

    if (Date.now() - state.cap_started_at >= cap_milliseconds[last_send.cache_TTL]) {
      state.on = false;
      reflect();
      return;
    }

    const length = cache_TTL_milliseconds[last_send.cache_TTL];
    const remaining = length - (Date.now() - last_send.sent_at.getTime());
    if (remaining > keep_alive_buffer_milliseconds[last_send.cache_TTL]) return;
    // A running turn restarts the cache by itself; a keep-alive beside it would only pay twice.
    const running_turn = registered_conversation_turn(conversation_id);
    if (running_turn && !running_turn.settled) return;
    const api_key = config.get_api_key();
    if (!api_key) return;

    keep_alive_in_flight = true;
    try {
      const result = await keep_conversation_cache_alive(api_key, conversation_id);
      if (result.kind !== "kept_alive") {
        console.warn(`[keep-alive] switched off: ${result.detail}`);
        state.on = false;
        reflect();
        return;
      }
      await config.clock.refresh();
    } finally {
      keep_alive_in_flight = false;
    }
  }

  // Every tick while the switch is on a page; the tick stops itself once the element is gone.
  const ticker = setInterval(() => {
    if (!element.isConnected) {
      clearInterval(ticker);
      return;
    }
    void tick();
  }, tick_milliseconds);

  void tick();

  return {
    element,
    note_send() {
      const conversation_id = config.get_conversation_id();
      if (!conversation_id) return;
      const state = state_of(conversation_id);
      if (state.on) state.cap_started_at = Date.now();
    },
  };
}
