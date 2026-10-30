import "../styles/steady_label.css";

export interface Steady_label {
  element: HTMLSpanElement;
  show(text: string): void;
}

/**
 * A label that keeps the width of its widest text: every text sits in the same grid cell and only the
 * current one is visible, so the control that carries it never changes width when the text changes.
 */
export function create_steady_label(texts: readonly string[]): Steady_label {
  const element = document.createElement("span");
  element.className = "steady-label";
  const spans = texts.map((text) => {
    const span = document.createElement("span");
    span.textContent = text;
    element.append(span);
    return span;
  });
  return {
    element,
    show(text) {
      for (const span of spans) span.toggleAttribute("data-current", span.textContent === text);
    },
  };
}
