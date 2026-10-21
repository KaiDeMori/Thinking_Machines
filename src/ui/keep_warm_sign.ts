import { is_kept_warm } from "../otis/cache_keeper";

/**
 * The keep-warm sign, an expert element: a warning glyph shown while the cache keeper keeps the
 * conversation warm, since that spends money unattended. It stands beside the switch in the
 * prompt box and behind the clock on the shelf, and says why in its tooltip.
 */
const tick_milliseconds = 10_000;

export function create_keep_warm_sign(get_conversation_id: () => string | null, title: string): HTMLElement {
  const element = document.createElement("span");
  element.className = "expert keep-warm-sign";
  element.textContent = "⚠️";
  element.title = title;
  element.hidden = true;

  function reflect(): void {
    const conversation_id = get_conversation_id();
    element.hidden = !(conversation_id && is_kept_warm(conversation_id));
  }

  // Every tick while the sign is on a page; the tick stops itself once the element is gone.
  const ticker = setInterval(() => {
    if (!element.isConnected) {
      clearInterval(ticker);
      return;
    }
    reflect();
  }, tick_milliseconds);

  reflect();
  return element;
}
