import "../styles/context_window_bar.css";

export interface Context_window_bar_state {
  // The request size of every sized turn, oldest first, as the server reported it; the newest is what the conversation takes of the window.
  request_tokens_of_turns: readonly number[];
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
 * The context window bar, an expert element hanging from the top edge of the Conversation page:
 * how much of the model's context window the conversation takes, turn by turn. A conversation
 * without a sized turn shows no bar. The face is replaceable, as the cache clock's is.
 */
export function create_context_window_bar(
  face: Context_window_bar_face,
  title: (percent: number, used_tokens: number, window_tokens: number) => string,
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
      const used_tokens = used_tokens_of(state);
      element.title = title(Math.round(fraction_of_window(state) * 100), used_tokens, state.window_tokens);
      face.render(state);
      element.hidden = false;
    },
  };
}

export function context_window_bar_state_of(
  request_tokens_of_turns: readonly (number | undefined)[],
  window_tokens: number,
): Context_window_bar_state | null {
  const sized = request_tokens_of_turns.filter((request_tokens): request_tokens is number => request_tokens !== undefined);
  if (sized.length === 0) return null;
  return { request_tokens_of_turns: sized, window_tokens };
}

export function used_tokens_of(state: Context_window_bar_state): number {
  return state.request_tokens_of_turns[state.request_tokens_of_turns.length - 1] ?? 0;
}

export function fraction_of_window(state: Context_window_bar_state): number {
  if (state.window_tokens <= 0) return 0;
  return Math.min(1, Math.max(0, used_tokens_of(state) / state.window_tokens));
}

/** The face Wally and the artist drew: one span per turn, as wide as the turn's share of the window. */
export function create_context_window_bar_face(): Context_window_bar_face {
  const element = document.createElement("div");
  element.className = "context-window-bar-face";
  return {
    element,
    render(state) {
      element.replaceChildren();
      let previous_request_tokens = 0;
      for (const request_tokens of state.request_tokens_of_turns) {
        const span = document.createElement("span");
        const share = Math.max(0, request_tokens - previous_request_tokens) / state.window_tokens;
        span.style.width = `${Math.min(100, share * 100)}%`;
        element.append(span);
        previous_request_tokens = request_tokens;
      }
    },
  };
}
