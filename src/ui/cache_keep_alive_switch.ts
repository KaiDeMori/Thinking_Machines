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
  const element = document.createElement("label");
  element.className = "expert cache-keep-alive";
  element.title = config.title;
  element.hidden = true;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  element.append(checkbox, ` ${config.label}`);

  checkbox.addEventListener("change", () => {
    const conversation_id = config.get_conversation_id();
    if (!conversation_id) {
      checkbox.checked = false;
      return;
    }
    set_kept_warm(conversation_id, checkbox.checked);
  });

  async function reflect(): Promise<void> {
    const conversation_id = config.get_conversation_id();
    const last_send = conversation_id ? await read_last_send(conversation_id) : null;
    element.hidden = !last_send;
    checkbox.checked = conversation_id ? is_kept_warm(conversation_id) : false;
  }

  // Every tick while the switch is on a page, so a switch-off by the keeper shows; the tick stops itself once the element is gone.
  const ticker = setInterval(() => {
    if (!element.isConnected) {
      clearInterval(ticker);
      return;
    }
    void reflect();
  }, tick_milliseconds);

  void reflect();

  return {
    element,
    note_send() {
      const conversation_id = config.get_conversation_id();
      if (conversation_id) note_kept_warm_send(conversation_id);
    },
  };
}
