import type { Active_thinking_visual } from "../thinking_visual";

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

export interface Cloud_mode {
  id: string;
  label: string;
  silhouette: Cloud_silhouette;
  turbulence: boolean;
  goo: boolean;
  blend: Cloud_blend;
  target_cloud_count: number;
  scale_min: number;
  scale_max: number;
  birth_scale_percent: number;
  speed_scale: number;
  blur_pixels: number;
  layer_opacity: number;
  bob_min_pixels: number;
  bob_max_pixels: number;
  churn_pixels: number;
  fade_in_seconds: number;
  fade_out_seconds: number;
  lifespan_min_seconds: number;
  lifespan_max_seconds: number;
}

export function default_cloud_modes(): Cloud_mode[] {
  const motion = {
    target_cloud_count: 9,
    scale_min: 0.55,
    scale_max: 1.45,
    birth_scale_percent: 50,
    speed_scale: 0.4,
    layer_opacity: 0.9,
    bob_min_pixels: 4,
    bob_max_pixels: 14,
    churn_pixels: 3,
    fade_in_seconds: 6,
    fade_out_seconds: 6,
    lifespan_min_seconds: 30,
    lifespan_max_seconds: 120,
  };

  return [
    { id: "cartoon", label: "Cartoon", silhouette: "symmetric", turbulence: false, goo: false, blend: "normal", blur_pixels: 0, ...motion, churn_pixels: 2 },
    { id: "fluffy", label: "Fluffy", silhouette: "varied", turbulence: false, goo: false, blend: "normal", blur_pixels: 8, ...motion },
    { id: "turbulent", label: "Turbulent", silhouette: "varied", turbulence: true, goo: false, blend: "normal", blur_pixels: 0, ...motion },
    { id: "gooey", label: "Gooey", silhouette: "varied", turbulence: false, goo: true, blend: "normal", blur_pixels: 0, ...motion, target_cloud_count: 7, scale_min: 0.8, scale_max: 1.9 },
  ];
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

const hills_markup = `
<svg class="clouds-scene__hills" viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="clouds-scene-hill-far" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9cbb72" />
      <stop offset="1" stop-color="#6f9a4e" />
    </linearGradient>
    <linearGradient id="clouds-scene-hill-near" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#86c23a" />
      <stop offset="1" stop-color="#4c8a26" />
    </linearGradient>
  </defs>
  <path d="M0,76 C22,70 44,67 64,68 C82,69 92,70 100,67 L100,100 L0,100 Z" fill="url(#clouds-scene-hill-far)" />
  <path d="M0,73 C14,60 30,55 46,58 C64,62 82,73 100,71 L100,100 L0,100 Z" fill="url(#clouds-scene-hill-near)" />
</svg>`;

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

export const base_cloud_width = 210;
const base_cloud_height = 84;
const slowest_cloud_drift_pixels_per_second = 7;
export const fastest_cloud_drift_pixels_per_second = 25;
const sky_top_fraction = 0.06;
const sky_bottom_fraction = 0.4;
const grace_pixels = 280;
const max_frame_seconds = 0.05;

// Durations of the population ramps between an empty sky and a full one; global and fixed,
// deliberately not per-mode knobs.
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

function create_rng(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function random_between(rng: () => number, minimum: number, maximum: number): number {
  return minimum + (maximum - minimum) * rng();
}

function generate_varied_puffs(rng: () => number): Puff_spec[] {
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

function build_cloud_element(scale: number, puffs: Puff_spec[], rng: () => number): HTMLDivElement {
  const cloud = document.createElement("div");
  cloud.className = "clouds-scene__cloud";
  cloud.style.setProperty("--cloud-scale", String(scale));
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

function create_cloud(rng: () => number, view_width: number, view_height: number, mode: Cloud_mode): Cloud {
  const depth = rng();
  const scale = (mode.scale_min + depth * (mode.scale_max - mode.scale_min)) * random_between(rng, 0.9, 1.1);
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
  const puffs = mode.silhouette === "varied" ? generate_varied_puffs(shape_rng) : symmetric_puffs;
  const element = build_cloud_element(scale, puffs, shape_rng);

  return {
    element,
    center_x: view_width + half_width + grace_pixels,
    base_center_y: view_height * vertical_fraction,
    half_width,
    half_height,
    flip,
    drift_speed,
    age_seconds: 0,
    lifespan_seconds: random_between(rng, mode.lifespan_min_seconds, mode.lifespan_max_seconds),
    bob_amplitude: random_between(rng, mode.bob_min_pixels, mode.bob_max_pixels),
    bob_angular_speed: random_between(rng, 0.08, 0.22),
    bob_phase: rng() * Math.PI * 2,
  };
}

function cloud_fade_alpha(cloud: Cloud, mode: Cloud_mode): number {
  const fade_in = Math.min(cloud.age_seconds / mode.fade_in_seconds, 1);
  const remaining = cloud.lifespan_seconds - cloud.age_seconds;
  const fade_out = Math.min(remaining / mode.fade_out_seconds, 1);
  return Math.max(0, Math.min(fade_in, fade_out));
}

type Sim_phase = "idle" | "ramp_up" | "running" | "ramp_down" | "stopped";

interface Cloud_simulation {
  begin_ramp_up(): void;
  begin_ramp_down(): void;
  set_mode(next_mode: Cloud_mode): void;
  dispose(): void;
}

function create_cloud_simulation(
  container: HTMLElement,
  seed: number,
  initial_mode: Cloud_mode,
  on_phase_change: (phase: Sim_phase) => void,
): Cloud_simulation {
  const rng = create_rng(seed);
  let mode = initial_mode;
  let clouds: Cloud[] = [];
  let view_width = 0;
  let view_height = 0;
  let rendering = false;
  let frame_handle = 0;
  let previous_time = 0;
  let has_previous_time = false;
  let phase: Sim_phase = "idle";
  let phase_elapsed = 0;
  let ramp_from_count = 0;
  let applied_blur = -1;
  let applied_churn = -1;
  let applied_opacity = -1;
  let applied_blend = "";
  let applied_turbulence: boolean | null = null;
  let applied_goo: boolean | null = null;

  function max_cloud_count(): number {
    return Math.max(0, Math.round(mode.target_cloud_count));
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
    const birth_scale = mode.birth_scale_percent / 100;
    const size_factor = birth_scale + (1 - birth_scale) * swell;
    const left = cloud.center_x - cloud.half_width;
    const top = cloud.base_center_y + bob - cloud.half_height;
    cloud.element.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0) scale(${size_factor.toFixed(3)}) scaleX(${cloud.flip})`;
    cloud.element.style.opacity = cloud_fade_alpha(cloud, mode).toFixed(3);
  }

  function spawn_cloud(placement: Spawn_placement): Cloud {
    const cloud = create_cloud(rng, view_width, view_height, mode);
    if (placement === "anywhere") {
      cloud.center_x = random_between(rng, cloud.half_width, view_width - cloud.half_width);
    }
    place_cloud(cloud);
    container.append(cloud.element);
    return cloud;
  }

  function apply_layer_styles(): void {
    if (mode.blur_pixels !== applied_blur) {
      container.style.setProperty("--cloud-blur", `${mode.blur_pixels}px`);
      applied_blur = mode.blur_pixels;
    }
    if (mode.churn_pixels !== applied_churn) {
      container.style.setProperty("--cloud-churn", `${mode.churn_pixels}px`);
      applied_churn = mode.churn_pixels;
    }
    if (mode.layer_opacity !== applied_opacity) {
      container.style.opacity = String(mode.layer_opacity);
      applied_opacity = mode.layer_opacity;
    }
    if (mode.blend !== applied_blend) {
      container.style.setProperty("--cloud-blend", mode.blend);
      applied_blend = mode.blend;
    }
    if (mode.turbulence !== applied_turbulence) {
      container.dataset.clouds = mode.turbulence ? "turbulence" : "puffs";
      applied_turbulence = mode.turbulence;
    }
    if (mode.goo !== applied_goo) {
      container.dataset.goo = mode.goo ? "on" : "off";
      applied_goo = mode.goo;
    }
  }

  function update(delta_seconds: number): void {
    apply_layer_styles();
    phase_elapsed += delta_seconds;

    const survivors: Cloud[] = [];
    for (const cloud of clouds) {
      cloud.age_seconds += delta_seconds;
      cloud.center_x -= cloud.drift_speed * mode.speed_scale * delta_seconds;
      place_cloud(cloud);

      const drifted_off = cloud.center_x < -cloud.half_width - grace_pixels;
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
      const forced_end = cloud.age_seconds + mode.fade_out_seconds;
      if (cloud.lifespan_seconds > forced_end) {
        cloud.lifespan_seconds = forced_end;
      }
    }

    if (phase === "ramp_up" && phase_elapsed >= start_ramp_seconds) {
      set_phase("running");
    } else if (phase === "ramp_down" && clouds.length === 0) {
      set_phase("stopped");
    }
  }

  function render_frame(now: number): void {
    if (!rendering) {
      return;
    }
    if (view_width > 0 && view_height > 0) {
      const delta_seconds = has_previous_time ? Math.min((now - previous_time) / 1000, max_frame_seconds) : 0;
      update(delta_seconds);
    }
    previous_time = now;
    has_previous_time = true;
    frame_handle = requestAnimationFrame(render_frame);
  }

  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      view_width = entry.contentRect.width;
      view_height = entry.contentRect.height;
    }
  });
  observer.observe(container);

  rendering = true;
  has_previous_time = false;
  frame_handle = requestAnimationFrame(render_frame);

  return {
    begin_ramp_up() {
      set_phase("ramp_up");
    },
    begin_ramp_down() {
      set_phase("ramp_down");
    },
    set_mode(next_mode) {
      mode = next_mode;
    },
    dispose() {
      rendering = false;
      if (frame_handle) {
        cancelAnimationFrame(frame_handle);
      }
      observer.disconnect();
      for (const cloud of clouds) {
        cloud.element.remove();
      }
      clouds = [];
    },
  };
}

/** The enhanced clouds visual plus a live look-swap the lab uses to change modes without
 *  tearing down the running scene. Not part of the app-facing `Active_thinking_visual` contract. */
export interface Active_clouds_in_the_sky_enhanced extends Active_thinking_visual {
  set_mode(next_mode: Cloud_mode): void;
}

export function create_clouds_in_the_sky_enhanced(
  mode: Cloud_mode = default_cloud_modes()[0],
  seed: number = Math.floor(Math.random() * 0xffffffff),
): Active_clouds_in_the_sky_enhanced {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--clouds-in-the-sky-enhanced";
  element.dataset.sceneSeed = String(seed);

  const sky_clouds = document.createElement("div");
  sky_clouds.className = "clouds-scene__sky-clouds";
  sky_clouds.style.opacity = String(mode.layer_opacity);
  sky_clouds.style.setProperty("--cloud-blur", `${mode.blur_pixels}px`);
  sky_clouds.style.setProperty("--cloud-churn", `${mode.churn_pixels}px`);
  sky_clouds.style.setProperty("--cloud-blend", mode.blend);
  sky_clouds.dataset.clouds = mode.turbulence ? "turbulence" : "puffs";
  sky_clouds.dataset.goo = mode.goo ? "on" : "off";
  element.append(sky_clouds);

  const hills_wrapper = document.createElement("div");
  hills_wrapper.innerHTML = hills_markup;
  const hills = hills_wrapper.firstElementChild;
  if (hills) {
    element.append(hills);
  }

  const filters_wrapper = document.createElement("div");
  filters_wrapper.innerHTML = filters_markup;
  const filters = filters_wrapper.firstElementChild;
  if (filters) {
    element.append(filters);
  }

  element.dataset.phase = "idle";
  const simulation = create_cloud_simulation(sky_clouds, seed, mode, (phase) => {
    element.dataset.phase = phase;
  });

  return {
    element,
    start() {
      simulation.begin_ramp_up();
    },
    finish() {
      simulation.begin_ramp_down();
    },
    set_mode(next_mode) {
      simulation.set_mode(next_mode);
    },
    dispose() {
      simulation.dispose();
      element.remove();
    },
  };
}
