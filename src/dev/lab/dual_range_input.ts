// Combines two native <input type="range"> elements into one dual-thumb "region" slider.
// Adapted from Stanko's dual-range-input (MIT): https://github.com/stanko/dual-range-input
//
// The two inputs sit side by side in a flex row. Their widths are resized via flex-basis so
// their tracks meet at the midpoint between the two selected values, and each input's own
// min/max attribute is pinned to that midpoint — so the thumbs can never cross.
//
// Each input also gets a `--fill-pos` custom property marking where the selected region begins
// on its track, so the stylesheet can paint the fill between the two thumbs. The value folds in
// the thumb-width correction, so the colour boundary lands under the thumb centre rather than at
// the track edge (the thumb travel is inset by half a thumb at each end).

export interface Dual_range_input {
  update(method?: "floor" | "ceil"): void;
  set_values(min_value: number, max_value: number): void;
}

const MIDPOINT_PRECISION = 3;

function fill_fraction(value: number, from: number, to: number): number {
  const span = to - from;
  return span > 0 ? (value - from) / span : 0;
}

export function combine_into_dual_range_input(
  min_input: HTMLInputElement,
  max_input: HTMLInputElement,
  thumb_width_pixels: number,
): Dual_range_input {
  const domain_min = parseFloat(min_input.min);
  const domain_max = parseFloat(max_input.max);
  const domain_span = domain_max - domain_min;
  const step = parseFloat(min_input.step) || 1;

  function update(method: "floor" | "ceil" = "ceil"): void {
    const min_value = parseFloat(min_input.value);
    const max_value = parseFloat(max_input.value);
    const half_span = (max_value - min_value) / 2;
    const midpoint = min_value + Math[method](half_span / step) * step;

    const left_percent = (((midpoint - domain_min) / domain_span) * 100).toFixed(MIDPOINT_PRECISION);
    const right_percent = (((domain_max - midpoint) / domain_span) * 100).toFixed(MIDPOINT_PRECISION);

    min_input.style.flexBasis = `calc(${left_percent}% + ${thumb_width_pixels}px)`;
    max_input.style.flexBasis = `calc(${right_percent}% + ${thumb_width_pixels}px)`;

    min_input.max = midpoint.toFixed(MIDPOINT_PRECISION);
    max_input.min = midpoint.toFixed(MIDPOINT_PRECISION);

    apply_fill(min_input, fill_fraction(min_value, domain_min, midpoint));
    apply_fill(max_input, fill_fraction(max_value, midpoint, domain_max));
  }

  function apply_fill(input: HTMLInputElement, fraction: number): void {
    const filled_percent = (fraction * 100).toFixed(MIDPOINT_PRECISION);
    const thumb_offset = (0.5 - fraction).toFixed(MIDPOINT_PRECISION);
    input.style.setProperty("--fill-pos", `calc(${filled_percent}% + (${thumb_offset} * ${thumb_width_pixels}px))`);
  }

  function set_values(min_value: number, max_value: number): void {
    // Widen back to the full domain first so the assignments below can't get clamped by
    // whatever midpoint was pinned from a previous interaction.
    min_input.max = String(domain_max);
    max_input.min = String(domain_min);
    min_input.value = String(min_value);
    max_input.value = String(max_value);
    update();
  }

  const update_ceil = () => update("ceil");
  const update_floor = () => update("floor");

  min_input.addEventListener("input", update_ceil);
  min_input.addEventListener("focus", update_ceil);
  min_input.addEventListener("mousedown", update_ceil);
  min_input.addEventListener("touchstart", update_ceil);

  max_input.addEventListener("input", update_floor);
  max_input.addEventListener("focus", update_floor);
  max_input.addEventListener("mousedown", update_floor);
  max_input.addEventListener("touchstart", update_floor);

  update();

  return { update, set_values };
}
