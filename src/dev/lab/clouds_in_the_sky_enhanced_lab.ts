import "../../styles/clouds_in_the_sky_enhanced.css";
import {
  create_clouds_in_the_sky_enhanced,
  default_cloud_modes,
  type Cloud_mode,
  type Cloud_blend,
} from "../../thinking_visuals/visuals/clouds_in_the_sky_enhanced";
import type { Active_thinking_visual } from "../../thinking_visuals/thinking_visual";
import { create_logger, set_logging_enabled } from "../../diagnostics/otis_log";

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

  sliders?.append(listbox);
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
): void {
  const row = document.createElement("label");
  row.className = "lab-check";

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
  sliders?.append(row);
}

function add_blend_select(): void {
  const row = document.createElement("label");
  row.className = "lab-check";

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
  sliders?.append(row);
}

interface Slider_spec {
  label: string;
  key: Numeric_mode_key;
  min: number;
  max: number;
  step: number;
}

const slider_specs: Slider_spec[] = [
  { label: "Count", key: "target_cloud_count", min: 1, max: 30, step: 1 },
  { label: "Size min", key: "scale_min", min: 0.2, max: 1.5, step: 0.05 },
  { label: "Size max", key: "scale_max", min: 0.5, max: 3, step: 0.05 },
  { label: "Birth size", key: "lifetime_size_floor", min: 0.1, max: 1, step: 0.05 },
  { label: "Speed", key: "speed_scale", min: 0.0, max: 8, step: 0.1 },
  { label: "Blur", key: "blur_pixels", min: 0, max: 24, step: 0.5 },
  { label: "Opacity", key: "layer_opacity", min: 0.2, max: 1, step: 0.05 },
  { label: "Bob", key: "bob_scale", min: 0, max: 6, step: 0.1 },
  { label: "Churn", key: "churn", min: 0, max: 3, step: 0.01 },
  { label: "Fade in", key: "fade_in_seconds", min: 0.1, max: 12, step: 0.1 },
  { label: "Fade out", key: "fade_out_seconds", min: 0.1, max: 15, step: 0.1 },
  { label: "Life min", key: "lifespan_min_seconds", min: 3, max: 120, step: 1 },
  { label: "Life max", key: "lifespan_max_seconds", min: 5, max: 240, step: 1 },
];

function add_slider(spec: Slider_spec): void {
  const row = document.createElement("label");
  row.className = "lab-slider";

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

  function sync_from_mode(): void {
    const capped = Math.min(spec.max, Math.max(spec.min, active_mode[spec.key]));
    active_mode[spec.key] = capped;
    input.value = String(capped);
    value_display.textContent = String(capped);
  }

  input.addEventListener("input", () => {
    const value = Number(input.value);
    active_mode[spec.key] = value;
    value_display.textContent = String(value);
  });

  control_reloaders.push(sync_from_mode);
  sync_from_mode();

  row.append(name, input, value_display);
  sliders?.append(row);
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

add_mode_listbox();
add_toggle(
  "Varied silhouette",
  () => active_mode.silhouette === "varied",
  (value) => {
    active_mode.silhouette = value ? "varied" : "symmetric";
  },
  true,
);
add_toggle(
  "Turbulence",
  () => active_mode.turbulence,
  (value) => {
    active_mode.turbulence = value;
  },
  false,
);
add_toggle(
  "Goo merge",
  () => active_mode.goo,
  (value) => {
    active_mode.goo = value;
  },
  false,
);
add_blend_select();
for (const spec of slider_specs) {
  add_slider(spec);
}

let gui_visible = true;
function set_gui_visible(visible: boolean): void {
  const display = visible ? "" : "none";
  if (controls) {
    controls.style.display = display;
  }
  if (sliders) {
    sliders.style.display = display;
  }
}

document.addEventListener("keydown", (event) => {
  if ((event.key === "g" || event.key === "G") && !event.ctrlKey && !event.metaKey && !event.altKey) {
    gui_visible = !gui_visible;
    set_gui_visible(gui_visible);
  }
});

mount_fresh_visual();
