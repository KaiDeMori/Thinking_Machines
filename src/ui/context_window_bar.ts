import "../styles/context_window_bar.css";

export interface Context_window_page {
  total_tokens: number;
  message_tokens: number;
  tool_tokens: number;
  round_count: number | undefined;
}

export interface Context_window_bar_state {
  pages: readonly Context_window_page[];
  used_tokens: number;
  window_tokens: number;
}

export interface Context_window_turn_sizes {
  request_tokens?: number;
  first_round_request_tokens?: number;
  round_count?: number;
}

export interface Context_window_bar_text {
  context_window_bar_page: (page: number) => string;
  context_window_bar_messages: string;
  context_window_bar_tools: string;
  context_window_bar_rounds: string;
  context_window_bar_window: string;
  context_window_bar_used: string;
  context_window_bar_left: string;
}

export interface Context_window_bar {
  element: HTMLElement;
  render(state: Context_window_bar_state | null): void;
}

type Box_row = [label: string, number: string, unit: string];

const hairline_share_of_window = 0.005;
const box_edge_margin_pixels = 8;
const box_cell_classes = ["label", "number", "unit"] as const;

// A turn's tool traffic is the growth of its request across its rounds; what it adds to the window beyond that is its messages.
export function context_window_bar_state_of(
  turns: readonly Context_window_turn_sizes[],
  window_tokens: number,
): Context_window_bar_state | null {
  const pages: Context_window_page[] = [];
  let previous_request_tokens = 0;
  for (const turn of turns) {
    if (turn.request_tokens === undefined) continue;
    const total_tokens = Math.max(0, turn.request_tokens - previous_request_tokens);
    const tool_tokens =
      turn.first_round_request_tokens === undefined
        ? 0
        : Math.min(total_tokens, Math.max(0, turn.request_tokens - turn.first_round_request_tokens));
    pages.push({ total_tokens, message_tokens: total_tokens - tool_tokens, tool_tokens, round_count: turn.round_count });
    previous_request_tokens = turn.request_tokens;
  }
  if (pages.length === 0) return null;
  return { pages, used_tokens: previous_request_tokens, window_tokens };
}

export function fraction_of_window(state: Context_window_bar_state): number {
  if (state.window_tokens <= 0) return 0;
  return Math.min(1, Math.max(0, state.used_tokens / state.window_tokens));
}

function kilo_tokens(tokens: number): string {
  return (tokens / 1000).toFixed(1);
}

export function create_context_window_bar(text: Context_window_bar_text): Context_window_bar {
  const element = document.createElement("div");
  element.className = "expert context-window-bar";
  element.hidden = true;
  const face = document.createElement("div");
  face.className = "context-window-bar-face";
  const box = document.createElement("div");
  box.className = "context-window-bar-box";
  element.append(face, box);

  let state: Context_window_bar_state | null = null;
  let spans: HTMLSpanElement[] = [];

  function page_rows(page_number: number, page: Context_window_page): Box_row[] {
    const rows: Box_row[] = [
      [text.context_window_bar_page(page_number), kilo_tokens(page.total_tokens), "KT"],
      [text.context_window_bar_messages, kilo_tokens(page.message_tokens), "KT"],
      [text.context_window_bar_tools, kilo_tokens(page.tool_tokens), "KT"],
    ];
    if (page.round_count !== undefined) rows.push([text.context_window_bar_rounds, String(page.round_count), ""]);
    return rows;
  }

  function window_rows(current: Context_window_bar_state): Box_row[] {
    return [
      [text.context_window_bar_window, String(Math.round(fraction_of_window(current) * 100)), "%"],
      [text.context_window_bar_used, kilo_tokens(current.used_tokens), "KT"],
      [text.context_window_bar_left, kilo_tokens(Math.max(0, current.window_tokens - current.used_tokens)), "KT"],
    ];
  }

  function show_rows(rows: Box_row[]): void {
    box.replaceChildren(
      ...rows.flatMap((row) =>
        row.map((cell_text, column) => {
          const cell = document.createElement("span");
          cell.className = box_cell_classes[column]!;
          cell.textContent = cell_text;
          return cell;
        }),
      ),
    );
    box.classList.add("shown");
  }

  element.addEventListener("pointermove", (event) => {
    if (!state) return;
    const x = event.clientX;
    const index = spans.findIndex((span) => x < span.getBoundingClientRect().right);
    spans.forEach((span, span_index) => span.classList.toggle("hovered", span_index === index));
    const page = index === -1 ? undefined : state.pages[index];
    show_rows(page ? page_rows(index + 1, page) : window_rows(state));
    const left = Math.min(
      Math.max(x - box.offsetWidth / 2, box_edge_margin_pixels),
      window.innerWidth - box.offsetWidth - box_edge_margin_pixels,
    );
    box.style.left = `${left}px`;
  });

  element.addEventListener("pointerleave", () => {
    for (const span of spans) span.classList.remove("hovered");
    box.classList.remove("shown");
  });

  return {
    element,
    render(next) {
      state = next;
      if (next === null) {
        element.hidden = true;
        return;
      }
      spans = next.pages.map((page, index) => {
        const span = document.createElement("span");
        const share = page.total_tokens / next.window_tokens;
        span.style.width = `${Math.min(100, share * 100)}%`;
        span.classList.toggle("with-hairline", index > 0 && share >= hairline_share_of_window);
        return span;
      });
      face.replaceChildren(...spans);
      element.hidden = false;
    },
  };
}
