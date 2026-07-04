import "../../styles/clouds_in_the_sky_enhanced.css";
import {
  create_clouds_in_the_sky_enhanced,
  default_cloud_modes,
  base_cloud_width,
  fastest_cloud_drift_pixels_per_second,
  type Cloud_mode,
  type Cloud_blend,
} from "../../thinking_visuals/visuals/clouds_in_the_sky_enhanced";
import type { Active_thinking_visual } from "../../thinking_visuals/thinking_visual";
import { create_logger, set_logging_enabled } from "../../diagnostics/otis_log";
import { combine_into_dual_range_input } from "./dual_range_input";

declare global {
  interface Window {
    cloud_modes: Cloud_mode[];
  }
}

type Numeric_mode_key = {
  [Key in keyof Cloud_mode]: Cloud_mode[Key] extends number ? Key : never;
}[keyof Cloud_mode];

set_logging_enabled(true);
const lab_log = create_logger("lab");

const visual_host = document.getElementById("lab_visual_host");
const controls = document.getElementById("lab_controls");
const sliders = document.getElementById("lab_sliders");
const sliders_right = document.getElementById("lab_sliders_right");

let target_panel: HTMLElement | null = sliders;

const modes = default_cloud_modes();
window.cloud_modes = modes;

let active_mode = modes[0];
let scene_seed = new_seed();
let active_visual: Active_thinking_visual | null = null;

const control_reloaders: Array<() => void> = [];
const blend_modes: Cloud_blend[] = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];

function new_seed(): number {
  return Math.floor(Math.random() * 0xffffffff);
}

function mount_fresh_visual(): void {
  active_visual?.stop();
  active_visual = create_clouds_in_the_sky_enhanced(active_mode, scene_seed);
  visual_host?.append(active_visual.element);
}

function reload_controls(): void {
  for (const reload of control_reloaders) {
    reload();
  }
}

function add_phase_control(label: string, trigger: () => void): void {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", () => {
    lab_log.log(`${label} clicked`);
    trigger();
  });
  controls?.append(button);
}

function add_group_header(text: string): void {
  const header = document.createElement("div");
  header.className = "lab-group";
  header.textContent = text;
  target_panel?.append(header);
}

function add_mode_listbox(): void {
  const listbox = document.createElement("select");
  listbox.className = "lab-mode-select";

  modes.forEach((mode, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = mode.label;
    listbox.append(option);
  });
  listbox.value = String(modes.indexOf(active_mode));

  listbox.addEventListener("change", () => {
    active_mode = modes[Number(listbox.value)];
    reload_controls();
    mount_fresh_visual();
  });

  control_reloaders.push(() => {
    listbox.value = String(modes.indexOf(active_mode));
  });

  target_panel?.append(listbox);
  // A dynamically created select is first laid out as a collapsed dropdown; setting
  // its size once connected and forcing a reflow makes it render as a multi-row listbox.
  listbox.size = modes.length;
  void listbox.offsetHeight;
}

function add_toggle(
  label: string,
  read: () => boolean,
  write: (value: boolean) => void,
  requires_remount: boolean,
  hint: string,
): void {
  const row = document.createElement("label");
  row.className = "lab-check";
  row.title = hint;

  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = read();

  const name = document.createElement("span");
  name.textContent = label;

  input.addEventListener("change", () => {
    write(input.checked);
    if (requires_remount) {
      mount_fresh_visual();
    }
  });

  control_reloaders.push(() => {
    input.checked = read();
  });
  row.append(input, name);
  target_panel?.append(row);
}

function add_blend_select(hint: string): void {
  const row = document.createElement("label");
  row.className = "lab-check";
  row.title = hint;

  const name = document.createElement("span");
  name.textContent = "Blend";

  const select = document.createElement("select");
  select.className = "lab-blend-select";
  for (const value of blend_modes) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  }
  select.value = active_mode.blend;

  select.addEventListener("change", () => {
    active_mode.blend = blend_modes[select.selectedIndex];
  });

  control_reloaders.push(() => {
    select.value = active_mode.blend;
  });

  row.append(name, select);
  target_panel?.append(row);
}

interface Slider_spec {
  label: string;
  key: Numeric_mode_key;
  min: number;
  max: number;
  step: number;
  unit: string;
  /** Multiplies the raw model value for the readout only, so a stored factor reads as a real-world unit; the slider still drives the raw value. */
  display_scale?: number;
  hint: string;
}

interface Region_slider_spec {
  label: string;
  min_key: Numeric_mode_key;
  max_key: Numeric_mode_key;
  min: number;
  max: number;
  step: number;
  unit: string;
  /** Multiplies the raw model values for the readout only, so a stored factor reads as a real-world unit; the sliders still drive the raw values. */
  display_scale?: number;
  hint: string;
}

// Must equal --thumb-width on .lab-dual-range in the lab's stylesheet; the resize math and
// the CSS that reserves thumb space both depend on this being the same value.
const DUAL_RANGE_THUMB_WIDTH_PIXELS = 16;

const scene_sliders: Slider_spec[] = [
  { label: "Cloud count", key: "target_cloud_count", min: 1, max: 30, step: 1, unit: "", hint: "How many clouds share the sky at once." },
];

const spread_sliders: Region_slider_spec[] = [
  {
    label: "Cloud size",
    min_key: "scale_min",
    max_key: "scale_max",
    min: 0.2,
    max: 3,
    step: 0.05,
    unit: "px",
    display_scale: base_cloud_width,
    hint: "Width range of clouds, narrowest to widest (each cloud varies slightly around this).",
  },
  {
    label: "Lifespan",
    min_key: "lifespan_min_seconds",
    max_key: "lifespan_max_seconds",
    min: 3,
    max: 240,
    step: 1,
    unit: "s",
    hint: "How long clouds live, shortest to longest.",
  },
];

const envelope_sliders: Slider_spec[] = [
  {
    label: "Birth scale",
    key: "birth_scale_percent",
    min: 0,
    max: 100,
    step: 1,
    unit: "%",
    hint: "Starting size as a percentage of a cloud's full size. 100% keeps size constant; lower values make clouds grow in from small.",
  },
  { label: "Fade in", key: "fade_in_seconds", min: 0.1, max: 12, step: 0.1, unit: "s", hint: "Seconds a cloud takes to fade in when it appears." },
  { label: "Fade out", key: "fade_out_seconds", min: 0.1, max: 15, step: 0.1, unit: "s", hint: "Seconds a cloud takes to fade out as it leaves." },
];

const drift_slider: Slider_spec = {
  label: "Drift",
  key: "speed_scale",
  min: 0,
  max: 8,
  step: 0.1,
  unit: "px/s",
  display_scale: fastest_cloud_drift_pixels_per_second,
  hint: "Sideways drift speed of the fastest (closest) cloud; nearer clouds drift faster, farther ones slower.",
};

const bob_slider: Region_slider_spec = {
  label: "Bob",
  min_key: "bob_min_pixels",
  max_key: "bob_max_pixels",
  min: 0,
  max: 40,
  step: 1,
  unit: "px",
  hint: "Vertical sway amplitude range, gentlest to strongest.",
};

const churn_slider: Slider_spec = {
  label: "Churn",
  key: "churn_pixels",
  min: 0,
  max: 3,
  step: 0.01,
  unit: "px",
  hint: "How much each cloud's shape wobbles.",
};

const look_sliders: Slider_spec[] = [
  { label: "Blur", key: "blur_pixels", min: 0, max: 24, step: 0.5, unit: "px", hint: "Edge softness of the clouds." },
  { label: "Opacity", key: "layer_opacity", min: 0.2, max: 1, step: 0.05, unit: "", hint: "Overall see-through-ness of the cloud layer." },
];

function add_slider(spec: Slider_spec): void {
  const row = document.createElement("label");
  row.className = "lab-slider";
  row.title = spec.hint;

  const name = document.createElement("span");
  name.className = "lab-slider__label";
  name.textContent = spec.label;

  const input = document.createElement("input");
  input.type = "range";
  input.min = String(spec.min);
  input.max = String(spec.max);
  input.step = String(spec.step);

  const value_display = document.createElement("span");
  value_display.className = "lab-slider__value";

  function show(value: number): string {
    const shown = spec.display_scale === undefined ? value : Math.round(value * spec.display_scale);
    return `${shown}${spec.unit}`;
  }

  function sync_from_mode(): void {
    const capped = Math.min(spec.max, Math.max(spec.min, active_mode[spec.key]));
    active_mode[spec.key] = capped;
    input.value = String(capped);
    value_display.textContent = show(capped);
  }

  input.addEventListener("input", () => {
    const value = Number(input.value);
    active_mode[spec.key] = value;
    value_display.textContent = show(value);
  });

  control_reloaders.push(sync_from_mode);
  sync_from_mode();

  row.append(name, input, value_display);
  target_panel?.append(row);
}

function add_slider_group(header: string, specs: Slider_spec[]): void {
  add_group_header(header);
  for (const spec of specs) {
    add_slider(spec);
  }
}

function add_region_slider(spec: Region_slider_spec): void {
  const row = document.createElement("label");
  row.className = "lab-slider lab-slider--region";
  row.title = spec.hint;

  const name = document.createElement("span");
  name.className = "lab-slider__label";
  name.textContent = spec.label;

  const min_input = document.createElement("input");
  min_input.type = "range";
  min_input.min = String(spec.min);
  min_input.max = String(spec.max);
  min_input.step = String(spec.step);

  const max_input = document.createElement("input");
  max_input.type = "range";
  max_input.min = String(spec.min);
  max_input.max = String(spec.max);
  max_input.step = String(spec.step);

  const region = document.createElement("div");
  region.className = "lab-dual-range";
  region.append(min_input, max_input);

  const value_display = document.createElement("span");
  value_display.className = "lab-slider__value lab-slider__value--range";

  const min_value_display = document.createElement("span");
  min_value_display.className = "lab-slider__value-min";

  const dash_display = document.createElement("span");
  dash_display.className = "lab-slider__value-dash";
  dash_display.textContent = "–";

  const max_value_display = document.createElement("span");
  max_value_display.className = "lab-slider__value-max";

  value_display.append(min_value_display, dash_display, max_value_display);

  function show(min_value: number, max_value: number): void {
    const shown_min = spec.display_scale === undefined ? min_value : Math.round(min_value * spec.display_scale);
    const shown_max = spec.display_scale === undefined ? max_value : Math.round(max_value * spec.display_scale);
    min_value_display.textContent = String(shown_min);
    max_value_display.textContent = `${shown_max}${spec.unit}`;
  }

  const dual_range = combine_into_dual_range_input(min_input, max_input, DUAL_RANGE_THUMB_WIDTH_PIXELS);

  function sync_from_mode(): void {
    const min_value = Math.min(spec.max, Math.max(spec.min, active_mode[spec.min_key]));
    const max_value = Math.min(spec.max, Math.max(spec.min, active_mode[spec.max_key]));
    active_mode[spec.min_key] = min_value;
    active_mode[spec.max_key] = max_value;
    dual_range.set_values(min_value, max_value);
    show(min_value, max_value);
  }

  min_input.addEventListener("input", () => {
    const value = Number(min_input.value);
    active_mode[spec.min_key] = value;
    show(value, Number(max_input.value));
  });

  max_input.addEventListener("input", () => {
    const value = Number(max_input.value);
    active_mode[spec.max_key] = value;
    show(Number(min_input.value), value);
  });

  control_reloaders.push(sync_from_mode);
  sync_from_mode();

  row.append(name, region, value_display);
  target_panel?.append(row);
}

function add_region_slider_group(header: string, specs: Region_slider_spec[]): void {
  add_group_header(header);
  for (const spec of specs) {
    add_region_slider(spec);
  }
}

add_phase_control("Start", () => active_visual?.start());
add_phase_control("Run", () => active_visual?.run());
add_phase_control("Finish", () => active_visual?.finish());
add_phase_control("Stop", () => active_visual?.stop());
add_phase_control("Reset", () => {
  scene_seed = new_seed();
  mount_fresh_visual();
});
add_phase_control("Export", () => console.log(JSON.stringify(active_mode, null, 2)));

target_panel = sliders;
add_group_header("Mode");
add_mode_listbox();
add_slider_group("Scene", scene_sliders);
add_region_slider_group("Spread", spread_sliders);
add_slider_group("Envelope", envelope_sliders);

target_panel = sliders_right;
add_group_header("Motion");
add_slider(drift_slider);
add_region_slider(bob_slider);
add_slider(churn_slider);
add_slider_group("Look", look_sliders);
add_blend_select("How overlapping clouds blend together.");
add_toggle(
  "Varied silhouette",
  () => active_mode.silhouette === "varied",
  (value) => {
    active_mode.silhouette = value ? "varied" : "symmetric";
  },
  true,
  "Varied shapes per cloud, or one symmetric cartoon shape.",
);
add_toggle(
  "Turbulence",
  () => active_mode.turbulence,
  (value) => {
    active_mode.turbulence = value;
  },
  false,
  "Fractal wispy edges (SVG filter).",
);
add_toggle(
  "Goo merge",
  () => active_mode.goo,
  (value) => {
    active_mode.goo = value;
  },
  false,
  "Merge overlapping clouds into blobs (heavy).",
);

let gui_visible = true;
function set_gui_visible(visible: boolean): void {
  const display = visible ? "" : "none";
  if (controls) {
    controls.style.display = display;
  }
  if (sliders) {
    sliders.style.display = display;
  }
  if (sliders_right) {
    sliders_right.style.display = display;
  }
}

document.addEventListener("keydown", (event) => {
  if ((event.key === "g" || event.key === "G") && !event.ctrlKey && !event.metaKey && !event.altKey) {
    gui_visible = !gui_visible;
    set_gui_visible(gui_visible);
  }
});

mount_fresh_visual();
