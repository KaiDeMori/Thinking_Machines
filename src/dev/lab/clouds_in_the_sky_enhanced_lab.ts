import "../../styles/clouds_in_the_sky_enhanced.css";
import {
  create_clouds_in_the_sky_enhanced,
  default_cloud_modes,
  type Cloud_mode,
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
let blend_mode = "normal";
let goo_enabled = false;

const control_reloaders: Array<() => void> = [];
const blend_modes = [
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
  apply_blend_mode();
  apply_goo();
}

function apply_blend_mode(): void {
  active_visual?.element.style.setProperty("--cloud-blend", blend_mode);
}

function apply_goo(): void {
  if (active_visual) {
    active_visual.element.dataset.goo = goo_enabled ? "on" : "off";
  }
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

function add_toggle(label: string, read: () => boolean, write: (value: boolean) => void): void {
  const row = document.createElement("label");
  row.className = "lab-check";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = read();

  const name = document.createElement("span");
  name.textContent = label;

  input.addEventListener("change", () => {
    write(input.checked);
    mount_fresh_visual();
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
  select.value = blend_mode;

  select.addEventListener("change", () => {
    blend_mode = select.value;
    apply_blend_mode();
  });

  row.append(name, select);
  sliders?.append(row);
}

function add_goo_toggle(): void {
  const row = document.createElement("label");
  row.className = "lab-check";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = goo_enabled;

  const name = document.createElement("span");
  name.textContent = "Goo merge (experimental)";

  input.addEventListener("change", () => {
    goo_enabled = input.checked;
    apply_goo();
  });

  row.append(input, name);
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
  { label: "Speed", key: "speed_scale", min: 0.0, max: 8, step: 0.1 },
  { label: "Blur", key: "blur_pixels", min: 0, max: 24, step: 0.5 },
  { label: "Opacity", key: "layer_opacity", min: 0.2, max: 1, step: 0.05 },
  { label: "Bob", key: "bob_scale", min: 0, max: 6, step: 0.1 },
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
  input.value = String(active_mode[spec.key]);

  const value_display = document.createElement("span");
  value_display.className = "lab-slider__value";
  value_display.textContent = String(active_mode[spec.key]);

  input.addEventListener("input", () => {
    const value = Number(input.value);
    active_mode[spec.key] = value;
    value_display.textContent = String(value);
  });

  control_reloaders.push(() => {
    input.value = String(active_mode[spec.key]);
    value_display.textContent = String(active_mode[spec.key]);
  });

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
);
add_toggle(
  "Turbulence",
  () => active_mode.turbulence,
  (value) => {
    active_mode.turbulence = value;
  },
);
add_blend_select();
add_goo_toggle();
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
