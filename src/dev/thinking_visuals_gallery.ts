import "../styles/theme_tokens.css";
import { parked_thinking_visuals, thinking_visuals } from "../thinking_visuals/thinking_visual_catalog";
import type { Active_thinking_visual, Thinking_visual, Thinking_visual_context } from "../thinking_visuals/thinking_visual";
import { create_thinking_visual_overlay } from "../thinking_visuals/thinking_visual_overlay";
import { create_clouds_in_the_sky, shipped_cloud_modes, type Active_clouds_in_the_sky, type Clouds_in_the_sky_settings } from "../thinking_visuals/visuals/clouds_in_the_sky";
import { create_fractal_clouds, shipped_fractal_styles, type Fractal_clouds_settings } from "../thinking_visuals/visuals/fractal_clouds";
import { create_fractal_clouds_WebGL, shipped_fractal_WebGL_styles, type Fractal_clouds_WebGL_settings } from "../thinking_visuals/visuals/fractal_clouds_WebGL";
import type { Motion_timing } from "../thinking_visuals/visuals/capped_frame_loop";
import { paint_thumbnail, thumbnail_size } from "../thinking_visuals/thumbnail/thumbnail";
import { gallery_settings_storage_prefix } from "./gallery_settings_storage_prefix";
import type { Prefixed_storage_identifier } from "../storage/storage_prefix";

interface Gallery_style {
  style_id: string;
  display_name: string;
  settings: object;
}

interface Gallery_world {
  world_id: string;
  label: string;
  hint_icon: string;
  styles: Gallery_style[];
  create_with_settings(settings: object): Active_thinking_visual;
}

const gallery_worlds: Gallery_world[] = [
  {
    world_id: "clouds_in_the_sky",
    label: "Clouds in the sky",
    hint_icon: "☁",
    styles: shipped_cloud_modes(),
    create_with_settings: (settings) => create_clouds_in_the_sky(settings as Clouds_in_the_sky_settings),
  },
  {
    world_id: "fractal_clouds",
    label: "Fractal clouds",
    hint_icon: "⛅",
    styles: shipped_fractal_styles(),
    create_with_settings: (settings) => create_fractal_clouds(settings as Fractal_clouds_settings),
  },
  {
    world_id: "fractal_clouds_WebGL",
    label: "Fractal clouds (WebGL)",
    hint_icon: "⛅",
    styles: shipped_fractal_WebGL_styles(),
    create_with_settings: (settings) => create_fractal_clouds_WebGL(settings as Fractal_clouds_WebGL_settings),
  },
];

// A world is a category, never a scene by itself: it needs one of its settings — a shipped style, tuned or pristine — to start. Tuned values persist per settings button, keyed world/style, and every mount restores them merged over the style's shipped values (so removed or added fields never break a stored snapshot).
function settings_storage_key(world_id: string, style_id: string): Prefixed_storage_identifier {
  return `${gallery_settings_storage_prefix}${world_id}/${style_id}`;
}

function load_stored_settings<T extends object>(storage_key: string, shipped: T): T {
  const raw = localStorage.getItem(storage_key);
  if (!raw) {
    return shipped;
  }
  return { ...shipped, ...(JSON.parse(raw) as Partial<T>) };
}

function store_settings(storage_key: string, settings: object): void {
  const serialized = JSON.stringify(settings);
  if (localStorage.getItem(storage_key) !== serialized) {
    localStorage.setItem(storage_key, serialized);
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
  request_soundscape: async () => "Gallery mode — no Otis involved.",
};

const overlay = create_thinking_visual_overlay({
  reveal_label: "Reveal",
  on_reveal: () => overlay.deactivate(),
  visual_context: stub_visual_context,
});
overlay_host.append(overlay.element);

let last_activation: { visual: Thinking_visual; settings_key: string | null } | null = null;
let active_settings_key: string | null = null;

function activate_visual(visual: Thinking_visual, settings_key: string | null = null): void {
  last_activation = { visual, settings_key };
  active_settings_key = settings_key;
  // Read the outgoing scene's panel visibility before it is torn down, so a mode switch carries it forward instead of resetting it — only the very first scene opens in Author Mode; every later switch leaves visibility exactly where the user last put it.
  const carried_open_panels = (last_active as Partial<Active_clouds_in_the_sky> | null)?.read_open_panels?.() ?? ["meadow", "clouds"];
  overlay.activate(with_dev_controls(visual));
  if (settings_key) {
    (last_active as Partial<Active_clouds_in_the_sky> | null)?.open_panels?.(carried_open_panels);
  }
}

/**
 * A scene: the world mounted with one of its settings.
 * The button's latest tuned state is loaded at every (re)creation.
 */
function scene_visual(world: Gallery_world, style: Gallery_style): Thinking_visual {
  const storage_key = settings_storage_key(world.world_id, style.style_id);
  return {
    world_id: world.world_id,
    hint_icon: world.hint_icon,
    display_name: `${world.label} — ${style.display_name}`,
    create: () => world.create_with_settings(load_stored_settings(storage_key, style.settings)),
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

const world_buttons: HTMLButtonElement[] = [];
const style_buttons: HTMLButtonElement[] = [];

add_group("Worlds");
for (const world of gallery_worlds) {
  const button = add_button(`${world.hint_icon} ${world.label}`, () => {
    for (const other of world_buttons) {
      other.dataset.selected = "false";
    }
    button.dataset.selected = "true";
    show_world_settings(world);
  });
  world_buttons.push(button);
}

add_group("Settings");
const settings_buttons_host = document.createElement("span");
settings_buttons_host.className = "gallery-settings";
controls.append(settings_buttons_host);

function show_world_settings(world: Gallery_world): void {
  settings_buttons_host.replaceChildren();
  style_buttons.length = 0;
  for (const style of world.styles) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = style.display_name;
    button.addEventListener("click", () => {
      for (const other of style_buttons) {
        other.dataset.selected = "false";
      }
      button.dataset.selected = "true";
      activate_visual(scene_visual(world, style), settings_storage_key(world.world_id, style.style_id));
    });
    style_buttons.push(button);
    settings_buttons_host.append(button);
  }
}

// The first world starts out selected and its first style starts immediately, so the page opens straight into a scene in Author Mode.
world_buttons[0].dataset.selected = "true";
show_world_settings(gallery_worlds[0]);
style_buttons[0]?.click();

add_group("Visuals");
for (const visual of [...thinking_visuals, ...parked_thinking_visuals]) {
  if (gallery_worlds.some((world) => world.world_id === visual.world_id)) continue;
  add_button(`${visual.hint_icon} ${visual.display_name}`, () => activate_visual(visual));
}

add_group("Lifecycle");
add_button("Finish", () => {
  // The dev presses Finish to watch the reply-arrived moment, so leave Author Mode first — through the normal path — or the held driver would let nothing drain.
  (last_active as Partial<Active_clouds_in_the_sky> | null)?.open_panels?.([]);
  overlay.finish();
});
add_button("Reset Scene", () => {
  const active = last_active as Partial<Active_clouds_in_the_sky> | null;
  if (active?.reset_scene) {
    // A restart in place begins a new wait, so a reveal button left from Finish disarms.
    overlay.hide_reveal();
    active.reset_scene();
    return;
  }
  // Visuals without the transport restart by recreation.
  if (last_activation) {
    activate_visual(last_activation.visual, last_activation.settings_key);
  }
});

add_break();

add_group("Export");
const copy_settings_button = add_button("Copy JSON", async () => {
  // Every predefined setting of every world — current tuned values where they exist, the shipped values where they don't. The shape a future settings file would carry.
  const collected: Record<string, Record<string, object>> = {};
  for (const world of gallery_worlds) {
    const world_settings: Record<string, object> = {};
    for (const style of world.styles) {
      world_settings[style.style_id] = load_stored_settings(settings_storage_key(world.world_id, style.style_id), style.settings);
    }
    collected[world.world_id] = world_settings;
  }
  await navigator.clipboard.writeText(JSON.stringify(collected, null, 2));
  copy_settings_button.textContent = "Copied ✓";
  setTimeout(() => {
    copy_settings_button.textContent = "Copy JSON";
  }, 1200);
});

// Throwaway floating panel (bottom-centre, dev only) for tuning the style emblems: pick a shipped style to paint its emblem from the button's current (tuned) settings, and reroll the seed. Independent of any running scene, and out of the controls strip so it never breaks the layout.
const thumbnail_panel = document.createElement("div");
thumbnail_panel.className = "thumbnail-panel";
const thumbnail_title = document.createElement("div");
thumbnail_title.className = "thumbnail-panel__title";
thumbnail_title.textContent = "Thumbnails";
const thumbnail_preview = document.createElement("canvas");
thumbnail_preview.width = thumbnail_size;
thumbnail_preview.height = thumbnail_size;
const thumbnail_buttons = document.createElement("div");
thumbnail_buttons.className = "thumbnail-panel__buttons";
thumbnail_panel.append(thumbnail_title, thumbnail_preview, thumbnail_buttons);
document.body.append(thumbnail_panel);

// The panel floats over the scene, so it starts hidden and the dev reveals it only while tuning emblems; otherwise it sits in the way of fine-tuning the running scene.
add_group("Thumbnails");
let thumbnail_panel_visible = false;
const thumbnail_toggle_button = add_button("Show", () => {
  thumbnail_panel_visible = !thumbnail_panel_visible;
  apply_thumbnail_panel_visibility();
});

/** Reflects the current toggle state onto both the floating panel and its strip button.
 *  Inline display beats the panel class's own `display: flex`, so an empty string restores it. */
function apply_thumbnail_panel_visibility(): void {
  thumbnail_panel.style.display = thumbnail_panel_visible ? "" : "none";
  thumbnail_toggle_button.dataset.selected = thumbnail_panel_visible ? "true" : "false";
  thumbnail_toggle_button.textContent = thumbnail_panel_visible ? "Hide" : "Show";
}
apply_thumbnail_panel_visibility();

const thumbnail_context = thumbnail_preview.getContext("2d");
let thumbnail_choice: { world_id: string; style_id: string; settings: object } | null = null;

// Every style's last-painted seed, so switching styles and Download all both show and export exactly the composition last settled on here, never a fresh reroll picked independently.
const thumbnail_seeds = new Map<string, number>();

function thumbnail_seed_key(world_id: string, style_id: string): string {
  return `${world_id}/${style_id}`;
}

function repaint_thumbnail(seed: number): void {
  if (!thumbnail_context || !thumbnail_choice) return;
  paint_thumbnail(thumbnail_context, thumbnail_choice.world_id, thumbnail_choice.settings, seed);
  thumbnail_seeds.set(thumbnail_seed_key(thumbnail_choice.world_id, thumbnail_choice.style_id), seed);
}

function add_thumbnail_button(label: string, on_click: () => void): void {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", on_click);
  thumbnail_buttons.append(button);
}

for (const thumbnail_world of gallery_worlds) {
  for (const style of thumbnail_world.styles) {
    add_thumbnail_button(`${thumbnail_world.hint_icon} ${style.display_name}`, () => {
      thumbnail_choice = {
        world_id: thumbnail_world.world_id,
        style_id: style.style_id,
        settings: load_stored_settings(
          settings_storage_key(thumbnail_world.world_id, style.style_id),
          style.settings,
        ),
      };
      repaint_thumbnail(Math.floor(Math.random() * 0xffffffff));
    });
  }
}
add_thumbnail_button("Reroll 🎲", () => repaint_thumbnail(Math.floor(Math.random() * 0xffffffff)));

// Exports one PNG per shipped style, each at the seed last shown in the preview above (or a freshly minted one for a style never opened this session) — so the download always matches what was last eyeballed here. Filenames match the shelf's lookup (`world_id_style_id`); moving them into the shipped assets directory is the only step left outside the browser.
async function download_all_shipped_thumbnails(): Promise<void> {
  const capture_canvas = document.createElement("canvas");
  capture_canvas.width = thumbnail_size;
  capture_canvas.height = thumbnail_size;
  const capture_context = capture_canvas.getContext("2d");
  if (!capture_context) return;

  for (const world of gallery_worlds) {
    for (const style of world.styles) {
      const key = thumbnail_seed_key(world.world_id, style.style_id);
      const seed = thumbnail_seeds.get(key) ?? Math.floor(Math.random() * 0xffffffff);
      thumbnail_seeds.set(key, seed);
      const settings = load_stored_settings(settings_storage_key(world.world_id, style.style_id), style.settings);
      paint_thumbnail(capture_context, world.world_id, settings, seed);
      const blob = await new Promise<Blob | null>((resolve) => capture_canvas.toBlob(resolve, "image/png"));
      if (!blob) continue;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${world.world_id}_${style.style_id}.png`;
      link.click();
      URL.revokeObjectURL(url);
    }
  }
}
add_thumbnail_button("Download all", () => void download_all_shipped_thumbnails());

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
    if (active_settings_key) {
      const settings_reader = last_active as { read_settings?: () => object } | null;
      const current_settings = settings_reader?.read_settings?.();
      if (current_settings) {
        store_settings(active_settings_key, current_settings);
      }
    }
    const step_reader = last_active as { read_step_milliseconds?: () => number } | null;
    const step_milliseconds = step_reader?.read_step_milliseconds?.();
    const step_readout = step_milliseconds === undefined ? "" : ` · step: ${step_milliseconds.toFixed(1)} ms`;
    const state_reader = last_active as { read_scene_state?: () => string } | null;
    const scene_state = state_reader?.read_scene_state?.();
    const state_readout = scene_state === undefined ? "" : ` · ${scene_state}`;
    fps_counter.textContent = `FPS: ${(fps_frames_since_sample / elapsed_seconds).toFixed(1)}${step_readout}${state_readout}`;
    fps_frames_since_sample = 0;
    fps_sample_start_time = now;
  }
  requestAnimationFrame(sample_fps);
}
requestAnimationFrame(sample_fps);
