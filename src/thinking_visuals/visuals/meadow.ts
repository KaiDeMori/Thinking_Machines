import type { Blade_colors, Blade_record, Canvas_message, Growth_message, Scene_message, Sprite_record } from "./meadow_paint_protocol";
import { create_rng, pick, random_between, random_int, standard_normal, type Rng } from "./seeded_random";

/** The meadow's stylesheet, exported for the worlds to carry into their shadow roots. */
export { default as meadow_styles } from "../../styles/meadow.css?inline";

/** The flat meadow half of a world's settings. Lengths are fractions of the host height so the
 *  scene keeps its proportions across sizes; counts are per full width. */
export interface Meadow_settings {
  grass_height_scale: number;

  near_fringe_enabled: boolean;
  near_fringe_spacing_pixels: number;
  near_fringe_jitter_pixels: number;
  near_fringe_height_min_fraction: number;
  near_fringe_height_max_fraction: number;
  near_fringe_base_width_fraction: number;

  far_fringe_enabled: boolean;
  far_fringe_spacing_pixels: number;
  far_fringe_jitter_pixels: number;
  far_fringe_height_min_fraction: number;
  far_fringe_height_max_fraction: number;
  far_fringe_base_width_fraction: number;
  // Far blades only sprout where the far crest clears the near crest by this margin, so they
  // live in the open sky band and never float over the nearer hill.
  far_fringe_clearance_fraction: number;

  field_tuft_count: number;
  field_blades_per_tuft_min: number;
  field_blades_per_tuft_max: number;
  field_height_min_fraction: number;
  field_height_max_fraction: number;
  field_base_width_fraction: number;
  // Higher values crowd tufts toward the foreground (the bottom of the field).
  field_foreground_bias: number;
  field_near_scale: number;
  field_far_scale: number;
  field_footprint_min_fraction: number;
  field_footprint_max_fraction: number;
  // Vertical-to-horizontal axis ratio of a tuft's ground footprint ellipse: 1 is a circle,
  // lower is flatter.
  field_footprint_roundness: number;
  // When true, a tuft's depth scale shrinks blade width and sideways curve as well as height,
  // so distant blades recede uniformly instead of only getting shorter.
  field_depth_scales_whole_blade: boolean;

  flowers_count: number;
  flowers_size_scale: number;
  // Flowers may spawn this fraction of the width beyond each edge, so some peek in from just
  // off-screen instead of leaving a bare margin.
  flowers_spawn_overflow_fraction: number;
  flowers_stem_height_min_fraction: number;
  flowers_stem_height_max_fraction: number;
  flowers_foreground_bias: number;
  flowers_near_scale: number;
  flowers_far_scale: number;
  flowers_leaf_probability: number;
  flowers_color_jitter_hue_degrees: number;
  flowers_color_jitter_saturation_percent: number;
  flowers_color_jitter_lightness_percent: number;
}

export function default_meadow_settings(): Meadow_settings {
  return {
    grass_height_scale: 1,

    near_fringe_enabled: false,
    near_fringe_spacing_pixels: 7,
    near_fringe_jitter_pixels: 4,
    near_fringe_height_min_fraction: 0.014,
    near_fringe_height_max_fraction: 0.032,
    near_fringe_base_width_fraction: 0.004,

    far_fringe_enabled: true,
    far_fringe_spacing_pixels: 9,
    far_fringe_jitter_pixels: 4,
    far_fringe_height_min_fraction: 0.008,
    far_fringe_height_max_fraction: 0.018,
    far_fringe_base_width_fraction: 0.0035,
    far_fringe_clearance_fraction: 0.012,

    field_tuft_count: 500,
    field_blades_per_tuft_min: 5,
    field_blades_per_tuft_max: 10,
    field_height_min_fraction: 0.02,
    field_height_max_fraction: 0.055,
    field_base_width_fraction: 0.0045,
    field_foreground_bias: 1.2,
    field_near_scale: 0.6,
    field_far_scale: 1.7,
    field_footprint_min_fraction: 0.012,
    field_footprint_max_fraction: 0.032,
    field_footprint_roundness: 0.42,
    field_depth_scales_whole_blade: true,

    flowers_count: 120,
    flowers_size_scale: 0.3,
    flowers_spawn_overflow_fraction: 0.06,
    flowers_stem_height_min_fraction: 0.04,
    flowers_stem_height_max_fraction: 0.085,
    flowers_foreground_bias: 1.5,
    flowers_near_scale: 0.7,
    flowers_far_scale: 1.35,
    flowers_leaf_probability: 0.55,
    flowers_color_jitter_hue_degrees: 3,
    flowers_color_jitter_saturation_percent: 3,
    flowers_color_jitter_lightness_percent: 12,
  };
}

export type Flora_look_id = "natural" | "meadow" | "shycadelic";

/** The named flora looks from the hills lab. They share the grass and differ only in their
 *  flowers — density, size, and above all the per-flower colour jitter. */
export function flora_look_settings(look: Flora_look_id): Meadow_settings {
  const natural = default_meadow_settings();
  switch (look) {
    case "natural":
      return natural;
    case "meadow":
      // Wide hue spread, saturation and lightness held low: clean colour variation per species.
      return {
        ...natural,
        flowers_count: 260,
        flowers_size_scale: 0.34,
        flowers_leaf_probability: 0.5,
        flowers_color_jitter_hue_degrees: 30,
        flowers_color_jitter_saturation_percent: 3,
        flowers_color_jitter_lightness_percent: 3,
      };
    case "shycadelic":
      // Everything up: blooms wander far enough to invent colours the palette never held.
      return {
        ...natural,
        flowers_count: 320,
        flowers_size_scale: 0.42,
        flowers_leaf_probability: 0.45,
        flowers_color_jitter_hue_degrees: 45,
        flowers_color_jitter_saturation_percent: 40,
        flowers_color_jitter_lightness_percent: 20,
      };
  }
}

export interface Meadow {
  readonly element: HTMLElement;
  start(): void;
  step(step_seconds: number): void;
  apply_settings(next: Meadow_settings): void;
  /** The growth clock, for a host that holds the timeline and later restores it. */
  read_growth_elapsed_seconds(): number;
  /** Presents the finished growth without touching the growth clock. */
  complete_growth(): void;
  /** Rewinds the growth clock and re-derives the scales, clamped to the current targets;
   *  growth resumes if it is below them. */
  restore_growth(elapsed_seconds: number): void;
  read_growth_complete(): boolean;
  dispose(): void;
}

// Pace: growth speeds and cadence are module constants, never style fields. Rates are fixed,
// so bigger targets take proportionally longer. Growth state advances with simulation time;
// growth updates are gated by wall clock at this interval, so accelerated time scales cannot
// force one per frame. Painting lives in the paint worker, so the gate paces only the growth
// messages posted to it — a cheap cadence, not a frame-budget concession.
const growth_update_interval_seconds = 0.15;
const grass_growth_scale_per_second = 0.5 / 120;
const flower_growth_scale_per_second = 0.1 / 360;
const flowers_start_at_grass_scale = 0.5;
const flower_start_seconds = flowers_start_at_grass_scale / grass_growth_scale_per_second;

// Two standard deviations of the Gaussian scatter land on the footprint ellipse's rim, so the
// bulk of a tuft's blades cluster near its centre and thin out toward the edge.
const footprint_rim_sigmas = 2;

const flower_palette = [
  { petal: "#ffffff", center: "#ffce3d", petals: 8 },
  { petal: "#ffffff", center: "#ffce3d", petals: 8 },
  { petal: "#ffd23f", center: "#e8892b", petals: 6 },
  { petal: "#ff8fb3", center: "#ffe66d", petals: 6 },
  { petal: "#e8503a", center: "#3a2b1a", petals: 5 },
  { petal: "#6f93e6", center: "#33407a", petals: 6 },
  { petal: "#b98ce0", center: "#ffce3d", petals: 6 },
];

const hills_markup = `
<svg class="meadow__hills" viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="meadow-hill-far" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9cbb72" />
      <stop offset="1" stop-color="#6f9a4e" />
    </linearGradient>
    <linearGradient id="meadow-hill-near" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#86c23a" />
      <stop offset="1" stop-color="#4c8a26" />
    </linearGradient>
  </defs>
  <path class="meadow__hill-far" d="M0,76 C22,70 44,67 64,68 C82,69 92,70 100,67 L100,100 L0,100 Z" fill="url(#meadow-hill-far)" />
  <path class="meadow__hill-near" d="M0,66 C14,60 30,55 46,58 C64,62 82,73 100,71 L100,100 L0,100 Z" fill="url(#meadow-hill-near)" />
</svg>`;

interface Color_jitter {
  hue_degrees: number;
  saturation_percent: number;
  lightness_percent: number;
}

interface Blade_spec {
  height_min_fraction: number;
  height_max_fraction: number;
  base_width_fraction: number;
}

interface Fringe_spec extends Blade_spec {
  spacing_pixels: number;
  jitter_pixels: number;
  clearance_fraction?: number;
}

interface Field_spec extends Blade_spec {
  tuft_count: number;
  blades_per_tuft_min: number;
  blades_per_tuft_max: number;
  foreground_bias: number;
  near_scale: number;
  far_scale: number;
  footprint_min_fraction: number;
  footprint_max_fraction: number;
  footprint_roundness: number;
  depth_scales_whole_blade: boolean;
}

interface Flowers_spec {
  count: number;
  spawn_overflow_fraction: number;
  stem_height_min_fraction: number;
  stem_height_max_fraction: number;
  foreground_bias: number;
  near_scale: number;
  far_scale: number;
  leaf_probability: number;
  color_jitter: Color_jitter;
}

/** Walks a closed hill <path> from its start and collects the crest (the top edge) as an
 *  x-sorted polyline in the SVG's 0..100 space, stopping once the outline reaches the right
 *  edge and turns downward. This makes each hill's <path> the single source of truth for both
 *  its drawn shape and the line the grass roots on. */
function sample_crest_polyline(path_element: SVGPathElement): Array<[number, number]> {
  const total_length = path_element.getTotalLength();
  const step = total_length / 500;
  const points: Array<[number, number]> = [];
  for (let length = 0; length <= total_length; length += step) {
    const point = path_element.getPointAtLength(length);
    points.push([point.x, point.y]);
    if (point.x >= 100) {
      break;
    }
  }
  return points;
}

function crest_height_at(polyline: Array<[number, number]>, x_unit: number): number {
  const clamped = Math.min(100, Math.max(0, x_unit));
  for (let index = 0; index < polyline.length - 1; index += 1) {
    const current = polyline[index];
    const following = polyline[index + 1];
    if (clamped >= current[0] && clamped <= following[0]) {
      const span = following[0] - current[0];
      const ratio = span > 0 ? (clamped - current[0]) / span : 0;
      return current[1] + (following[1] - current[1]) * ratio;
    }
  }
  return polyline[polyline.length - 1][1];
}

function quantize(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function hex_to_hsl(hex: string): { hue: number; saturation: number; lightness: number } {
  const red = parseInt(hex.slice(1, 3), 16) / 255;
  const green = parseInt(hex.slice(3, 5), 16) / 255;
  const blue = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  let hue = 0;
  let saturation = 0;
  if (chroma > 0) {
    saturation = chroma / (1 - Math.abs(2 * lightness - 1));
    if (max === red) {
      hue = ((green - blue) / chroma) % 6;
    } else if (max === green) {
      hue = (blue - red) / chroma + 2;
    } else {
      hue = (red - green) / chroma + 4;
    }
    hue *= 60;
    if (hue < 0) {
      hue += 360;
    }
  }
  return { hue, saturation: saturation * 100, lightness: lightness * 100 };
}

/** A base flower colour with a small per-flower jitter in HSL, so many blooms sharing one
 *  palette swatch don't read as a single flat fill. */
function nudge_flower_color(rng: Rng, hex: string, jitter: Color_jitter): string {
  const base = hex_to_hsl(hex);
  const hue = (base.hue + random_between(rng, -jitter.hue_degrees, jitter.hue_degrees) + 360) % 360;
  const saturation = Math.min(100, Math.max(0, base.saturation + random_between(rng, -jitter.saturation_percent, jitter.saturation_percent)));
  const lightness = Math.min(100, Math.max(0, base.lightness + random_between(rng, -jitter.lightness_percent, jitter.lightness_percent)));
  return `hsl(${hue.toFixed(1)}, ${saturation.toFixed(1)}%, ${lightness.toFixed(1)}%)`;
}

/** Painting is delegated to a worker that owns the flora canvas via transferControlToOffscreen,
 *  so the growth repaint (draw calls plus raster) can never block the world's frame loop.
 *  Without Worker or OffscreenCanvas support (jsdom), the meadow paints nothing and crashes
 *  nothing. */
function create_paint_worker(canvas: HTMLCanvasElement): Worker | null {
  if (typeof Worker === "undefined" || typeof canvas.transferControlToOffscreen !== "function") {
    return null;
  }
  const worker = new Worker(new URL("./meadow_paint_worker.ts", import.meta.url), { type: "module" });
  const offscreen = canvas.transferControlToOffscreen();
  const message: Canvas_message = { kind: "canvas", canvas: offscreen };
  worker.postMessage(message, [offscreen]);
  return worker;
}

export function create_meadow(initial_settings: Meadow_settings, seed: number): Meadow {
  let settings = structuredClone(initial_settings);

  const element = document.createElement("div");
  element.className = "meadow";

  const hills_wrapper = document.createElement("div");
  hills_wrapper.innerHTML = hills_markup;
  const hills = hills_wrapper.firstElementChild as SVGSVGElement;
  element.append(hills);
  const far_hill_path = hills.querySelector<SVGPathElement>(".meadow__hill-far")!;
  const near_hill_path = hills.querySelector<SVGPathElement>(".meadow__hill-near")!;

  const canvas = document.createElement("canvas");
  canvas.className = "meadow__flora";
  element.append(canvas);
  const paint_worker = create_paint_worker(canvas);

  let view_width = 0;
  let view_height = 0;
  let near_crest: Array<[number, number]> | null = null;
  let far_crest: Array<[number, number]> | null = null;
  let sprites: Sprite_record[] = [];

  // Growth state lives beside the settings: rendering reads these scales, the settings hold
  // the targets.
  let current_grass_scale = 0;
  let current_flower_scale = 0;
  let growth_running = false;
  let growth_elapsed_seconds = 0;
  let last_growth_post_time = 0;

  function near_fringe_spec(): Fringe_spec {
    return {
      spacing_pixels: settings.near_fringe_spacing_pixels,
      jitter_pixels: settings.near_fringe_jitter_pixels,
      height_min_fraction: settings.near_fringe_height_min_fraction,
      height_max_fraction: settings.near_fringe_height_max_fraction,
      base_width_fraction: settings.near_fringe_base_width_fraction,
    };
  }

  function far_fringe_spec(): Fringe_spec {
    return {
      spacing_pixels: settings.far_fringe_spacing_pixels,
      jitter_pixels: settings.far_fringe_jitter_pixels,
      height_min_fraction: settings.far_fringe_height_min_fraction,
      height_max_fraction: settings.far_fringe_height_max_fraction,
      base_width_fraction: settings.far_fringe_base_width_fraction,
      clearance_fraction: settings.far_fringe_clearance_fraction,
    };
  }

  function field_spec(): Field_spec {
    return {
      tuft_count: settings.field_tuft_count,
      blades_per_tuft_min: settings.field_blades_per_tuft_min,
      blades_per_tuft_max: settings.field_blades_per_tuft_max,
      height_min_fraction: settings.field_height_min_fraction,
      height_max_fraction: settings.field_height_max_fraction,
      base_width_fraction: settings.field_base_width_fraction,
      foreground_bias: settings.field_foreground_bias,
      near_scale: settings.field_near_scale,
      far_scale: settings.field_far_scale,
      footprint_min_fraction: settings.field_footprint_min_fraction,
      footprint_max_fraction: settings.field_footprint_max_fraction,
      footprint_roundness: settings.field_footprint_roundness,
      depth_scales_whole_blade: settings.field_depth_scales_whole_blade,
    };
  }

  function flowers_spec(): Flowers_spec {
    return {
      count: settings.flowers_count,
      spawn_overflow_fraction: settings.flowers_spawn_overflow_fraction,
      stem_height_min_fraction: settings.flowers_stem_height_min_fraction,
      stem_height_max_fraction: settings.flowers_stem_height_max_fraction,
      foreground_bias: settings.flowers_foreground_bias,
      near_scale: settings.flowers_near_scale,
      far_scale: settings.flowers_far_scale,
      leaf_probability: settings.flowers_leaf_probability,
      color_jitter: {
        hue_degrees: settings.flowers_color_jitter_hue_degrees,
        saturation_percent: settings.flowers_color_jitter_saturation_percent,
        lightness_percent: settings.flowers_color_jitter_lightness_percent,
      },
    };
  }

  function near_crest_y(x_pixels: number): number {
    return (crest_height_at(near_crest!, (x_pixels / view_width) * 100) / 100) * view_height;
  }

  function far_crest_y(x_pixels: number): number {
    return (crest_height_at(far_crest!, (x_pixels / view_width) * 100) / 100) * view_height;
  }

  /** The base → tip colours for one blade, quantized to coarse steps so a field of thousands
   *  of blades resolves to a few dozen distinct colour keys — the paint worker caches one
   *  gradient per key. */
  function blade_colors(rng: Rng, depth: number, far: boolean): Blade_colors {
    const hue = quantize(96 + random_between(rng, -8, 14), 3);
    const saturation = far
      ? quantize(32 + random_between(rng, -6, 8), 3)
      : quantize(52 + random_between(rng, -10, 14), 3);
    const base_light = far ? 47 : quantize(27 - depth * 3 + random_between(rng, -4, 5), 2);
    let tip_light = base_light + (far ? 10 : quantize(15 + random_between(rng, 0, 10), 2));
    if (!far && rng() < 0.12) {
      tip_light += 12;
    }
    return { hue, saturation, base_light, tip_light };
  }

  function make_blade(rng: Rng, root_x: number, root_y: number, spec: Blade_spec, depth: number, far: boolean): Blade_record {
    const height = random_between(rng, spec.height_min_fraction, spec.height_max_fraction) * view_height;
    return {
      root_x,
      root_y,
      height,
      base_width: spec.base_width_fraction * view_height,
      lean: random_between(rng, -0.35, 0.35) * height,
      bend: random_between(rng, -0.18, 0.18) * height,
      ...blade_colors(rng, depth, far),
    };
  }

  function make_fringe(rng: Rng, spec: Fringe_spec, crest_y_at: (x_pixels: number) => number, far: boolean): Sprite_record[] {
    const blades: Sprite_record[] = [];
    for (let x = -spec.jitter_pixels; x <= view_width + spec.jitter_pixels; x += spec.spacing_pixels) {
      const root_x = x + random_between(rng, -spec.jitter_pixels, spec.jitter_pixels);
      const root_y = crest_y_at(root_x);
      if (far) {
        const clearance = (spec.clearance_fraction ?? 0) * view_height;
        if (root_y > near_crest_y(root_x) - clearance) {
          continue;
        }
      }
      blades.push({ kind: "blade", ...make_blade(rng, root_x, root_y, spec, 0, far) });
    }
    return blades;
  }

  function make_field_tufts(rng: Rng): Sprite_record[] {
    const spec = field_spec();
    const tufts: Sprite_record[] = [];
    for (let index = 0; index < spec.tuft_count; index += 1) {
      const root_x = random_between(rng, 0, view_width);
      const crest = near_crest_y(root_x);
      const depth = Math.pow(rng(), 1 / spec.foreground_bias);
      const root_y = crest + depth * (view_height - crest);
      const scale = spec.near_scale + depth * (spec.far_scale - spec.near_scale);

      const horizontal_radius =
        random_between(rng, spec.footprint_min_fraction, spec.footprint_max_fraction) * view_height * scale;
      const vertical_radius = horizontal_radius * spec.footprint_roundness;

      const blades: Blade_record[] = [];
      const count = random_int(rng, spec.blades_per_tuft_min, spec.blades_per_tuft_max);
      for (let step = 0; step < count; step += 1) {
        // Gaussian offset within the footprint ellipse, clamped to its rim so a rare long tail
        // can't fling a blade far outside the clump.
        let unit_x = standard_normal(rng) / footprint_rim_sigmas;
        let unit_y = standard_normal(rng) / footprint_rim_sigmas;
        const unit_radius = Math.hypot(unit_x, unit_y);
        if (unit_radius > 1) {
          unit_x /= unit_radius;
          unit_y /= unit_radius;
        }
        const base_x = root_x + unit_x * horizontal_radius;
        // Grass roots on the ground, so tuck any blade whose offset lifted its base above the
        // near crest back down onto the crest at that blade's own x.
        const base_y = Math.max(root_y + unit_y * vertical_radius, near_crest_y(base_x));
        const blade = make_blade(rng, base_x, base_y, spec, depth, false);
        blade.height *= scale;
        if (spec.depth_scales_whole_blade) {
          blade.base_width *= scale;
          blade.lean *= scale;
          blade.bend *= scale;
        }
        blades.push(blade);
      }
      // Draw back-to-front within the tuft so a nearer (lower-rooted) blade overlaps those behind it.
      blades.sort((first, second) => first.root_y - second.root_y);
      tufts.push({ kind: "tuft", root_y, blades });
    }
    return tufts;
  }

  function make_flowers(rng: Rng): Sprite_record[] {
    const spec = flowers_spec();
    const flowers: Sprite_record[] = [];
    for (let index = 0; index < spec.count; index += 1) {
      const overflow = view_width * spec.spawn_overflow_fraction;
      const root_x = random_between(rng, -overflow, view_width + overflow);
      const crest = near_crest_y(root_x);
      const depth = Math.pow(rng(), 1 / spec.foreground_bias);
      const root_y = crest + depth * (view_height - crest);
      const scale = spec.near_scale + depth * (spec.far_scale - spec.near_scale);

      const stem_height =
        random_between(rng, spec.stem_height_min_fraction, spec.stem_height_max_fraction) * view_height * scale;
      const lean = random_between(rng, -0.18, 0.18) * stem_height;
      const swatch = pick(rng, flower_palette);
      const petal_color = nudge_flower_color(rng, swatch.petal, spec.color_jitter);
      const center_color = nudge_flower_color(rng, swatch.center, spec.color_jitter);
      const petal_length_ratio = random_between(rng, 0.24, 0.32);
      const has_leaf = rng() < spec.leaf_probability;
      const leaf_along = random_between(rng, 0.35, 0.6);
      const phase = random_between(rng, 0, Math.PI * 2);
      const petal_width_ratio = random_between(rng, 0.42, 0.56);
      const center_radius_ratio = random_between(rng, 0.5, 0.66);
      const leaf_angle = (rng() < 0.5 ? -1 : 1) * random_between(rng, 0.4, 0.9);

      flowers.push({
        kind: "flower",
        root_x,
        root_y,
        stem_height,
        lean,
        phase,
        petals: swatch.petals,
        petal_color,
        center_color,
        petal_length_ratio,
        petal_width_ratio,
        center_radius_ratio,
        leaf: has_leaf,
        leaf_along,
        leaf_angle,
      });
    }
    return flowers;
  }

  /** Builds every sprite for the current view and orders them back-to-front, so foreground
   *  grass and flowers correctly overlap the ones behind them. */
  function build_sprites(rng: Rng): Sprite_record[] {
    const all: Sprite_record[] = [];
    if (settings.far_fringe_enabled) {
      all.push(...make_fringe(rng, far_fringe_spec(), far_crest_y, true));
    }
    if (settings.near_fringe_enabled) {
      all.push(...make_fringe(rng, near_fringe_spec(), near_crest_y, false));
    }
    all.push(...make_field_tufts(rng));
    all.push(...make_flowers(rng));
    all.sort((first, second) => first.root_y - second.root_y);
    return all;
  }

  // The canvas bitmap belongs to the paint worker (a transferred canvas rejects main-thread
  // resizes); the main thread keeps only the element's CSS size in step with the host.
  function resize_canvas(): void {
    canvas.style.width = `${view_width}px`;
    canvas.style.height = `${view_height}px`;
  }

  function post_scene(): void {
    paint_worker?.postMessage({
      kind: "scene",
      view_width,
      view_height,
      device_pixel_ratio: window.devicePixelRatio || 1,
      sprites,
      grass_scale: current_grass_scale,
      flower_scale: current_flower_scale,
    } satisfies Scene_message);
  }

  function post_growth(): void {
    paint_worker?.postMessage({
      kind: "growth",
      grass_scale: current_grass_scale,
      flower_scale: current_flower_scale,
    } satisfies Growth_message);
  }

  function rebuild(): void {
    if (view_width <= 0 || view_height <= 0) {
      return;
    }
    // Crest sampling needs the paths connected and laid out, which the first resize guarantees;
    // the polylines live in the SVG's unit space, so one sampling serves every view size.
    near_crest ??= sample_crest_polyline(near_hill_path);
    far_crest ??= sample_crest_polyline(far_hill_path);
    sprites = build_sprites(create_rng(seed));
    post_scene();
  }

  function apply_growth(): void {
    current_grass_scale = Math.min(settings.grass_height_scale, grass_growth_scale_per_second * growth_elapsed_seconds);
    current_flower_scale =
      growth_elapsed_seconds <= flower_start_seconds
        ? 0
        : Math.min(settings.flowers_size_scale, flower_growth_scale_per_second * (growth_elapsed_seconds - flower_start_seconds));
    post_growth();
    if (current_grass_scale >= settings.grass_height_scale && current_flower_scale >= settings.flowers_size_scale) {
      growth_running = false;
    }
  }

  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      view_width = entry.contentRect.width;
      view_height = entry.contentRect.height;
    }
    resize_canvas();
    rebuild();
  });
  observer.observe(element);

  return {
    element,
    start() {
      growth_running = true;
      growth_elapsed_seconds = 0;
      // A zero baseline, so the first step posts immediately.
      last_growth_post_time = 0;
      current_grass_scale = 0;
      current_flower_scale = 0;
      post_growth();
    },
    step(step_seconds: number) {
      // A zero step (a paused world) cannot advance growth, and skipping it keeps the
      // wall-clock gate from re-posting unchanged scalars to the paint worker.
      if (!growth_running || step_seconds <= 0) {
        return;
      }
      growth_elapsed_seconds += step_seconds;
      const now = performance.now();
      if (now - last_growth_post_time >= growth_update_interval_seconds * 1000) {
        last_growth_post_time = now;
        apply_growth();
      }
    },
    apply_settings(next: Meadow_settings) {
      settings = structuredClone(next);
      // Previews the finished look: the growth scales snap to the new targets, and growth
      // runs again only via start() or restore_growth().
      growth_running = false;
      current_grass_scale = settings.grass_height_scale;
      current_flower_scale = settings.flowers_size_scale;
      rebuild();
    },
    read_growth_elapsed_seconds() {
      return growth_elapsed_seconds;
    },
    complete_growth() {
      growth_running = false;
      current_grass_scale = settings.grass_height_scale;
      current_flower_scale = settings.flowers_size_scale;
      post_growth();
    },
    restore_growth(elapsed_seconds: number) {
      growth_elapsed_seconds = elapsed_seconds;
      growth_running = true;
      last_growth_post_time = 0;
      apply_growth();
    },
    read_growth_complete() {
      return current_grass_scale >= settings.grass_height_scale && current_flower_scale >= settings.flowers_size_scale;
    },
    dispose() {
      paint_worker?.terminate();
      observer.disconnect();
      element.remove();
    },
  };
}
