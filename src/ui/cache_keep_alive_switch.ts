import { is_kept_warm, note_kept_warm_send, set_kept_warm } from "../otis/cache_keeper";
import { read_last_send } from "../otis/last_send";

/**
 * The keep-alive switch, an expert element beside the cache clock: the checkbox that tells the
 * cache keeper (`cache_keeper.ts`) to keep this conversation warm. The keeper does the keeping;
 * the switch shows its state and is hidden with the clock, while there is nothing to keep warm.
 */
const tick_milliseconds = 10_000;

export interface Cache_keep_alive_switch {
  element: HTMLElement;
  // A real send restarts the keeper's cap for this conversation.
  note_send(): void;
}

export function create_cache_keep_alive_switch(config: {
  get_conversation_id: () => string | null;
  label: string;
  title: string;
}): Cache_keep_alive_switch {
  const keep_warm_label = document.createElement("label");
  keep_warm_label.className = "expert cache-keep-alive";
  keep_warm_label.title = config.title;
  keep_warm_label.hidden = true;

  const keep_warm_checkbox = document.createElement("input");
  keep_warm_checkbox.type = "checkbox";
  keep_warm_checkbox.id = "keep-warm-checkbox";
  keep_warm_label.append(keep_warm_checkbox, ` ${config.label}`);

  keep_warm_checkbox.addEventListener("change", () => {
    const conversation_id = config.get_conversation_id();
    if (!conversation_id) {
      keep_warm_checkbox.checked = false;
      return;
    }
    set_kept_warm(conversation_id, keep_warm_checkbox.checked);
  });

  async function reflect(): Promise<void> {
    const conversation_id = config.get_conversation_id();
    const last_send = conversation_id ? await read_last_send(conversation_id) : null;
    keep_warm_label.hidden = !last_send;
    keep_warm_checkbox.checked = conversation_id ? is_kept_warm(conversation_id) : false;
  }

  // Every tick while the switch is on a page, so a switch-off by the keeper shows; the tick stops itself once the element is gone.
  const ticker = setInterval(() => {
    if (!keep_warm_label.isConnected) {
      clearInterval(ticker);
      return;
    }
    void reflect();
  }, tick_milliseconds);

  void reflect();

  return {
    element: keep_warm_label,
    note_send() {
      const conversation_id = config.get_conversation_id();
      if (conversation_id) note_kept_warm_send(conversation_id);
    },
  };
}
