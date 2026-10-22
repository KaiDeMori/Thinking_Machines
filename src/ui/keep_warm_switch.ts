import { is_kept_warm, note_kept_warm_send, set_kept_warm } from "../otis/cache_keep_warm";
import { read_last_send } from "../otis/last_send";

/**
 * The keep-warm switch, an expert element beside the cache clock: the checkbox that switches the
 * keep-warm of this conversation on and off (`cache_keep_warm.ts`). The keep-warm does the
 * keeping; the switch shows its state and is hidden with the clock, while there is nothing to
 * keep warm.
 */
const tick_milliseconds = 10_000;

export interface Keep_warm_switch {
  element: HTMLElement;
  // A real send restarts the keep-warm's cap for this conversation.
  note_send(): void;
}

export function create_keep_warm_switch(config: {
  get_conversation_id: () => string | null;
  label: string;
  title: string;
  // Called right after a click switched the keep-warm, so what shows its state can follow at once.
  on_change?: () => void;
}): Keep_warm_switch {
  const keep_warm_label = document.createElement("label");
  keep_warm_label.className = "expert cache-keep-warm";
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
    config.on_change?.();
  });

  async function reflect(): Promise<void> {
    const conversation_id = config.get_conversation_id();
    const last_send = conversation_id ? await read_last_send(conversation_id) : null;
    keep_warm_label.hidden = !last_send;
    keep_warm_checkbox.checked = conversation_id ? is_kept_warm(conversation_id) : false;
  }

  // Every tick while the switch is on a page, so a switch-off at the cap shows; the tick stops itself once the element is gone.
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
