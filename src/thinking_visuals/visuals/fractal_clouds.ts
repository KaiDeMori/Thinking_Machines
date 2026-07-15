import fractal_clouds_styles from "../../styles/fractal_clouds.css?inline";
import custom_style_dialog_styles from "../../styles/custom_style_dialog.css?inline";
import type { Active_thinking_visual } from "../thinking_visual";
import { fractal_clouds_panel_controls } from "../panels/fractal_clouds_controls";
import { create_fps_counter, fps_counter_styles } from "../fps_counter";
import { create_performance_hint, performance_hint_styles } from "../performance_hint";
import { create_world_panels, world_panels_styles, type Panel_id } from "../panels/world_panels";
import { begin_edit, begin_save_new, type Style_context } from "../custom_style_controller";
import { create_capped_frame_loop, type Motion_timing } from "./capped_frame_loop";
import { create_meadow, default_meadow_settings, meadow_styles, type Meadow_settings } from "./meadow";
import {
  base_cloud_width,
  create_fractal_cloud_population_engine,
  generate_varied_puffs,
  type Cloud_core,
  type Fractal_cloud_population_adapter,
  type Sim_phase,
} from "./fractal_cloud_population_engine";
import { random_between } from "./seeded_random";

/** The sky half of the world's settings. Every cloud is displaced by the one whole-sky noise
 *  field; the silhouette is always the varied generator. */
export interface Fractal_sky_settings {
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
}

export interface Fractal_clouds_settings extends Fractal_sky_settings, Meadow_settings {}

export interface Fractal_style_preset {
  id: string;
  label: string;
  settings: Fractal_clouds_settings;
}

export function shipped_fractal_styles(): Fractal_style_preset[] {
  return [{ id: "natural", label: "Natural", settings: default_fractal_clouds_settings() }];
}

export function default_fractal_clouds_settings(): Fractal_clouds_settings {
  return {
    // The look and motion values follow the lab's operating point exactly: no bob, no churn,
    // no fades, opaque layer, flat drift. The one whole-sky filter pass is the entire frame
    // budget, and every extra animated input inside it costs real frame rate.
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
    noise_octaves: 6,
    ...default_meadow_settings(),
    field_tuft_count: 140,
    field_blades_per_tuft_max: 6,
    field_footprint_max_fraction: 0.033,
  };
}

// The sky renders on the lab's SVG stage: native SVG content under a native SVG filter. The
// lab's HTML stage existed only for visual comparison; a viewport-sized CSS reference filter is
// far slower than this path. The filter ships with a zero-sized region, which disables
// rendering entirely until the first simulation step writes the real window — otherwise the
// placeholder region can paint a small box of raw dark noise at the origin.
const stage_svg_markup = `
<svg class="fractal-clouds__sky-svg" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="fractal-clouds-turbulence" filterUnits="userSpaceOnUse" x="0" y="0" width="0" height="0" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="softened" />
      <feTurbulence type="fractalNoise" baseFrequency="0.01 0.014" numOctaves="4" seed="7" stitchTiles="noStitch" result="noise" />
      <feDisplacementMap in="softened" in2="noise" scale="150" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs>
  <g class="fractal-clouds__noise-frame" filter="url(#fractal-clouds-turbulence)"></g>
</svg>`;

const SVG_NS = "http://www.w3.org/2000/svg";

// Diagnostic switch: rules the meadow in or out of the frame budget when bisecting rendering
// cost.
const fractal_meadow_enabled = true;

// Off-screen reach: how far the displacement filter's wisps spread past a cloud's geometric
// box, so it can be declared fully hidden before it spawns and fully hidden again before it
// despawns. The filter's own blur stdDeviation is fixed by its SVG markup (not a setting);
// only the displacement scale is user-tunable.
const fixed_blur_reach_pixels = 3 * 6;

// The spec's Perlin lattice repeats every 256 cells, so the noise field is exactly periodic
// every 256 / baseFrequency_x horizontal pixels. Wrapping the frame's accumulated translate by
// whole periods keeps every coordinate bounded on endless runs, and each wrap teleports the
// field by exactly one lattice period — invisible because the field is exactly periodic.
const noise_base_frequency_x = 0.01;
const noise_period_pixels = 256 / noise_base_frequency_x;

// Margin around the visible sky band for the filter region: it must exceed the blur reach plus
// half the largest displacement scale, so the region's hard clip stays off-screen.
const region_margin_pixels = 160;
// The sky stage is clipped to its upper two-thirds; the hills cover the band below, so the
// filter region never has to compute the bottom third.
const sky_band_visible_fraction = 2 / 3;

interface Cloud extends Cloud_core {
  element: SVGGElement;
}

interface Fractal_cloud_simulation {
  begin_ramp_up(): void;
  begin_ramp_down(): void;
  set_settings(next: Fractal_sky_settings): void;
  respawn_clouds(): void;
  reconcile_population(): void;
  reset(): void;
  step(delta_seconds: number): void;
  dispose(): void;
}

function create_fractal_cloud_simulation(
  stage: HTMLElement,
  noise_frame: SVGGElement,
  filter_element: SVGFilterElement,
  seed: number,
  initial_settings: Fractal_sky_settings,
  on_phase_change: (phase: Sim_phase) => void,
): Fractal_cloud_simulation {
  const displacement_node = filter_element.querySelector("feDisplacementMap")!;
  const turbulence_node = filter_element.querySelector("feTurbulence")!;

  let settings = initial_settings;
  let view_width = 0;
  let view_height = 0;
  // The wind's screen phase: the one noise frame translates by this, and every cloud sits
  // inside the frame at its screen position minus this value, so cloud placement and noise
  // motion stay independent while sharing a single filter pass.
  let noise_screen_x = 0;
  let applied_churn = -1;
  let applied_opacity = -1;
  let applied_displacement = -1;
  let applied_octaves = -1;

  function apply_layer_styles(): void {
    if (settings.churn_pixels !== applied_churn) {
      stage.style.setProperty("--cloud-churn", `${settings.churn_pixels}px`);
      stage.dataset.churn = settings.churn_pixels > 0 ? "on" : "off";
      applied_churn = settings.churn_pixels;
    }
    if (settings.layer_opacity !== applied_opacity) {
      stage.style.opacity = String(settings.layer_opacity);
      applied_opacity = settings.layer_opacity;
    }
    if (settings.displacement_scale !== applied_displacement) {
      displacement_node.setAttribute("scale", String(settings.displacement_scale));
      applied_displacement = settings.displacement_scale;
    }
    if (settings.noise_octaves !== applied_octaves) {
      turbulence_node.setAttribute("numOctaves", String(settings.noise_octaves));
      applied_octaves = settings.noise_octaves;
    }
  }

  /** Moves the noise frame to the wind's current phase and re-windows the filter region so it
   *  follows the viewport in the frame's sliding local space. The region is the filter's data
   *  window, kept deliberately generous so no primitive ever samples off the region edge and
   *  the eroded band lands below the stage's clip. */
  function place_noise_frame(): void {
    noise_frame.setAttribute("transform", `translate(${noise_screen_x.toFixed(2)}, 0)`);
    const band_height = view_height * sky_band_visible_fraction + 2 * region_margin_pixels;
    filter_element.setAttribute("x", (-noise_screen_x - region_margin_pixels).toFixed(2));
    filter_element.setAttribute("y", String(-region_margin_pixels));
    filter_element.setAttribute("width", (view_width + 2 * region_margin_pixels).toFixed(2));
    filter_element.setAttribute("height", band_height.toFixed(2));
  }

  const adapter: Fractal_cloud_population_adapter<Cloud, Fractal_sky_settings> = {
    build(core, shape_rng) {
      const element = document.createElementNS(SVG_NS, "g");
      const width = core.half_width * 2;
      const height = core.half_height * 2;
      const puffs = generate_varied_puffs(shape_rng);
      for (const puff_spec of puffs) {
        const circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("cx", ((puff_spec.left_percent / 100) * width).toFixed(1));
        circle.setAttribute("cy", ((puff_spec.top_percent / 100) * height).toFixed(1));
        circle.setAttribute("r", ((puff_spec.width_percent / 200) * width).toFixed(1));
        if (puff_spec.is_shade) {
          circle.setAttribute("fill", "#bed0e2");
          circle.setAttribute("fill-opacity", "0.5");
        } else {
          circle.setAttribute("fill", "#ffffff");
        }
        circle.classList.add("fractal-clouds__puff");
        circle.style.animationDuration = `${random_between(shape_rng, 4, 9).toFixed(2)}s`;
        circle.style.animationDelay = `-${random_between(shape_rng, 0, 9).toFixed(2)}s`;
        element.append(circle);
      }
      return { ...core, element };
    },
    place(cloud) {
      const bob = cloud.bob_amplitude * Math.sin(cloud.age_seconds * cloud.bob_angular_speed + cloud.bob_phase);
      // The sandwich subtraction: screen position minus the noise frame's translate, so the
      // frame's wind motion never moves the cloud on screen.
      const left = cloud.center_x - cloud.half_width - noise_screen_x;
      const top = cloud.base_center_y + bob - cloud.half_height;
      cloud.element.setAttribute("transform", `translate(${left.toFixed(1)}, ${top.toFixed(1)})`);
    },
    add(cloud) {
      noise_frame.append(cloud.element);
    },
    remove(cloud) {
      cloud.element.remove();
    },
    effect_reach_pixels(effect_settings) {
      return effect_settings.displacement_scale / 2 + fixed_blur_reach_pixels;
    },
  };

  const engine = create_fractal_cloud_population_engine(adapter, seed, initial_settings, on_phase_change);

  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      view_width = entry.contentRect.width;
      view_height = entry.contentRect.height;
    }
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
      // The layer looks apply immediately, so a held scene shows them at once; motion fields
      // take effect from the next step.
      apply_layer_styles();
    },
    respawn_clouds() {
      engine.respawn_clouds();
    },
    reconcile_population() {
      engine.reconcile_population();
    },
    reset() {
      noise_screen_x = 0;
      engine.reset();
    },
    step(delta_seconds) {
      if (view_width <= 0 || view_height <= 0) {
        return;
      }
      apply_layer_styles();
      noise_screen_x += settings.noise_drift_pixels_per_second * delta_seconds;
      while (noise_screen_x <= -noise_period_pixels / 2) {
        noise_screen_x += noise_period_pixels;
      }
      while (noise_screen_x > noise_period_pixels / 2) {
        noise_screen_x -= noise_period_pixels;
      }
      engine.step(delta_seconds);
      place_noise_frame();
    },
    dispose() {
      observer.disconnect();
      engine.dispose();
    },
  };
}

export interface Active_fractal_clouds extends Active_thinking_visual {
  set_settings(next: Fractal_clouds_settings): void;
  /** The settings the world currently runs with, panel edits included. */
  read_settings(): Fractal_clouds_settings;
  set_motion_timing(next: Motion_timing): void;
  /** Compresses wall-clock time for the whole world (simulation and meadow alike) without
   *  touching the pace constants or their relationships. */
  set_time_scale(factor: number): void;
  /** Everything to the initial state: the population cleared, the simulation RNG recreated
   *  from the seed, growth from zero — a pure function of seed and settings. */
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

export function create_fractal_clouds(
  settings: Fractal_clouds_settings = default_fractal_clouds_settings(),
  seed: number = Math.floor(Math.random() * 0xffffffff),
  style_context: Style_context = { origin: "shipped" },
): Active_fractal_clouds {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--fractal-clouds";
  element.dataset.sceneSeed = String(seed);

  // The whole scene lives in a shadow root: document stylesheets cannot match inside it, so the
  // world renders identically wherever it is mounted, styled by exactly the sheets it carries —
  // its own plus those of the components it mounts.
  const shadow_root = element.attachShadow({ mode: "open" });
  for (const sheet_text of [fractal_clouds_styles, meadow_styles, world_panels_styles, performance_hint_styles, fps_counter_styles, custom_style_dialog_styles]) {
    const sheet = document.createElement("style");
    sheet.textContent = sheet_text;
    shadow_root.append(sheet);
  }

  const stage = document.createElement("div");
  stage.className = "fractal-clouds__sky";
  stage.style.opacity = String(settings.layer_opacity);
  stage.style.setProperty("--cloud-churn", `${settings.churn_pixels}px`);
  stage.dataset.churn = settings.churn_pixels > 0 ? "on" : "off";
  shadow_root.append(stage);

  const svg_wrapper = document.createElement("div");
  svg_wrapper.innerHTML = stage_svg_markup;
  const sky_svg = svg_wrapper.firstElementChild as SVGSVGElement;
  stage.append(sky_svg);
  const noise_frame = sky_svg.querySelector<SVGGElement>(".fractal-clouds__noise-frame")!;
  const filter_element = sky_svg.querySelector<SVGFilterElement>("#fractal-clouds-turbulence")!;

  const meadow = fractal_meadow_enabled ? create_meadow(settings, seed) : null;
  if (meadow) {
    shadow_root.append(meadow.element);
  }

  element.dataset.phase = "idle";
  let current_phase: Sim_phase = "idle";
  const simulation = create_fractal_cloud_simulation(stage, noise_frame, filter_element, seed, settings, (phase) => {
    current_phase = phase;
    element.dataset.phase = phase;
  });

  let time_scale = 1;
  let author_mode_active = false;
  let clouds_animating = false;
  let stored_growth_elapsed_seconds = 0;
  // A hold is a zero step, not a stopped loop: the world stays rendered live, so held tuning
  // and respawns show immediately, and nothing resets on resume. Author Mode holds the whole
  // timeline; the meadow's growth is managed by entry, edits, and exit, and the clouds step
  // only while the author lets them animate.
  const loop = create_capped_frame_loop((step_seconds) => {
    const scaled_step_seconds = step_seconds * time_scale;
    simulation.step(author_mode_active && !clouds_animating ? 0 : scaled_step_seconds);
    meadow?.step(author_mode_active ? 0 : scaled_step_seconds);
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
    world_id: "fractal_clouds",
    controls: fractal_clouds_panel_controls({ base_cloud_width }),
    initial_settings: settings,
    apply_settings(next) {
      const previous_cloud_count = current_settings.target_cloud_count;
      current_settings = next;
      simulation.set_settings(next);
      meadow?.apply_settings(next);
      if (author_mode_active && next.target_cloud_count !== previous_cloud_count) {
        simulation.reconcile_population();
      }
    },
    on_author_mode_change(active) {
      author_mode_active = active;
      fps_counter.set_active(active);
      clouds_animating = false;
      if (active) {
        stored_growth_elapsed_seconds = meadow?.read_growth_elapsed_seconds() ?? 0;
        meadow?.complete_growth();
        if (current_phase !== "running") {
          simulation.respawn_clouds();
        }
      } else {
        meadow?.restore_growth(stored_growth_elapsed_seconds);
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
        hidden: current_style_context.origin !== "user",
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
    const outcome = await begin_save_new(shadow_root, "fractal_clouds", current_settings);
    if (outcome.kind === "saved") {
      current_style_context = { origin: "user", style_id: outcome.style_id };
      panels.set_action_hidden(update_action_key, false);
    }
  }

  async function handle_update_style(): Promise<void> {
    if (current_style_context.origin !== "user") return;
    const outcome = await begin_edit(
      shadow_root,
      current_style_context.style_id,
      "fractal_clouds",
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
      meadow?.start();
    },
    finish() {
      simulation.begin_ramp_down();
    },
    set_settings(next) {
      current_settings = next;
      simulation.set_settings(next);
      meadow?.apply_settings(next);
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
      meadow?.start();
      stored_growth_elapsed_seconds = 0;
    },
    read_scene_state() {
      const growth = (meadow?.read_growth_complete() ?? true) ? "grown" : "growing";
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
      meadow?.dispose();
      element.remove();
    },
  };
}
