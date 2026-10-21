import "../styles/cache_clock.css";
import type { Cache_clock_face_id } from "../storage/preference_store";
import type { Cache_clock_face, Cache_clock_state } from "./cache_clock";

/**
 * The faces of the cache clock, each a pure function of the fraction run out: the minutes as
 * text, and two drawn as inline SVG from Wally's egg timer prototype. The ring draws the fraction
 * as an arc; the hourglass drains its sand by a square root, the level a constant flow through
 * triangular bulbs gives. Past the end, every face turns the done colour, which the stylesheet sets.
 */

const svg_namespace = "http://www.w3.org/2000/svg";

function svg_element<Name extends keyof SVGElementTagNameMap>(
  name: Name,
  attributes: Record<string, string>,
): SVGElementTagNameMap[Name] {
  const element = document.createElementNS(svg_namespace, name);
  for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, value);
  return element;
}

export function create_cache_clock_face(
  face_id: Cache_clock_face_id,
  title: string,
  remaining_word: string,
): Cache_clock_face {
  if (face_id === "ring") return create_ring_face();
  if (face_id === "text") return create_text_face(title, remaining_word);
  return create_hourglass_face();
}

// The plain face: the minutes remaining as a word, in the same ink as the drawn faces.
function create_text_face(title: string, remaining_word: string): Cache_clock_face {
  const element = document.createElement("span");
  element.className = "cache-clock-face cache-clock-text";
  element.title = title;
  return {
    element,
    render(state: Cache_clock_state) {
      element.textContent = `${remaining_word}: ${state.minutes_left}m`;
      if (state.fraction_run_out >= 1) element.dataset.done = "";
      else delete element.dataset.done;
    },
  };
}

// The drawn faces carry the minutes as their tooltip, since their shape does not say the number.
function create_ring_face(): Cache_clock_face {
  const svg = svg_element("svg", { class: "cache-clock-face cache-clock-ring", viewBox: "0 0 100 100" });
  const title_element = svg_element("title", {});
  const track = svg_element("circle", { class: "cache-clock-ring-track", cx: "50", cy: "50", r: "44" });
  const arc = svg_element("circle", {
    class: "cache-clock-ring-arc",
    cx: "50",
    cy: "50",
    r: "44",
    pathLength: "1",
    "stroke-dasharray": "1",
    "stroke-dashoffset": "1",
    transform: "rotate(-90 50 50)",
  });
  svg.append(title_element, track, arc);

  return {
    element: svg,
    render(state: Cache_clock_state) {
      title_element.textContent = `${state.minutes_left}m`;
      arc.setAttribute("stroke-dashoffset", String(1 - state.fraction_run_out));
      // A round cap would leave a dot at zero.
      arc.style.opacity = state.fraction_run_out > 0 ? "1" : "0";
      if (state.fraction_run_out >= 1) svg.dataset.done = "";
      else delete svg.dataset.done;
    },
  };
}

// The hourglass geometry, as drawn: the neck at y 80, each bulb 68 high.
const neck_y = 80;
const bulb_height = 68;

function create_hourglass_face(): Cache_clock_face {
  const svg = svg_element("svg", { class: "cache-clock-face cache-clock-hourglass", viewBox: "0 0 100 160" });
  const title_element = svg_element("title", {});

  const defs = svg_element("defs", {});
  const glass_shape = svg_element("path", { id: "cache_clock_glass_shape", d: "M18 12 H82 L50 80 L82 148 H18 L50 80 Z" });
  const clip = svg_element("clipPath", { id: "cache_clock_glass_inside" });
  clip.append(svg_element("use", { href: "#cache_clock_glass_shape" }));
  defs.append(glass_shape, clip);

  const sand = svg_element("g", { "clip-path": "url(#cache_clock_glass_inside)" });
  const top_sand = svg_element("rect", { class: "cache-clock-sand", x: "0", width: "100" });
  const bottom_sand = svg_element("rect", { class: "cache-clock-sand", x: "0", width: "100" });
  sand.append(top_sand, bottom_sand);

  const stream = svg_element("line", { class: "cache-clock-sand-stream", x1: "50", y1: "80", x2: "50", y2: "80" });
  const glass = svg_element("use", { href: "#cache_clock_glass_shape", class: "cache-clock-glass" });
  const top_cap = svg_element("rect", { class: "cache-clock-cap", x: "10", y: "8", width: "80", height: "6", rx: "3" });
  const bottom_cap = svg_element("rect", { class: "cache-clock-cap", x: "10", y: "146", width: "80", height: "6", rx: "3" });
  svg.append(title_element, defs, sand, stream, glass, top_cap, bottom_cap);

  return {
    element: svg,
    render(state: Cache_clock_state) {
      title_element.textContent = `${state.minutes_left}m`;
      const progress = Math.min(Math.max(state.fraction_run_out, 0), 1);
      // Constant flow through triangular bulbs: the level follows a square root, not time. Mirrored
      // bulbs: both sand surfaces are always the same distance from the neck.
      const surface_distance = bulb_height * Math.sqrt(1 - progress);
      top_sand.setAttribute("y", String(neck_y - surface_distance));
      top_sand.setAttribute("height", String(surface_distance));
      bottom_sand.setAttribute("y", String(neck_y + surface_distance));
      bottom_sand.setAttribute("height", String(bulb_height - surface_distance));
      stream.setAttribute("y2", String(neck_y + surface_distance));
      if (progress >= 1) svg.dataset.done = "";
      else delete svg.dataset.done;
    },
  };
}
