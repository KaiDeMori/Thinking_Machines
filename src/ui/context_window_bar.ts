import "../styles/context_window_bar.css";
import { context_window_mark_shares, type Context_window_mark } from "../otis/context_window_mark";

export interface Context_window_bar_state {
  used_tokens: number;
  window_tokens: number;
}

export interface Context_window_bar_face {
  element: Element;
  render(state: Context_window_bar_state): void;
}

export interface Context_window_bar {
  element: HTMLElement;
  render(state: Context_window_bar_state | null): void;
}

/**
 * The context window bar, an expert element at the top of the Conversation page: how much of the
 * model's context window the conversation's last request took. The size is the one the server
 * reported, stored on the newest turn as request_tokens; a conversation without a sized turn shows
 * no bar. The face is replaceable, as the cache clock's is.
 */
export function create_context_window_bar(
  face: Context_window_bar_face,
  title: (state: Context_window_bar_state) => string,
): Context_window_bar {
  const element = document.createElement("div");
  element.className = "expert context-window-bar";
  element.hidden = true;
  element.append(face.element);
  return {
    element,
    render(state) {
      if (state === null) {
        element.hidden = true;
        return;
      }
      element.title = title(state);
      face.render(state);
      element.hidden = false;
    },
  };
}

export function context_window_bar_state_of(
  request_tokens_of_turns: readonly (number | undefined)[],
  window_tokens: number,
): Context_window_bar_state | null {
  for (let index = request_tokens_of_turns.length - 1; index >= 0; index -= 1) {
    const used_tokens = request_tokens_of_turns[index];
    if (used_tokens !== undefined) return { used_tokens, window_tokens };
  }
  return null;
}

export function fraction_of_window(state: Context_window_bar_state): number {
  if (state.window_tokens <= 0) return 0;
  return Math.min(1, Math.max(0, state.used_tokens / state.window_tokens));
}

function mark_reached(fraction: number): Context_window_mark | undefined {
  let reached: Context_window_mark | undefined;
  for (const { mark, share_of_window } of context_window_mark_shares) {
    if (fraction >= share_of_window) reached = mark;
  }
  return reached;
}

/** The plain face: a track with a fill, a tick at each context window mark, and the share as text. */
export function create_context_window_bar_face(): Context_window_bar_face {
  const element = document.createElement("div");
  element.className = "context-window-bar-face";
  const track = document.createElement("div");
  track.className = "context-window-bar-track";
  const fill = document.createElement("div");
  fill.className = "context-window-bar-fill";
  track.append(fill);
  for (const { mark, share_of_window } of context_window_mark_shares) {
    const tick = document.createElement("div");
    tick.className = "context-window-bar-tick";
    tick.dataset.mark = mark;
    tick.style.left = `${share_of_window * 100}%`;
    track.append(tick);
  }
  const label = document.createElement("span");
  label.className = "context-window-bar-label";
  element.append(track, label);
  return {
    element,
    render(state) {
      const fraction = fraction_of_window(state);
      fill.style.width = `${fraction * 100}%`;
      const reached = mark_reached(fraction);
      if (reached) element.dataset.mark = reached;
      else delete element.dataset.mark;
      label.textContent = `${Math.round(fraction * 100)}%`;
    },
  };
}
