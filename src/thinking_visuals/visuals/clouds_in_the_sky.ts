import clouds_in_the_sky_styles from "../../styles/clouds_in_the_sky.css?inline";
import custom_style_dialog_styles from "../../styles/custom_style_dialog.css?inline";
import type { Active_thinking_visual } from "../thinking_visual";
import { clouds_in_the_sky_panel_controls } from "../panels/clouds_in_the_sky_controls";
import { create_fps_counter, fps_counter_styles } from "../fps_counter";
import { create_performance_hint, performance_hint_styles } from "../performance_hint";
import { create_world_panels, world_panels_styles, type Panel_id } from "../panels/world_panels";
import { begin_edit, begin_save_new, type Style_context } from "../custom_style_controller";
import { create_capped_frame_loop, type Motion_timing } from "./capped_frame_loop";
import { create_meadow, flora_look_settings, meadow_styles, type Meadow_settings } from "./meadow";
import { create_rng, random_between, type Rng } from "./seeded_random";

export type Cloud_silhouette = "symmetric" | "varied";

export type Cloud_blend =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

/** The cloud half of the world's settings; `silhouette` picks the shape generator. */
export interface Cloud_settings {
  silhouette: Cloud_silhouette;
  turbulence: boolean;
  goo: boolean;
  blend: Cloud_blend;
  target_cloud_count: number;
  scale_min: number;
  scale_max: number;
  speed_scale: number;
  blur_pixels: number;
  layer_opacity: number;
  bob_min_pixels: number;
  bob_max_pixels: number;
  churn_pixels: number;
}

export interface Clouds_in_the_sky_settings extends Cloud_settings, Meadow_settings {}

export interface Cloud_mode_preset {
  style_id: string;
  display_name: string;
  settings: Clouds_in_the_sky_settings;
}

export function shipped_cloud_modes(): Cloud_mode_preset[] {
  const motion = {
    target_cloud_count: 9,
    scale_min: 0.55,
    scale_max: 1.45,
    speed_scale: 0.4,
    layer_opacity: 0.9,
    bob_min_pixels: 4,
    bob_max_pixels: 14,
    churn_pixels: 3,
  };
  // The shipped flora pairings, chosen by mood: playful sky over colorful flowers, the calm and the naturalistic modes over the natural meadow, and the silly mode over the psychedelic one.
  return [
    { style_id: "cartoon", display_name: "Cartoon", settings: { silhouette: "symmetric", turbulence: false, goo: false, blend: "normal", blur_pixels: 0, ...motion, churn_pixels: 2, ...flora_look_settings("meadow"), field_tuft_count: 180, flowers_count: 122 } },
    { style_id: "fluffy", display_name: "Fluffy", settings: { silhouette: "varied", turbulence: false, goo: false, blend: "normal", blur_pixels: 8, ...motion, ...flora_look_settings("natural") } },
    { style_id: "turbulent", display_name: "Turbulent", settings: { silhouette: "varied", turbulence: true, goo: false, blend: "normal", blur_pixels: 0, ...motion, ...flora_look_settings("natural") } },
    { style_id: "gooey", display_name: "Gooey", settings: { silhouette: "varied", turbulence: false, goo: true, blend: "normal", blur_pixels: 0, ...motion, target_cloud_count: 7, scale_min: 0.8, scale_max: 1.9, ...flora_look_settings("shycadelic") } },
  ];
}

export function default_clouds_in_the_sky_settings(): Clouds_in_the_sky_settings {
  return shipped_cloud_modes()[0].settings;
}

interface Puff_spec {
  left_percent: number;
  top_percent: number;
  width_percent: number;
  is_shade?: boolean;
}

const symmetric_puffs: Puff_spec[] = [
  { left_percent: 52, top_percent: 70, width_percent: 80, is_shade: true },
  { left_percent: 26, top_percent: 64, width_percent: 46 },
  { left_percent: 74, top_percent: 64, width_percent: 46 },
  { left_percent: 50, top_percent: 66, width_percent: 64 },
  { left_percent: 40, top_percent: 48, width_percent: 42 },
  { left_percent: 63, top_percent: 50, width_percent: 40 },
];

const filters_markup = `
<svg class="clouds-scene__filters" width="0" height="0" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="clouds-scene-turbulence" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="softened" />
      <feTurbulence type="fractalNoise" baseFrequency="0.01 0.014" numOctaves="4" seed="7" stitchTiles="noStitch" result="noise" />
      <feDisplacementMap in="softened" in2="noise" scale="42" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <filter id="clouds-scene-goo" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="blurred" />
      <feColorMatrix in="blurred" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -10" />
    </filter>
  </defs>
</svg>`;

const base_cloud_width = 210;
const base_cloud_height = 84;
const slowest_cloud_drift_pixels_per_second = 7;
const fastest_cloud_drift_pixels_per_second = 25;
const sky_top_fraction = 0.06;
const sky_bottom_fraction = 0.4;

// Off-screen reach: how far a cloud's paint spreads past its geometric box, so it can be declared fully hidden before it spawns and fully hidden again before it despawns. The turbulence and goo filters carry their own fixed stdDeviation/scale (set in filters_markup above, not exposed as settings), so their reach is constant; blur_pixels scales the reach directly since it drives a live CSS blur.
const gaussian_blur_reach_factor = 1.5;
const turbulence_filter_reach_pixels = 3 * 6 + 42 / 2;
const goo_filter_reach_pixels = 3 * 12;
// The only knob against clumping: how wide a band beyond the off-screen line new clouds are born across, so simultaneous spawns don't all land at the same point.
const birth_spread_pixels = 220;

function cloud_effect_reach_pixels(settings: Cloud_settings): number {
  const per_cloud_reach = settings.turbulence
    ? turbulence_filter_reach_pixels
    : settings.blur_pixels * gaussian_blur_reach_factor;
  const layer_reach = settings.goo ? goo_filter_reach_pixels : 0;
  return per_cloud_reach + layer_reach + settings.churn_pixels;
}

// Pace: the population ramps between an empty sky and a full one are global and fixed, deliberately not settings.
const start_ramp_seconds = 2;
const finish_ramp_seconds = 2;

type Spawn_placement = "edge" | "anywhere";

interface Cloud {
  element: HTMLDivElement;
  center_x: number;
  base_center_y: number;
  half_width: number;
  half_height: number;
  flip: 1 | -1;
  drift_speed: number;
  age_seconds: number;
  bob_amplitude: number;
  bob_angular_speed: number;
  bob_phase: number;
}

function generate_varied_puffs(rng: Rng): Puff_spec[] {
  const puffs: Puff_spec[] = [
    {
      left_percent: random_between(rng, 48, 56),
      top_percent: random_between(rng, 68, 73),
      width_percent: random_between(rng, 74, 86),
      is_shade: true,
    },
    {
      left_percent: random_between(rng, 46, 54),
      top_percent: random_between(rng, 63, 68),
      width_percent: random_between(rng, 58, 70),
    },
    {
      left_percent: random_between(rng, 20, 32),
      top_percent: random_between(rng, 62, 70),
      width_percent: random_between(rng, 40, 52),
    },
    {
      left_percent: random_between(rng, 68, 80),
      top_percent: random_between(rng, 62, 70),
      width_percent: random_between(rng, 40, 52),
    },
  ];

  const top_bump_count = 1 + Math.floor(rng() * 3);
  for (let index = 0; index < top_bump_count; index += 1) {
    puffs.push({
      left_percent: random_between(rng, 34, 66),
      top_percent: random_between(rng, 44, 56),
      width_percent: random_between(rng, 30, 46),
    });
  }

  return puffs;
}

// Waits for a real paint before revealing, so the compositor-layer first-frame flash never reaches the screen: the first callback fires before the next paint (the hidden state gets painted), the second fires after it (safe to reveal).
function reveal_after_first_paint(element: HTMLElement): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      element.style.opacity = "";
    });
  });
}

function build_cloud_element(scale: number, puffs: Puff_spec[], rng: Rng): HTMLDivElement {
  const cloud = document.createElement("div");
  cloud.className = "clouds-scene__cloud";
  cloud.style.setProperty("--cloud-scale", String(scale));
  // Hidden until its first paint completes: a freshly inserted, transformed, filtered element is promoted to its own compositor layer, and that layer's first composited frame can render black before the real content is rasterized. Not a fade — reveal_after_first_paint flips this back within one or two frames, well under perceptible.
  cloud.style.opacity = "0";

  for (const puff_spec of puffs) {
    const puff = document.createElement("div");
    puff.className = puff_spec.is_shade
      ? "clouds-scene__puff clouds-scene__puff--shade"
      : "clouds-scene__puff";
    puff.style.left = `${puff_spec.left_percent}%`;
    puff.style.top = `${puff_spec.top_percent}%`;
    puff.style.width = `${puff_spec.width_percent}%`;
    puff.style.setProperty("--puff-churn-duration", `${random_between(rng, 4, 9).toFixed(2)}s`);
    puff.style.setProperty("--puff-churn-delay", `-${random_between(rng, 0, 9).toFixed(2)}s`);
    cloud.append(puff);
  }

  return cloud;
}

function create_cloud(rng: Rng, view_width: number, view_height: number, settings: Cloud_settings): Cloud {
  const depth = rng();
  const scale = (settings.scale_min + depth * (settings.scale_max - settings.scale_min)) * random_between(rng, 0.9, 1.1);
  const drift_speed =
    (slowest_cloud_drift_pixels_per_second +
      depth * (fastest_cloud_drift_pixels_per_second - slowest_cloud_drift_pixels_per_second)) *
    random_between(rng, 0.85, 1.15);
  const vertical_fraction =
    sky_top_fraction + depth * (sky_bottom_fraction - sky_top_fraction) + random_between(rng, -0.03, 0.03);
  const half_width = (base_cloud_width * scale) / 2;
  const half_height = (base_cloud_height * scale) / 2;
  const flip: 1 | -1 = rng() < 0.5 ? -1 : 1;
  const shape_seed = Math.floor(rng() * 0xffffffff);
  const shape_rng = create_rng(shape_seed);
  const puffs = settings.silhouette === "varied" ? generate_varied_puffs(shape_rng) : symmetric_puffs;
  const element = build_cloud_element(scale, puffs, shape_rng);
  const reach = cloud_effect_reach_pixels(settings);

  return {
    element,
    center_x: view_width + half_width + random_between(rng, reach, reach + birth_spread_pixels),
    base_center_y: view_height * vertical_fraction,
    half_width,
    half_height,
    flip,
    drift_speed,
    age_seconds: 0,
    bob_amplitude: random_between(rng, settings.bob_min_pixels, settings.bob_max_pixels),
    bob_angular_speed: random_between(rng, 0.08, 0.22),
    bob_phase: rng() * Math.PI * 2,
  };
}

type Sim_phase = "idle" | "ramp_up" | "running" | "ramp_down" | "stopped";

interface Cloud_simulation {
  begin_ramp_up(): void;
  begin_ramp_down(): void;
  set_settings(next: Cloud_settings): void;
  respawn_clouds(): void;
  reconcile_population(): void;
  reset(): void;
  step(delta_seconds: number): void;
  dispose(): void;
}

function create_cloud_simulation(
  container: HTMLElement,
  seed: number,
  initial_settings: Cloud_settings,
  on_phase_change: (phase: Sim_phase) => void,
): Cloud_simulation {
  let rng = create_rng(seed);
  let settings = initial_settings;
  let clouds: Cloud[] = [];
  let view_width = 0;
  let view_height = 0;
  let phase: Sim_phase = "idle";
  let phase_elapsed = 0;
  let ramp_from_count = 0;
  let respawn_pending = false;
  let applied_blur = -1;
  let applied_churn = -1;
  let applied_opacity = -1;
  let applied_blend = "";
  let applied_turbulence: boolean | null = null;
  let applied_goo: boolean | null = null;

  function max_cloud_count(): number {
    return Math.max(0, Math.round(settings.target_cloud_count));
  }

  function ramp_progress(duration_seconds: number): number {
    return duration_seconds > 0 ? Math.min(phase_elapsed / duration_seconds, 1) : 1;
  }

  /** The cloud population the current phase is steering toward: full while running, zero while idle or stopped, and a linear interpolation between the count at the phase's start and its endpoint while a ramp is in progress. */
  function effective_target(): number {
    switch (phase) {
      case "ramp_up":
        return Math.round(ramp_from_count + (max_cloud_count() - ramp_from_count) * ramp_progress(start_ramp_seconds));
      case "running":
        return max_cloud_count();
      case "ramp_down":
        return Math.round(ramp_from_count * (1 - ramp_progress(finish_ramp_seconds)));
      case "idle":
      case "stopped":
        return 0;
    }
  }

  function set_phase(next: Sim_phase): void {
    if (phase === next) return;
    phase = next;
    phase_elapsed = 0;
    ramp_from_count = clouds.length;
    on_phase_change(phase);
  }

  function place_cloud(cloud: Cloud): void {
    const bob = cloud.bob_amplitude * Math.sin(cloud.age_seconds * cloud.bob_angular_speed + cloud.bob_phase);
    const left = cloud.center_x - cloud.half_width;
    const top = cloud.base_center_y + bob - cloud.half_height;
    cloud.element.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0) scaleX(${cloud.flip})`;
  }

  /** "edge" placement normally enters just beyond the right edge with a de-clumping spread; the one exception is a currently empty sky, where the arriving cloud skips that spread and enters right at the edge, so the sky doesn't sit empty any longer than it has to. */
  function spawn_cloud(placement: Spawn_placement): Cloud {
    const cloud = create_cloud(rng, view_width, view_height, settings);
    if (placement === "anywhere") {
      cloud.center_x = random_between(rng, cloud.half_width, view_width - cloud.half_width);
    } else if (clouds.length === 0) {
      cloud.center_x = view_width + cloud.half_width + cloud_effect_reach_pixels(settings);
    }
    place_cloud(cloud);
    container.append(cloud.element);
    reveal_after_first_paint(cloud.element);
    return cloud;
  }

  function apply_layer_styles(): void {
    if (settings.blur_pixels !== applied_blur) {
      container.style.setProperty("--cloud-blur", `${settings.blur_pixels}px`);
      applied_blur = settings.blur_pixels;
    }
    if (settings.churn_pixels !== applied_churn) {
      container.style.setProperty("--cloud-churn", `${settings.churn_pixels}px`);
      applied_churn = settings.churn_pixels;
    }
    if (settings.layer_opacity !== applied_opacity) {
      container.style.opacity = String(settings.layer_opacity);
      applied_opacity = settings.layer_opacity;
    }
    if (settings.blend !== applied_blend) {
      container.style.setProperty("--cloud-blend", settings.blend);
      applied_blend = settings.blend;
    }
    if (settings.turbulence !== applied_turbulence) {
      container.dataset.clouds = settings.turbulence ? "turbulence" : "puffs";
      applied_turbulence = settings.turbulence;
    }
    if (settings.goo !== applied_goo) {
      container.dataset.goo = settings.goo ? "on" : "off";
      applied_goo = settings.goo;
    }
  }

  function update(delta_seconds: number): void {
    apply_layer_styles();
    phase_elapsed += delta_seconds;

    const reach = cloud_effect_reach_pixels(settings);
    const survivors: Cloud[] = [];
    for (const cloud of clouds) {
      cloud.age_seconds += delta_seconds;
      cloud.center_x -= cloud.drift_speed * settings.speed_scale * delta_seconds;
      place_cloud(cloud);

      const outside_left = cloud.center_x < -cloud.half_width - reach;
      // Clouds only drift left and spawn no further out than the off-screen line, so a cloud fully beyond it on the right exists only after a viewport shrink.
      const outside_right = cloud.center_x - cloud.half_width > view_width + reach;
      if (outside_left || outside_right) {
        cloud.element.remove();
      } else {
        survivors.push(cloud);
      }
    }
    clouds = survivors;

    const target = effective_target();
    // Only the growth phases add clouds; ramp_down, idle, and stopped never spawn, so the sky drains by drift alone as it approaches the target.
    const may_spawn = phase === "ramp_up" || phase === "running";
    if (may_spawn) {
      while (clouds.length < target) {
        clouds.push(spawn_cloud("edge"));
      }
    }

    if (phase === "ramp_up" && phase_elapsed >= start_ramp_seconds) {
      set_phase("running");
    } else if (phase === "ramp_down" && clouds.length === 0) {
      set_phase("stopped");
    }
  }

  function respawn_now(): void {
    for (const cloud of clouds) {
      cloud.element.remove();
    }
    clouds = [];
    set_phase("running");
    apply_layer_styles();
    const target = max_cloud_count();
    while (clouds.length < target) {
      clouds.push(spawn_cloud("anywhere"));
    }
  }

  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      view_width = entry.contentRect.width;
      view_height = entry.contentRect.height;
    }
    if (respawn_pending && view_width > 0 && view_height > 0) {
      respawn_pending = false;
      respawn_now();
    }
  });
  observer.observe(container);

  return {
    begin_ramp_up() {
      set_phase("ramp_up");
    },
    begin_ramp_down() {
      set_phase("ramp_down");
    },
    set_settings(next) {
      settings = next;
      // The layer looks apply immediately, so a held scene shows them at once; motion fields take effect from the next step.
      apply_layer_styles();
    },
    /** Replaces the whole population with fresh clouds from the current settings, placed visibly across the sky, without touching the loop — held tuning gets instant feedback for the fields that otherwise only show on newly entering clouds. Before the first measurement (a respawn can precede the observer's first delivery) it runs as soon as real dimensions arrive. */
    respawn_clouds() {
      if (view_width <= 0 || view_height <= 0) {
        respawn_pending = true;
        return;
      }
      respawn_now();
    },
    /** Brings the population to the current target by delta: new clouds appear across the sky, excess clouds leave instantly, the rest stay untouched. */
    reconcile_population() {
      if (view_width <= 0 || view_height <= 0) {
        return;
      }
      set_phase("running");
      const target = max_cloud_count();
      while (clouds.length < target) {
        clouds.push(spawn_cloud("anywhere"));
      }
      while (clouds.length > target) {
        clouds.pop()!.element.remove();
      }
    },
    reset() {
      for (const cloud of clouds) {
        cloud.element.remove();
      }
      clouds = [];
      rng = create_rng(seed);
      respawn_pending = false;
      set_phase("idle");
    },
    step(delta_seconds) {
      if (view_width > 0 && view_height > 0) {
        update(delta_seconds);
      }
    },
    dispose() {
      observer.disconnect();
      for (const cloud of clouds) {
        cloud.element.remove();
      }
      clouds = [];
    },
  };
}

export interface Active_clouds_in_the_sky extends Active_thinking_visual {
  set_settings(next: Clouds_in_the_sky_settings): void;
  /** The settings the world currently runs with, panel edits included. */
  read_settings(): Clouds_in_the_sky_settings;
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

export function create_clouds_in_the_sky(
  settings: Clouds_in_the_sky_settings = default_clouds_in_the_sky_settings(),
  seed: number = Math.floor(Math.random() * 0xffffffff),
  style_context: Style_context = { origin: "shipped" },
): Active_clouds_in_the_sky {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--clouds-in-the-sky";
  element.dataset.sceneSeed = String(seed);

  // The whole scene lives in a shadow root: document stylesheets cannot match inside it, so the world renders identically wherever it is mounted, styled by exactly the sheets it carries — its own plus those of the components it mounts.
  const shadow_root = element.attachShadow({ mode: "open" });
  for (const sheet_text of [clouds_in_the_sky_styles, meadow_styles, world_panels_styles, performance_hint_styles, fps_counter_styles, custom_style_dialog_styles]) {
    const sheet = document.createElement("style");
    sheet.textContent = sheet_text;
    shadow_root.append(sheet);
  }

  const sky_clouds = document.createElement("div");
  sky_clouds.className = "clouds-scene__sky-clouds";
  sky_clouds.style.opacity = String(settings.layer_opacity);
  sky_clouds.style.setProperty("--cloud-blur", `${settings.blur_pixels}px`);
  sky_clouds.style.setProperty("--cloud-churn", `${settings.churn_pixels}px`);
  sky_clouds.style.setProperty("--cloud-blend", settings.blend);
  sky_clouds.dataset.clouds = settings.turbulence ? "turbulence" : "puffs";
  sky_clouds.dataset.goo = settings.goo ? "on" : "off";
  shadow_root.append(sky_clouds);

  const meadow = create_meadow(settings, seed);
  shadow_root.append(meadow.element);

  const filters_wrapper = document.createElement("div");
  filters_wrapper.innerHTML = filters_markup;
  const filters = filters_wrapper.firstElementChild;
  if (filters) {
    shadow_root.append(filters);
  }

  element.dataset.phase = "idle";
  let current_phase: Sim_phase = "idle";
  const simulation = create_cloud_simulation(sky_clouds, seed, settings, (phase) => {
    current_phase = phase;
    element.dataset.phase = phase;
  });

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
    world_id: "clouds_in_the_sky",
    controls: clouds_in_the_sky_panel_controls({ base_cloud_width, fastest_cloud_drift_pixels_per_second }),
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
    const outcome = await begin_save_new(shadow_root, "clouds_in_the_sky", current_settings);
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
      "clouds_in_the_sky",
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
