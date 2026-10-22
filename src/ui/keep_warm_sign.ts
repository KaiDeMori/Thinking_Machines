import { is_kept_warm } from "../otis/cache_keep_warm";

/**
 * The keep-warm sign, an expert element: a warning glyph shown while the conversation's keep-warm
 * runs, since that spends money unattended. It stands beside the switch in the prompt box and
 * behind the clock on the shelf, and says why in its tooltip.
 */
const tick_milliseconds = 10_000;

export interface Keep_warm_sign {
  element: HTMLElement;
  // Reads the keep-warm's state again, so the sign follows a click at once instead of at the next tick.
  reflect(): void;
}

export function create_keep_warm_sign(get_conversation_id: () => string | null, title: string): Keep_warm_sign {
  const element = document.createElement("span");
  element.className = "expert keep-warm-sign";
  element.textContent = "⚠️";
  element.title = title;
  element.hidden = true;

  function reflect(): void {
    const conversation_id = get_conversation_id();
    element.hidden = !(conversation_id && is_kept_warm(conversation_id));
  }

  // Every tick while the sign is on a page, so a switch-off at the cap shows; the tick stops itself once the element is gone.
  const ticker = setInterval(() => {
    if (!element.isConnected) {
      clearInterval(ticker);
      return;
    }
    reflect();
  }, tick_milliseconds);

  reflect();
  return { element, reflect };
}
