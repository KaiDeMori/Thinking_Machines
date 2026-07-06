import "../styles/theme_tokens.css";
import "../styles/thinking_visuals.css";
import { thinking_visuals } from "../thinking_visuals/thinking_visual_catalog";
import type { Active_thinking_visual, Thinking_visual, Thinking_visual_context } from "../thinking_visuals/thinking_visual";
import { create_thinking_visual_overlay } from "../thinking_visuals/thinking_visual_overlay";
import { create_clouds_in_the_sky, default_clouds_in_the_sky_settings, shipped_cloud_modes, type Active_clouds_in_the_sky } from "../thinking_visuals/visuals/clouds_in_the_sky";
import { create_fractal_clouds, default_fractal_clouds_settings } from "../thinking_visuals/visuals/fractal_clouds";
import type { Motion_timing } from "../thinking_visuals/visuals/capped_frame_loop";

// Tuned settings survive resets and reloads: the gallery continuously snapshots the active
// world's settings into localStorage, and every world mount restores them merged over the
// world's defaults (so removed or added fields never break a stored snapshot).
const settings_storage_prefix = "thinking_visuals_gallery/settings/";

function load_stored_settings<T extends object>(world_id: string, defaults: T): T {
  const raw = localStorage.getItem(settings_storage_prefix + world_id);
  if (!raw) {
    return defaults;
  }
  return { ...defaults, ...(JSON.parse(raw) as Partial<T>) };
}

function store_settings(world_id: string, settings: object): void {
  const key = settings_storage_prefix + world_id;
  const serialized = JSON.stringify(settings);
  if (localStorage.getItem(key) !== serialized) {
    localStorage.setItem(key, serialized);
  }
}

function require_element<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
}

const controls = require_element<HTMLElement>("#gallery_controls");
const overlay_host = require_element<HTMLElement>("#overlay_host");

let last_active: Active_thinking_visual | null = null;
let selected_motion_timing: Motion_timing = "frame_based";
let selected_time_scale = 1;

/** Applies the gallery's dev choices where the active visual supports them; visuals without
 *  these controls ignore them. */
function apply_dev_controls(active: Active_thinking_visual): void {
  const clouds = active as Partial<Active_clouds_in_the_sky>;
  clouds.set_motion_timing?.(selected_motion_timing);
  clouds.set_time_scale?.(selected_time_scale);
}

function with_dev_controls(visual: Thinking_visual): Thinking_visual {
  return {
    ...visual,
    create(context: Thinking_visual_context): Active_thinking_visual {
      const active = visual.create(context);
      last_active = active;
      apply_dev_controls(active);
      return active;
    },
  };
}

const stub_visual_context: Thinking_visual_context = {
  request_salient_words: async () => ["clouds", "meadow", "gallery", "thinking", "machines"],
  request_away_hint: async () => "Gallery mode — no Otis involved.",
};

const overlay = create_thinking_visual_overlay({
  reveal_label: "Reveal",
  on_reveal: () => overlay.deactivate(),
  visual_context: stub_visual_context,
});
overlay_host.append(overlay.element);

let last_activation: { visual: Thinking_visual; world_id: string | null } | null = null;
let active_world_id: string | null = null;

function activate_visual(visual: Thinking_visual, world_id: string | null = null): void {
  last_activation = { visual, world_id };
  active_world_id = world_id;
  overlay.activate(with_dev_controls(visual));
}

function clouds_world_visual(): Thinking_visual {
  return {
    id: "clouds_in_the_sky",
    hint_icon: "☁",
    accessible_name: "Clouds in the sky",
    create: () => create_clouds_in_the_sky(load_stored_settings("clouds_in_the_sky", default_clouds_in_the_sky_settings())),
  };
}

function fractal_world_visual(): Thinking_visual {
  return {
    id: "fractal_clouds",
    hint_icon: "⛅",
    accessible_name: "Fractal clouds",
    create: () => create_fractal_clouds(load_stored_settings("fractal_clouds", default_fractal_clouds_settings())),
  };
}

function add_group(label: string): void {
  const group = document.createElement("span");
  group.className = "gallery-group";
  group.textContent = label;
  controls.append(group);
}

function add_button(label: string, on_click: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", on_click);
  controls.append(button);
  return button;
}

function add_break(): void {
  const break_element = document.createElement("div");
  break_element.className = "gallery-break";
  controls.append(break_element);
}

function add_choice_group<T>(
  label: string,
  choices: Array<{ label: string; value: T }>,
  initial: T,
  on_select: (value: T) => void,
): void {
  add_group(label);
  const buttons: HTMLButtonElement[] = [];
  for (const choice of choices) {
    const button = add_button(choice.label, () => {
      for (const other of buttons) {
        other.dataset.selected = "false";
      }
      button.dataset.selected = "true";
      on_select(choice.value);
    });
    button.dataset.selected = choice.value === initial ? "true" : "false";
    buttons.push(button);
  }
}

add_group("Visuals");
for (const visual of thinking_visuals) {
  add_button(`${visual.hint_icon} ${visual.accessible_name}`, () => {
    if (visual.id === "clouds_in_the_sky") {
      activate_visual(clouds_world_visual(), "clouds_in_the_sky");
    } else if (visual.id === "fractal_clouds") {
      activate_visual(fractal_world_visual(), "fractal_clouds");
    } else {
      activate_visual(visual);
    }
  });
}

add_group("Cloud modes");
for (const preset of shipped_cloud_modes()) {
  add_button(`☁ ${preset.label}`, () => {
    // Choosing a mode deliberately replaces the stored tuning with the preset.
    store_settings("clouds_in_the_sky", preset.settings);
    activate_visual(clouds_world_visual(), "clouds_in_the_sky");
  });
}

add_group("Lifecycle");
add_button("Finish", () => overlay.finish());
add_button("Reset", () => {
  if (!last_activation) {
    return;
  }
  // The tuning UI stays in place across a reset: capture which panels are open on the
  // outgoing world and reopen them on the fresh one.
  const outgoing = last_active as Partial<Active_clouds_in_the_sky> | null;
  const open_panels = outgoing?.read_open_panels?.() ?? [];
  activate_visual(last_activation.visual, last_activation.world_id);
  if (open_panels.length > 0) {
    const incoming = last_active as Partial<Active_clouds_in_the_sky> | null;
    incoming?.open_panels?.(open_panels);
  }
});

add_group("Settings");
const copy_settings_button = add_button("Copy JSON", async () => {
  // One object holding every stored world tuning, keyed by world id — the raw material for
  // baking dialed-in settings back into the shipped modes.
  const collected: Record<string, unknown> = {};
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith(settings_storage_prefix)) continue;
    collected[key.slice(settings_storage_prefix.length)] = JSON.parse(localStorage.getItem(key)!);
  }
  await navigator.clipboard.writeText(JSON.stringify(collected, null, 2));
  copy_settings_button.textContent = "Copied ✓";
  setTimeout(() => {
    copy_settings_button.textContent = "Copy JSON";
  }, 1200);
});

add_break();

add_choice_group<Motion_timing>(
  "Motion timing",
  [
    { label: "time_based", value: "time_based" },
    { label: "frame_based", value: "frame_based" },
  ],
  selected_motion_timing,
  (value) => {
    selected_motion_timing = value;
    if (last_active) {
      apply_dev_controls(last_active);
    }
  },
);

add_choice_group<number>(
  "Time scale",
  [
    { label: "1×", value: 1 },
    { label: "10×", value: 10 },
    { label: "2000×", value: 2000 },
  ],
  selected_time_scale,
  (value) => {
    selected_time_scale = value;
    if (last_active) {
      apply_dev_controls(last_active);
    }
  },
);

const fps_counter = document.createElement("span");
fps_counter.className = "gallery-hint";
fps_counter.textContent = "FPS: —";
controls.append(fps_counter);

const fps_sample_frame_count = 10;
let fps_frames_since_sample = 0;
let fps_sample_start_time = performance.now();

function sample_fps(now: number): void {
  fps_frames_since_sample += 1;
  if (fps_frames_since_sample >= fps_sample_frame_count) {
    const elapsed_seconds = (now - fps_sample_start_time) / 1000;
    if (active_world_id) {
      const settings_reader = last_active as { read_settings?: () => object } | null;
      const current_settings = settings_reader?.read_settings?.();
      if (current_settings) {
        store_settings(active_world_id, current_settings);
      }
    }
    const step_reader = last_active as { read_step_milliseconds?: () => number } | null;
    const step_milliseconds = step_reader?.read_step_milliseconds?.();
    const step_readout = step_milliseconds === undefined ? "" : ` · step: ${step_milliseconds.toFixed(1)} ms`;
    fps_counter.textContent = `FPS: ${(fps_frames_since_sample / elapsed_seconds).toFixed(1)}${step_readout}`;
    fps_frames_since_sample = 0;
    fps_sample_start_time = now;
  }
  requestAnimationFrame(sample_fps);
}
requestAnimationFrame(sample_fps);
