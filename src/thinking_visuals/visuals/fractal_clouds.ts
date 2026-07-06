import "../../styles/fractal_clouds.css";
import type { Active_thinking_visual } from "../thinking_visual";
import { fractal_clouds_panel_controls } from "../panels/fractal_clouds_controls";
import { create_world_panels } from "../panels/world_panels";
import { create_capped_frame_loop, type Motion_timing } from "./capped_frame_loop";
import { create_meadow, default_meadow_settings, type Meadow_settings } from "./meadow";
import { create_rng, random_between, type Rng } from "./seeded_random";

/** The sky half of the world's settings. Every cloud is displaced by the one whole-sky noise
 *  field; the silhouette is always the varied generator. */
export interface Fractal_sky_settings {
  target_cloud_count: number;
  scale_min: number;
  scale_max: number;
  birth_scale_percent: number;
  speed_scale: number;
  layer_opacity: number;
  bob_min_pixels: number;
  bob_max_pixels: number;
  churn_pixels: number;
  fade_in_seconds: number;
  fade_out_seconds: number;
  lifespan_min_seconds: number;
  lifespan_max_seconds: number;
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
    // The look values follow the lab's operating point exactly: no bob, no churn, no size
    // envelope, opaque layer. The one whole-sky filter pass is the entire frame budget, and
    // every extra animated input inside it costs real frame rate.
    target_cloud_count: 6,
    scale_min: 0.55,
    scale_max: 1.45,
    birth_scale_percent: 100,
    speed_scale: 0.4,
    layer_opacity: 1,
    bob_min_pixels: 0,
    bob_max_pixels: 0,
    churn_pixels: 0,
    fade_in_seconds: 6,
    fade_out_seconds: 6,
    lifespan_min_seconds: 30,
    lifespan_max_seconds: 120,
    noise_drift_pixels_per_second: 4,
    displacement_scale: 150,
    noise_octaves: 4,
    ...default_meadow_settings(),
  };
}

interface Puff_spec {
  left_percent: number;
  top_percent: number;
  width_percent: number;
  is_shade?: boolean;
}

const filters_markup = `
<svg class="fractal-clouds__filters" width="0" height="0" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="fractal-clouds-turbulence" filterUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="softened" />
      <feTurbulence type="fractalNoise" baseFrequency="0.01 0.014" numOctaves="4" seed="7" stitchTiles="noStitch" result="noise" />
      <feDisplacementMap in="softened" in2="noise" scale="150" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs>
</svg>`;

const base_cloud_width = 320;
const base_cloud_height = 130;
const slowest_cloud_drift_pixels_per_second = 7;
const fastest_cloud_drift_pixels_per_second = 25;
const sky_top_fraction = 0.06;
const sky_bottom_fraction = 0.4;
// Clouds enter close to the right edge (the fades cover their arrival) but must be fully clear
// of the left edge plus the displacement's wisp reach before they are removed.
const enter_grace_pixels = 40;
const exit_grace_pixels = 500;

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

// Pace: the population ramps between an empty sky and a full one are global and fixed,
// deliberately not settings.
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
  lifespan_seconds: number;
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

function build_cloud_element(scale: number, puffs: Puff_spec[], rng: Rng): HTMLDivElement {
  const cloud = document.createElement("div");
  cloud.className = "fractal-clouds__cloud";
  cloud.style.setProperty("--cloud-scale", String(scale));
  cloud.style.opacity = "0";

  for (const puff_spec of puffs) {
    const puff = document.createElement("div");
    puff.className = puff_spec.is_shade
      ? "fractal-clouds__puff fractal-clouds__puff--shade"
      : "fractal-clouds__puff";
    puff.style.left = `${puff_spec.left_percent}%`;
    puff.style.top = `${puff_spec.top_percent}%`;
    puff.style.width = `${puff_spec.width_percent}%`;
    puff.style.setProperty("--puff-churn-duration", `${random_between(rng, 4, 9).toFixed(2)}s`);
    puff.style.setProperty("--puff-churn-delay", `-${random_between(rng, 0, 9).toFixed(2)}s`);
    cloud.append(puff);
  }

  return cloud;
}

function create_cloud(rng: Rng, view_width: number, view_height: number, settings: Fractal_sky_settings): Cloud {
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
  const puffs = generate_varied_puffs(shape_rng);
  const element = build_cloud_element(scale, puffs, shape_rng);

  return {
    element,
    center_x: view_width + half_width + enter_grace_pixels,
    base_center_y: view_height * vertical_fraction,
    half_width,
    half_height,
    flip,
    drift_speed,
    age_seconds: 0,
    lifespan_seconds: random_between(rng, settings.lifespan_min_seconds, settings.lifespan_max_seconds),
    bob_amplitude: random_between(rng, settings.bob_min_pixels, settings.bob_max_pixels),
    bob_angular_speed: random_between(rng, 0.08, 0.22),
    bob_phase: rng() * Math.PI * 2,
  };
}

function cloud_fade_alpha(cloud: Cloud, settings: Fractal_sky_settings): number {
  const fade_in = Math.min(cloud.age_seconds / settings.fade_in_seconds, 1);
  const remaining = cloud.lifespan_seconds - cloud.age_seconds;
  const fade_out = Math.min(remaining / settings.fade_out_seconds, 1);
  return Math.max(0, Math.min(fade_in, fade_out));
}

type Sim_phase = "idle" | "ramp_up" | "running" | "ramp_down" | "stopped";

interface Fractal_cloud_simulation {
  begin_ramp_up(): void;
  begin_ramp_down(): void;
  set_settings(next: Fractal_sky_settings): void;
  step(delta_seconds: number): void;
  dispose(): void;
}

function create_fractal_cloud_simulation(
  stage: HTMLElement,
  noise_frame: HTMLElement,
  filter_element: SVGFilterElement,
  seed: number,
  initial_settings: Fractal_sky_settings,
  on_phase_change: (phase: Sim_phase) => void,
): Fractal_cloud_simulation {
  const displacement_node = filter_element.querySelector("feDisplacementMap")!;
  const turbulence_node = filter_element.querySelector("feTurbulence")!;

  const rng = create_rng(seed);
  let settings = initial_settings;
  let clouds: Cloud[] = [];
  let view_width = 0;
  let view_height = 0;
  // The wind's screen phase: the one noise frame translates by this, and every cloud sits
  // inside the frame at its screen position minus this value, so cloud placement and noise
  // motion stay independent while sharing a single filter pass.
  let noise_screen_x = 0;
  let phase: Sim_phase = "idle";
  let phase_elapsed = 0;
  let ramp_from_count = 0;
  let applied_churn = -1;
  let applied_opacity = -1;
  let applied_displacement = -1;
  let applied_octaves = -1;

  function max_cloud_count(): number {
    return Math.max(0, Math.round(settings.target_cloud_count));
  }

  function ramp_progress(duration_seconds: number): number {
    return duration_seconds > 0 ? Math.min(phase_elapsed / duration_seconds, 1) : 1;
  }

  /** The cloud population the current phase is steering toward: full while running, zero
   *  while idle or stopped, and a linear interpolation between the count at the phase's start
   *  and its endpoint while a ramp is in progress. */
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
    const life_fraction = cloud.lifespan_seconds > 0 ? cloud.age_seconds / cloud.lifespan_seconds : 0;
    const swell = Math.sin(Math.PI * Math.min(Math.max(life_fraction, 0), 1));
    const birth_scale = settings.birth_scale_percent / 100;
    const size_factor = birth_scale + (1 - birth_scale) * swell;
    // The sandwich subtraction: screen position minus the noise frame's translate, so the
    // frame's wind motion never moves the cloud on screen.
    const left = cloud.center_x - cloud.half_width - noise_screen_x;
    const top = cloud.base_center_y + bob - cloud.half_height;
    cloud.element.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0) scale(${size_factor.toFixed(3)}) scaleX(${cloud.flip})`;
    cloud.element.style.opacity = cloud_fade_alpha(cloud, settings).toFixed(3);
  }

  function spawn_cloud(placement: Spawn_placement): Cloud {
    const cloud = create_cloud(rng, view_width, view_height, settings);
    if (placement === "anywhere") {
      cloud.center_x = random_between(rng, cloud.half_width, view_width - cloud.half_width);
    }
    place_cloud(cloud);
    noise_frame.append(cloud.element);
    return cloud;
  }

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
    noise_frame.style.transform = `translate3d(${noise_screen_x.toFixed(2)}px, 0, 0)`;
    const band_height = view_height * sky_band_visible_fraction + 2 * region_margin_pixels;
    filter_element.setAttribute("x", (-noise_screen_x - region_margin_pixels).toFixed(2));
    filter_element.setAttribute("y", String(-region_margin_pixels));
    filter_element.setAttribute("width", (view_width + 2 * region_margin_pixels).toFixed(2));
    filter_element.setAttribute("height", band_height.toFixed(2));
  }

  function update(delta_seconds: number): void {
    apply_layer_styles();
    phase_elapsed += delta_seconds;

    noise_screen_x += settings.noise_drift_pixels_per_second * delta_seconds;
    while (noise_screen_x <= -noise_period_pixels / 2) {
      noise_screen_x += noise_period_pixels;
    }
    while (noise_screen_x > noise_period_pixels / 2) {
      noise_screen_x -= noise_period_pixels;
    }

    const survivors: Cloud[] = [];
    for (const cloud of clouds) {
      cloud.age_seconds += delta_seconds;
      cloud.center_x -= cloud.drift_speed * settings.speed_scale * delta_seconds;
      place_cloud(cloud);

      const drifted_off = cloud.center_x < -cloud.half_width - exit_grace_pixels;
      const expired = cloud.age_seconds >= cloud.lifespan_seconds;
      if (drifted_off || expired) {
        cloud.element.remove();
      } else {
        survivors.push(cloud);
      }
    }
    clouds = survivors;

    const target = effective_target();
    // Only the growth phases add clouds; ramp_down, idle, and stopped never spawn, so a cloud
    // that expires mid-clearing is not immediately replaced.
    const may_spawn = phase === "ramp_up" || phase === "running";
    if (may_spawn) {
      while (clouds.length < target) {
        clouds.push(spawn_cloud(rng() < 0.5 ? "anywhere" : "edge"));
      }
    }
    for (let index = 0; index < clouds.length - target; index += 1) {
      const cloud = clouds[clouds.length - 1 - index];
      const forced_end = cloud.age_seconds + settings.fade_out_seconds;
      if (cloud.lifespan_seconds > forced_end) {
        cloud.lifespan_seconds = forced_end;
      }
    }

    place_noise_frame();

    if (phase === "ramp_up" && phase_elapsed >= start_ramp_seconds) {
      set_phase("running");
    } else if (phase === "ramp_down" && clouds.length === 0) {
      set_phase("stopped");
    }
  }

  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      view_width = entry.contentRect.width;
      view_height = entry.contentRect.height;
    }
  });
  observer.observe(stage);

  return {
    begin_ramp_up() {
      set_phase("ramp_up");
    },
    begin_ramp_down() {
      set_phase("ramp_down");
    },
    set_settings(next) {
      settings = next;
      // The layer looks apply immediately, so tuning shows them while the loop is paused;
      // motion fields take effect from the next step.
      apply_layer_styles();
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

export interface Active_fractal_clouds extends Active_thinking_visual {
  set_settings(next: Fractal_clouds_settings): void;
  set_motion_timing(next: Motion_timing): void;
  /** Compresses wall-clock time for the whole world (simulation and meadow alike) without
   *  touching the pace constants or their relationships. */
  set_time_scale(factor: number): void;
  set_running(running: boolean): void;
}

export function create_fractal_clouds(
  settings: Fractal_clouds_settings = default_fractal_clouds_settings(),
  seed: number = Math.floor(Math.random() * 0xffffffff),
): Active_fractal_clouds {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--fractal-clouds";
  element.dataset.sceneSeed = String(seed);

  const stage = document.createElement("div");
  stage.className = "fractal-clouds__sky";
  stage.style.opacity = String(settings.layer_opacity);
  stage.style.setProperty("--cloud-churn", `${settings.churn_pixels}px`);
  stage.dataset.churn = settings.churn_pixels > 0 ? "on" : "off";
  element.append(stage);

  const noise_frame = document.createElement("div");
  noise_frame.className = "fractal-clouds__noise-frame";
  stage.append(noise_frame);

  const meadow = create_meadow(settings, seed);
  element.append(meadow.element);

  const filters_wrapper = document.createElement("div");
  filters_wrapper.innerHTML = filters_markup;
  const filters = filters_wrapper.firstElementChild;
  if (filters) {
    element.append(filters);
  }
  const filter_element = element.querySelector<SVGFilterElement>("#fractal-clouds-turbulence")!;

  element.dataset.phase = "idle";
  const simulation = create_fractal_cloud_simulation(stage, noise_frame, filter_element, seed, settings, (phase) => {
    element.dataset.phase = phase;
  });

  let time_scale = 1;
  const loop = create_capped_frame_loop((step_seconds) => {
    const scaled_step_seconds = step_seconds * time_scale;
    simulation.step(scaled_step_seconds);
    meadow.step(scaled_step_seconds);
  });

  const panels = create_world_panels(element, {
    world_id: "fractal_clouds",
    controls: fractal_clouds_panel_controls({ base_cloud_width, fastest_cloud_drift_pixels_per_second }),
    initial_settings: settings,
    apply_settings(next) {
      simulation.set_settings(next);
      meadow.apply_settings(next);
    },
    on_set_running(next_running) {
      loop.set_running(next_running);
      // Unpausing restarts growth from zero, so retuned targets grow in rather than snap.
      if (next_running) meadow.start();
    },
  });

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
      simulation.set_settings(next);
      meadow.apply_settings(next);
    },
    set_motion_timing(next) {
      loop.set_motion_timing(next);
    },
    set_time_scale(factor) {
      time_scale = factor;
    },
    set_running(running) {
      panels.set_running(running);
    },
    dispose() {
      panels.dispose();
      loop.dispose();
      simulation.dispose();
      meadow.dispose();
      element.remove();
    },
  };
}
