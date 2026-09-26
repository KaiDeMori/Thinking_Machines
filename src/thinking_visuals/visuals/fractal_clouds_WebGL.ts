import fractal_clouds_WebGL_styles from "../../styles/fractal_clouds_WebGL.css?inline";
import custom_style_dialog_styles from "../../styles/custom_style_dialog.css?inline";
import type { Active_thinking_visual } from "../thinking_visual";
import { fractal_clouds_WebGL_panel_controls } from "../panels/fractal_clouds_WebGL_controls";
import { create_fps_counter, fps_counter_styles } from "../fps_counter";
import { create_performance_hint, performance_hint_styles } from "../performance_hint";
import { create_world_panels, world_panels_styles, type Panel_id } from "../panels/world_panels";
import { begin_edit, begin_save_new, type Style_context } from "../custom_style_controller";
import { create_capped_frame_loop, type Motion_timing } from "./capped_frame_loop";
import { create_meadow, default_meadow_settings, meadow_styles, type Meadow_settings } from "./meadow";
import {
  base_cloud_width,
  create_fractal_cloud_population_engine,
  type Fractal_cloud_population_adapter,
  type Sim_phase,
} from "./fractal_cloud_population_engine";
import {
  build_gl_cloud,
  create_fractal_cloud_gl_renderer,
  noise_texture_size,
  place_gl_cloud,
  type Gl_cloud,
  type Gl_context_state,
} from "./fractal_cloud_gl_renderer";
import { log_thinking_visual_notice } from "../../diagnostics/file_log";

// Technical notices in the world's own voice, like the performance hint — never Otis's. Shown in the scene when the renderer reports it cannot draw, so the sky and the meadow alone are never mistaken for the finished visual.
const context_notice_messages: Record<Exclude<Gl_context_state, "ready">, string> = {
  unavailable: "WebGL is not available in this browser, so the clouds cannot be drawn.",
  lost: "The browser withdrew WebGL from this visual, so the clouds cannot be drawn.",
};

/** The sky half of the world's settings. Authored from scratch, so every value the SVG world hardcoded (the noise bake, the blur) is a real, tunable field here too. */
export interface Fractal_WebGL_sky_settings {
  target_cloud_count: number;
  scale_min: number;
  scale_max: number;
  drift_pixels_per_second: number;
  layer_opacity: number;
  bob_min_pixels: number;
  bob_max_pixels: number;
  churn_pixels: number;
  noise_drift_pixels_per_second: number;
  displacement_scale: number;
  noise_octaves: number;
  base_frequency_x: number;
  base_frequency_y: number;
  noise_seed: number;
  blur_std_deviation: number;
}

export interface Fractal_clouds_WebGL_settings extends Fractal_WebGL_sky_settings, Meadow_settings {}

export interface Fractal_WebGL_style_preset {
  style_id: string;
  display_name: string;
  settings: Fractal_clouds_WebGL_settings;
}

export function shipped_fractal_WebGL_styles(): Fractal_WebGL_style_preset[] {
  return [{ style_id: "natural", display_name: "Natural (WebGL)", settings: default_fractal_clouds_WebGL_settings() }];
}

export function default_fractal_clouds_WebGL_settings(): Fractal_clouds_WebGL_settings {
  return {
    // A provisional starting point, not a tuned one: the noise-bake values follow the proving trial's operating point (the values that removed the stutter); everything else mirrors the SVG world's shipped defaults where the two share a field.
    target_cloud_count: 2,
    scale_min: 0.55,
    scale_max: 1.45,
    drift_pixels_per_second: 5,
    layer_opacity: 1,
    bob_min_pixels: 0,
    bob_max_pixels: 0,
    churn_pixels: 0,
    noise_drift_pixels_per_second: 15,
    displacement_scale: 200,
    noise_octaves: 9,
    base_frequency_x: 0.01,
    base_frequency_y: 0.014,
    noise_seed: 7,
    blur_std_deviation: 6,
    ...default_meadow_settings(),
    field_tuft_count: 140,
    field_blades_per_tuft_max: 6,
    field_footprint_max_fraction: 0.033,
  };
}

// Off-screen reach: how far the displacement shader's wisps spread past a cloud's geometric box, so it can be declared fully hidden before it spawns and fully hidden again before it despawns. Unlike the SVG world's fixed blur constant, the blur here is a live setting, so the reach tracks it.
function effect_reach_pixels(settings: Fractal_WebGL_sky_settings): number {
  return settings.displacement_scale / 2 + 3 * settings.blur_std_deviation;
}

interface Fractal_cloud_gl_simulation {
  begin_ramp_up(): void;
  begin_ramp_down(): void;
  set_settings(next: Fractal_WebGL_sky_settings): void;
  respawn_clouds(): void;
  reconcile_population(): void;
  reset(): void;
  step(delta_seconds: number): void;
  dispose(): void;
}

function create_fractal_cloud_gl_simulation(
  stage: HTMLElement,
  seed: number,
  initial_settings: Fractal_WebGL_sky_settings,
  on_phase_change: (phase: Sim_phase) => void,
  on_context_state_change: (state: Gl_context_state) => void,
): Fractal_cloud_gl_simulation {
  const canvas = document.createElement("canvas");
  canvas.className = "fractal-clouds__canvas";
  canvas.style.opacity = String(initial_settings.layer_opacity);
  stage.append(canvas);

  const renderer = create_fractal_cloud_gl_renderer(canvas, on_context_state_change);

  let settings = initial_settings;
  let view_width = 0;
  let view_height = 0;
  let device_pixel_ratio = window.devicePixelRatio || 1;
  // The wind's screen phase in device px, wrapped by the baked texture's own repeat period; the renderer samples the noise at pixel − phase. Kept here, not in the shared engine, mirroring the SVG world's own `noise_screen_x` — the two worlds' phase mechanisms differ in kind (a shader uniform versus a CSS-driving float) so neither belongs in the renderer-agnostic engine.
  let phase_pixels = 0;

  const adapter: Fractal_cloud_population_adapter<Gl_cloud, Fractal_WebGL_sky_settings> = {
    build: build_gl_cloud,
    place: place_gl_cloud,
    add() {
      // The renderer reads the population engine's live cloud list each frame (`read_clouds`), so there is no per-cloud GPU object to attach here.
    },
    remove() {
      // Nothing to release per cloud — the renderer owns no per-cloud GPU resources.
    },
    effect_reach_pixels,
  };

  const engine = create_fractal_cloud_population_engine(adapter, seed, initial_settings, on_phase_change);

  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      view_width = entry.contentRect.width;
      view_height = entry.contentRect.height;
    }
    device_pixel_ratio = window.devicePixelRatio || 1;
    renderer.resize(view_width, view_height, device_pixel_ratio);
    engine.resize(view_width, view_height);
  });
  observer.observe(stage);

  return {
    begin_ramp_up() {
      engine.begin_ramp_up();
    },
    begin_ramp_down() {
      engine.begin_ramp_down();
    },
    set_settings(next) {
      settings = next;
      engine.set_settings(next);
      canvas.style.opacity = String(next.layer_opacity);
    },
    respawn_clouds() {
      engine.respawn_clouds();
    },
    reconcile_population() {
      engine.reconcile_population();
    },
    reset() {
      phase_pixels = 0;
      engine.reset();
    },
    step(delta_seconds) {
      if (view_width <= 0 || view_height <= 0) {
        return;
      }
      phase_pixels += settings.noise_drift_pixels_per_second * device_pixel_ratio * delta_seconds;
      phase_pixels = ((phase_pixels % noise_texture_size) + noise_texture_size) % noise_texture_size;
      engine.step(delta_seconds);
      renderer.draw(engine.read_clouds(), phase_pixels, settings);
    },
    dispose() {
      observer.disconnect();
      renderer.dispose();
      engine.dispose();
      canvas.remove();
    },
  };
}

export interface Active_fractal_clouds_WebGL extends Active_thinking_visual {
  set_settings(next: Fractal_clouds_WebGL_settings): void;
  /** The settings the world currently runs with, panel edits included. */
  read_settings(): Fractal_clouds_WebGL_settings;
  set_motion_timing(next: Motion_timing): void;
  /** Compresses wall-clock time for the whole world (simulation and meadow alike) without touching the pace constants or their relationships. */
  set_time_scale(factor: number): void;
  /** Everything to the initial state: the population cleared, the simulation RNG recreated from the seed, growth from zero — a pure function of seed and settings. */
  reset_scene(): void;
  /** The scene's current state, in the code's own names, for the dev gallery's readout. */
  read_scene_state(): string;
  /** JS duration of the most recent simulation step, for the dev gallery's readout. */
  read_step_milliseconds(): number;
  /** Rebuilds the cloud population from the current settings without touching the loop. */
  respawn_clouds(): void;
  /** The tuning panels currently open, for hosts that keep the UI in place across a remount. */
  read_open_panels(): Panel_id[];
  open_panels(open: readonly Panel_id[]): void;
}

export function create_fractal_clouds_WebGL(
  settings: Fractal_clouds_WebGL_settings = default_fractal_clouds_WebGL_settings(),
  seed: number = Math.floor(Math.random() * 0xffffffff),
  style_context: Style_context = { origin: "shipped" },
): Active_fractal_clouds_WebGL {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--fractal-clouds-webgl";
  element.dataset.sceneSeed = String(seed);

  // The whole scene lives in a shadow root: document stylesheets cannot match inside it, so the world renders identically wherever it is mounted, styled by exactly the sheets it carries — its own plus those of the components it mounts.
  const shadow_root = element.attachShadow({ mode: "open" });
  for (const sheet_text of [fractal_clouds_WebGL_styles, meadow_styles, world_panels_styles, performance_hint_styles, fps_counter_styles, custom_style_dialog_styles]) {
    const sheet = document.createElement("style");
    sheet.textContent = sheet_text;
    shadow_root.append(sheet);
  }

  const stage = document.createElement("div");
  stage.className = "fractal-clouds__sky";
  shadow_root.append(stage);

  const meadow = create_meadow(settings, seed);
  shadow_root.append(meadow.element);

  const context_notice = document.createElement("p");
  context_notice.className = "fractal-clouds__context-notice";
  context_notice.hidden = true;
  shadow_root.append(context_notice);

  element.dataset.phase = "idle";
  let current_phase: Sim_phase = "idle";
  const simulation = create_fractal_cloud_gl_simulation(
    stage,
    seed,
    settings,
    (phase) => {
      current_phase = phase;
      element.dataset.phase = phase;
    },
    (state) => {
      element.dataset.contextState = state;
      if (state === "ready") {
        context_notice.hidden = true;
        return;
      }
      context_notice.textContent = context_notice_messages[state];
      context_notice.hidden = false;
      log_thinking_visual_notice({ world_id: "fractal_clouds_WebGL", detail: context_notice_messages[state] });
    },
  );

  let time_scale = 1;
  let author_mode_active = false;
  let clouds_animating = false;
  let stored_growth_elapsed_seconds = 0;
  // A hold is a zero step, not a stopped loop: the world stays rendered live, so held tuning and respawns show immediately, and nothing resets on resume. Author Mode holds the whole timeline; the meadow's growth is managed by entry, edits, and exit, and the clouds step only while the author lets them animate.
  const loop = create_capped_frame_loop((step_seconds) => {
    const scaled_step_seconds = step_seconds * time_scale;
    simulation.step(author_mode_active && !clouds_animating ? 0 : scaled_step_seconds);
    meadow.step(author_mode_active ? 0 : scaled_step_seconds);
  });

  const performance_hint = create_performance_hint({
    read_step_milliseconds: () => loop.last_step_milliseconds(),
  });
  shadow_root.append(performance_hint.element);

  const fps_counter = create_fps_counter();
  shadow_root.append(fps_counter.element);

  let current_settings = settings;
  let current_style_context: Style_context = style_context;
  const update_action_key = "update";
  const panels = create_world_panels(shadow_root, {
    world_id: "fractal_clouds_WebGL",
    controls: fractal_clouds_WebGL_panel_controls({ base_cloud_width }),
    initial_settings: settings,
    apply_settings(next) {
      const previous_cloud_count = current_settings.target_cloud_count;
      current_settings = next;
      simulation.set_settings(next);
      meadow.apply_settings(next);
      if (author_mode_active && next.target_cloud_count !== previous_cloud_count) {
        simulation.reconcile_population();
      }
    },
    on_author_mode_change(active) {
      author_mode_active = active;
      fps_counter.set_active(active);
      clouds_animating = false;
      if (active) {
        stored_growth_elapsed_seconds = meadow.read_growth_elapsed_seconds();
        meadow.complete_growth();
        if (current_phase !== "running") {
          simulation.respawn_clouds();
        }
      } else {
        meadow.restore_growth(stored_growth_elapsed_seconds);
      }
    },
    toggles: [
      {
        label: "Animate 🎬",
        hint: "Runs the cloud simulation while authoring; the meadow stays held.",
        panel: "clouds",
        on_change: (active) => {
          clouds_animating = active;
        },
      },
    ],
    actions: [
      {
        label: "New 🌟",
        hint: "Saves the current settings as a new style.",
        key: "new",
        on_activate: () => void handle_new_style(),
      },
      {
        label: "Update 💾",
        hint: "Saves your changes to this style.",
        key: update_action_key,
        hidden: current_style_context.origin !== "custom",
        on_activate: () => void handle_update_style(),
      },
      {
        label: "Respawn 🎲",
        hint: "Replaces the sky's clouds from the current settings.",
        panel: "clouds",
        on_activate: () => simulation.respawn_clouds(),
      },
    ],
  });

  async function handle_new_style(): Promise<void> {
    const outcome = await begin_save_new(shadow_root, "fractal_clouds_WebGL", current_settings);
    if (outcome.kind === "saved") {
      current_style_context = { origin: "custom", style_id: outcome.style_id };
      panels.set_action_hidden(update_action_key, false);
    }
  }

  async function handle_update_style(): Promise<void> {
    if (current_style_context.origin !== "custom") return;
    const outcome = await begin_edit(
      shadow_root,
      current_style_context.style_id,
      "fractal_clouds_WebGL",
      current_settings,
    );
    if (outcome.kind === "deleted") {
      current_style_context = { origin: "shipped" };
      panels.set_action_hidden(update_action_key, true);
    }
  }

  return {
    element,
    start() {
      simulation.begin_ramp_up();
      meadow.start();
    },
    finish() {
      simulation.begin_ramp_down();
    },
    set_settings(next) {
      current_settings = next;
      simulation.set_settings(next);
      meadow.apply_settings(next);
    },
    read_settings() {
      return current_settings;
    },
    set_motion_timing(next) {
      loop.set_motion_timing(next);
    },
    set_time_scale(factor) {
      time_scale = factor;
    },
    reset_scene() {
      simulation.reset();
      simulation.begin_ramp_up();
      meadow.start();
      stored_growth_elapsed_seconds = 0;
    },
    read_scene_state() {
      const growth = meadow.read_growth_complete() ? "grown" : "growing";
      const author = author_mode_active ? (clouds_animating ? " · author_mode · clouds_animating" : " · author_mode") : "";
      return `${current_phase} · ${growth}${author}`;
    },
    read_step_milliseconds() {
      return loop.last_step_milliseconds();
    },
    respawn_clouds() {
      simulation.respawn_clouds();
    },
    read_open_panels() {
      return panels.read_open_panels();
    },
    open_panels(open) {
      panels.open_panels(open);
    },
    dispose() {
      panels.dispose();
      performance_hint.dispose();
      fps_counter.dispose();
      loop.dispose();
      simulation.dispose();
      meadow.dispose();
      element.remove();
    },
  };
}
