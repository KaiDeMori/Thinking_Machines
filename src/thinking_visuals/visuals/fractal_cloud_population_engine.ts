import { create_rng, random_between, type Rng } from "./seeded_random";

/** The shared cloud geometry both fractal worlds size their clouds against; a settings-carried cloud-size range is a fraction of this. */
export const base_cloud_width = 320;
export const base_cloud_height = 130;

// Each cloud draws its own drift multiplier from this range, so a shared drift speed still gives every cloud its own pace.
const drift_speed_factor_min = 0.6;
const drift_speed_factor_max = 1.4;
const sky_top_fraction = 0.06;
const sky_bottom_fraction = 0.4;

// The only knob against clumping: how wide a band beyond the off-screen line new clouds are born across, so simultaneous spawns don't all land at the same point.
const birth_spread_pixels = 220;

// Pace: the population ramps between an empty sky and a full one are global and fixed, deliberately not settings.
const start_ramp_seconds = 2;
const finish_ramp_seconds = 2;

export interface Puff_spec {
  left_percent: number;
  top_percent: number;
  width_percent: number;
  is_shade?: boolean;
}

/** The varied puff layout every fractal cloud shares, in percentages of the cloud's own box — renderer-agnostic; each adapter turns these into its own drawable payload. */
export function generate_varied_puffs(rng: Rng): Puff_spec[] {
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

export type Sim_phase = "idle" | "ramp_up" | "running" | "ramp_down" | "stopped";

/** The fields every fractal cloud carries regardless of how it renders; a renderer's own cloud type extends this with its drawable payload (an SVG element, GL circle geometry, ...). */
export interface Cloud_core {
  center_x: number;
  base_center_y: number;
  half_width: number;
  half_height: number;
  speed_factor: number;
  age_seconds: number;
  bob_amplitude: number;
  bob_angular_speed: number;
  bob_phase: number;
}

/** The settings fields the population/phase math itself reads. Both worlds' real settings types are supersets of this, so they pass through untouched. */
export interface Population_settings {
  target_cloud_count: number;
  scale_min: number;
  scale_max: number;
  drift_pixels_per_second: number;
  bob_min_pixels: number;
  bob_max_pixels: number;
}

/** The renderer-specific half of a fractal cloud world: how a cloud's drawable payload is built and placed, and how far its visual effect reaches past its geometric box (which differs by renderer — a fixed SVG blur constant versus a live GL blur setting — so it is supplied here rather than assumed by the shared engine). */
export interface Fractal_cloud_population_adapter<TCloud extends Cloud_core, TSettings extends Population_settings> {
  /** Builds the drawable payload for a cloud whose shared physical fields are already computed. Must draw every random choice from `shape_rng`, not the population's own `rng`, so the population sequence stays reproducible independent of what a renderer's shape needs. */
  build(core: Cloud_core, shape_rng: Rng): TCloud;
  place(cloud: TCloud): void;
  add(cloud: TCloud): void;
  remove(cloud: TCloud): void;
  effect_reach_pixels(settings: TSettings): number;
}

export interface Fractal_cloud_population_engine<TCloud extends Cloud_core, TSettings extends Population_settings> {
  begin_ramp_up(): void;
  begin_ramp_down(): void;
  set_settings(next: TSettings): void;
  /** The world's current view size, so the engine can place spawns and gate stepping without owning a `ResizeObserver` itself — the host world already observes its stage for its own rendering concerns and forwards the size here. */
  resize(view_width: number, view_height: number): void;
  /** Replaces the whole population with fresh clouds from the current settings, placed visibly across the sky — held tuning gets instant feedback for fields that otherwise only show on newly entering clouds. Deferred until a real size arrives if called before the first resize. */
  respawn_clouds(): void;
  /** Brings the population to the current target by delta: new clouds appear across the sky, excess clouds leave instantly, the rest stay untouched. */
  reconcile_population(): void;
  reset(): void;
  step(delta_seconds: number): void;
  /** The live population, for a renderer that draws the whole set each frame instead of maintaining its own per-cloud objects (the GL world) — read-only, do not mutate. */
  read_clouds(): readonly TCloud[];
  dispose(): void;
}

export function create_fractal_cloud_population_engine<TCloud extends Cloud_core, TSettings extends Population_settings>(
  adapter: Fractal_cloud_population_adapter<TCloud, TSettings>,
  seed: number,
  initial_settings: TSettings,
  on_phase_change: (phase: Sim_phase) => void,
): Fractal_cloud_population_engine<TCloud, TSettings> {
  let rng = create_rng(seed);
  let settings = initial_settings;
  let clouds: TCloud[] = [];
  let view_width = 0;
  let view_height = 0;
  let phase: Sim_phase = "idle";
  let phase_elapsed = 0;
  let ramp_from_count = 0;
  let respawn_pending = false;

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

  /** `center_x_for` receives the cloud's own half-width (known only once its scale is drawn) and returns its spawn position, so entering-off-screen and across-the-sky placement can share every other draw. */
  function build_cloud(center_x_for: (half_width: number) => number): TCloud {
    const scale = random_between(rng, settings.scale_min, settings.scale_max);
    const speed_factor = random_between(rng, drift_speed_factor_min, drift_speed_factor_max);
    const vertical_fraction = random_between(rng, sky_top_fraction, sky_bottom_fraction);
    const half_width = (base_cloud_width * scale) / 2;
    const half_height = (base_cloud_height * scale) / 2;
    const core: Cloud_core = {
      center_x: center_x_for(half_width),
      base_center_y: view_height * vertical_fraction,
      half_width,
      half_height,
      speed_factor,
      age_seconds: 0,
      bob_amplitude: random_between(rng, settings.bob_min_pixels, settings.bob_max_pixels),
      bob_angular_speed: random_between(rng, 0.08, 0.22),
      bob_phase: rng() * Math.PI * 2,
    };
    const shape_seed = Math.floor(rng() * 0xffffffff);
    return adapter.build(core, create_rng(shape_seed));
  }

  function finalize_spawn(cloud: TCloud): TCloud {
    adapter.place(cloud);
    adapter.add(cloud);
    return cloud;
  }

  /** Steady-state replacements enter from just beyond the right edge with a de-clumping spread; there are no fades. The one exception is a currently empty sky, where the arriving cloud skips that spread and enters right at the edge, so a fresh sky doesn't sit empty any longer than it has to. */
  function spawn_cloud_entering(): TCloud {
    const reach = adapter.effect_reach_pixels(settings);
    const entry_distance = clouds.length === 0 ? reach : random_between(rng, reach, reach + birth_spread_pixels);
    return finalize_spawn(build_cloud((half_width) => view_width + half_width + entry_distance));
  }

  /** Author-mode placement: respawn and population reconciliation drop clouds across the visible sky for instant tuning feedback, unlike the automatic path which only ever enters clouds off-screen. */
  function spawn_cloud_across_sky(): TCloud {
    return finalize_spawn(build_cloud((half_width) => random_between(rng, half_width, view_width - half_width)));
  }

  function update(delta_seconds: number): void {
    phase_elapsed += delta_seconds;

    const reach = adapter.effect_reach_pixels(settings);
    const survivors: TCloud[] = [];
    for (const cloud of clouds) {
      cloud.age_seconds += delta_seconds;
      cloud.center_x -= settings.drift_pixels_per_second * cloud.speed_factor * delta_seconds;
      adapter.place(cloud);

      const outside_left = cloud.center_x < -cloud.half_width - reach;
      // Clouds spawn no further out than the off-screen line, so only a viewport shrink can put a cloud past it on the right.
      const outside_right = cloud.center_x - cloud.half_width > view_width + reach;
      if (outside_left || outside_right) {
        adapter.remove(cloud);
      } else {
        survivors.push(cloud);
      }
    }
    clouds = survivors;

    const target = effective_target();
    // Only the growth phases add clouds; ramp_down, idle, and stopped never spawn, so the sky drains by drift alone — clouds float out to the left and are not replaced.
    const may_spawn = phase === "ramp_up" || phase === "running";
    if (may_spawn) {
      while (clouds.length < target) {
        clouds.push(spawn_cloud_entering());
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
      adapter.remove(cloud);
    }
    clouds = [];
    set_phase("running");
    const target = max_cloud_count();
    while (clouds.length < target) {
      clouds.push(spawn_cloud_across_sky());
    }
  }

  return {
    begin_ramp_up() {
      set_phase("ramp_up");
    },
    begin_ramp_down() {
      set_phase("ramp_down");
    },
    set_settings(next) {
      settings = next;
    },
    resize(next_view_width, next_view_height) {
      view_width = next_view_width;
      view_height = next_view_height;
      if (respawn_pending && view_width > 0 && view_height > 0) {
        respawn_pending = false;
        respawn_now();
      }
    },
    respawn_clouds() {
      if (view_width <= 0 || view_height <= 0) {
        respawn_pending = true;
        return;
      }
      respawn_now();
    },
    reconcile_population() {
      if (view_width <= 0 || view_height <= 0) {
        return;
      }
      set_phase("running");
      const target = max_cloud_count();
      while (clouds.length < target) {
        clouds.push(spawn_cloud_across_sky());
      }
      while (clouds.length > target) {
        adapter.remove(clouds.pop()!);
      }
    },
    reset() {
      for (const cloud of clouds) {
        adapter.remove(cloud);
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
    read_clouds() {
      return clouds;
    },
    dispose() {
      for (const cloud of clouds) {
        adapter.remove(cloud);
      }
      clouds = [];
    },
  };
}
