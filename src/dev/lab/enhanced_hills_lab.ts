import { combine_into_dual_range_input } from "../../ui/dual_range_input";

type Rng = () => number;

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
  enabled: boolean;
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
  size_scale: number;
  spawn_overflow_fraction: number;
  stem_height_min_fraction: number;
  stem_height_max_fraction: number;
  foreground_bias: number;
  near_scale: number;
  far_scale: number;
  leaf_probability: number;
  color_jitter: Color_jitter;
}

/** A complete, self-contained "look" package: grass height, both fringes, the tuft field and the
 *  flowers (including their per-flower colour jitter). Seed and the growth animation are scene and
 *  runtime concerns, so they deliberately live outside a style. */
interface Flora_style {
  name: string;
  grass_height_scale: number;
  near_fringe: Fringe_spec;
  far_fringe: Fringe_spec;
  field: Field_spec;
  flowers: Flowers_spec;
}

interface Blade {
  root_x: number;
  root_y: number;
  height: number;
  base_width: number;
  lean: number;
  bend: number;
  gradient: CanvasGradient;
}

interface Sprite {
  root_y: number;
  draw: () => void;
}

interface Flower_render {
  root_x: number;
  root_y: number;
  bloom_x: number;
  bloom_y: number;
  stem_control_x: number;
  stem_control_y: number;
  stem_color: string;
  stem_width: number;
  phase: number;
  petals: number;
  petal_color: string;
  center_color: string;
  petal_length: number;
  petal_width: number;
  center_radius: number;
  leaf: boolean;
  leaf_x: number;
  leaf_y: number;
  leaf_angle: number;
  leaf_length: number;
  leaf_width: number;
  leaf_color: string;
}

// The grass baseline shared by every built-in style. Lengths are fractions of viewport height so
// the scene keeps its proportions across window sizes; counts are per full width. Styles differ
// only in their flowers; clone_style deep-copies before the sliders mutate anything, so these
// stay pristine.
const base_near_fringe: Fringe_spec = {
  enabled: false,
  spacing_pixels: 7,
  jitter_pixels: 4,
  height_min_fraction: 0.014,
  height_max_fraction: 0.032,
  base_width_fraction: 0.004,
};

const base_far_fringe: Fringe_spec = {
  enabled: true,
  spacing_pixels: 9,
  jitter_pixels: 4,
  height_min_fraction: 0.008,
  height_max_fraction: 0.018,
  base_width_fraction: 0.0035,
  // Only sprout where the far crest clears the near crest by this margin, so far blades live in
  // the open sky band and never float over the nearer hill.
  clearance_fraction: 0.012,
};

const base_field: Field_spec = {
  tuft_count: 500,
  blades_per_tuft_min: 5,
  blades_per_tuft_max: 10,
  height_min_fraction: 0.02,
  height_max_fraction: 0.055,
  base_width_fraction: 0.0045,
  // Higher values crowd tufts toward the foreground (the bottom of the field).
  foreground_bias: 1.2,
  // Depth 0 (at the crest) to depth 1 (screen bottom) scales a tuft between these.
  near_scale: 0.6,
  far_scale: 1.7,
  // Each tuft roots its blades inside an ellipse (its ground footprint). The horizontal
  // semi-axis is a bounded random between these two fractions of viewport height; the vertical
  // semi-axis is that value times footprint_roundness, faking a ground plane seen at a shallow
  // angle. Both axes are then scaled by the tuft's depth.
  footprint_min_fraction: 0.012,
  footprint_max_fraction: 0.032,
  // Vertical-to-horizontal axis ratio of the footprint ellipse: 1 is a circle, lower is flatter.
  footprint_roundness: 0.42,
  // When true, a tuft's depth scale shrinks blade width and sideways curve as well as height,
  // so distant blades recede uniformly instead of only getting shorter.
  depth_scales_whole_blade: true,
};

// Named look packages. The grass is shared; each sets its own flower density, size and — the
// reason these exist — its per-flower colour jitter (hue°, saturation%, lightness%).
const flora_styles: Flora_style[] = [
  {
    name: "Natural",
    grass_height_scale: 1,
    near_fringe: base_near_fringe,
    far_fringe: base_far_fringe,
    field: base_field,
    flowers: {
      count: 120,
      size_scale: 0.3,
      // Flowers may spawn this fraction of the width beyond each edge, so some peek in from just
      // off-screen instead of leaving a bare margin.
      spawn_overflow_fraction: 0.06,
      stem_height_min_fraction: 0.04,
      stem_height_max_fraction: 0.085,
      foreground_bias: 1.5,
      near_scale: 0.7,
      far_scale: 1.35,
      leaf_probability: 0.55,
      // Lightness-only jitter: each bloom catches the light a little differently, whites stay white.
      color_jitter: { hue_degrees: 3, saturation_percent: 3, lightness_percent: 12 },
    },
  },
  {
    name: "Meadow",
    grass_height_scale: 1,
    near_fringe: base_near_fringe,
    far_fringe: base_far_fringe,
    field: base_field,
    flowers: {
      count: 260,
      size_scale: 0.34,
      spawn_overflow_fraction: 0.06,
      stem_height_min_fraction: 0.04,
      stem_height_max_fraction: 0.085,
      foreground_bias: 1.5,
      near_scale: 0.7,
      far_scale: 1.35,
      leaf_probability: 0.5,
      // Wide hue spread, saturation and lightness held low: clean colour variation per species.
      color_jitter: { hue_degrees: 30, saturation_percent: 3, lightness_percent: 3 },
    },
  },
  {
    name: "Shycadelic",
    grass_height_scale: 1,
    near_fringe: base_near_fringe,
    far_fringe: base_far_fringe,
    field: base_field,
    flowers: {
      count: 320,
      size_scale: 0.42,
      spawn_overflow_fraction: 0.06,
      stem_height_min_fraction: 0.04,
      stem_height_max_fraction: 0.085,
      foreground_bias: 1.5,
      near_scale: 0.7,
      far_scale: 1.35,
      leaf_probability: 0.45,
      // Everything up: blooms wander far enough to invent colours the palette never held.
      color_jitter: { hue_degrees: 45, saturation_percent: 40, lightness_percent: 20 },
    },
  },
];

/** Deep-copies a style so the live, slider-mutated config never writes back into the pristine
 *  preset data above. */
function clone_style(style: Flora_style): Flora_style {
  return structuredClone(style);
}

// The live, mutable scene settings the sliders drive. Its style half starts as a clone of the
// default style; seed and the growth animation are scene and runtime concerns, so they sit
// outside the styles. Growth rises grass from 0 at a constant rate; once it reaches
// flowers.start_at_grass_scale the flowers begin to open, slower. Everything stays static between
// updates — only the two scale factors change over real time.
const default_style = clone_style(flora_styles[0]);

const config = {
  seed: 0x5eed,
  grass_height_scale: default_style.grass_height_scale,
  near_fringe: default_style.near_fringe,
  far_fringe: default_style.far_fringe,
  field: default_style.field,
  flowers: default_style.flowers,
  animation: {
    update_interval_seconds: 0.15,
    grass: {
      // Reach ramp_scale in ramp_seconds, then keep that same rate up to max_scale.
      ramp_scale: 0.5,
      ramp_seconds: 120,
      max_scale: 2,
    },
    flowers: {
      // Flowers only start once the grass reaches this height scale.
      start_at_grass_scale: 0.5,
      // From that moment, reach max_scale over this many seconds (slower than the grass).
      grow_seconds: 360,
      max_scale: 0.1,
    },
  },
};

const flower_palette = [
  { petal: "#ffffff", center: "#ffce3d", petals: 8 },
  { petal: "#ffffff", center: "#ffce3d", petals: 8 },
  { petal: "#ffd23f", center: "#e8892b", petals: 6 },
  { petal: "#ff8fb3", center: "#ffe66d", petals: 6 },
  { petal: "#e8503a", center: "#3a2b1a", petals: 5 },
  { petal: "#6f93e6", center: "#33407a", petals: 6 },
  { petal: "#b98ce0", center: "#ffce3d", petals: 6 },
];

// Must equal --thumb-width on .panel-dual-range in the page stylesheet; the dual-range resize
// math and the CSS that reserves thumb space both depend on this being the same value.
const DUAL_RANGE_THUMB_WIDTH_PIXELS = 14;

// Two standard deviations of the Gaussian scatter land on the footprint ellipse's rim, so the
// bulk of a tuft's blades cluster near its centre and thin out toward the edge.
const FOOTPRINT_RIM_SIGMAS = 2;

function require_element<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
}

const canvas = require_element<HTMLCanvasElement>("#flora");
const context = canvas.getContext("2d")!;
const panel = require_element<HTMLElement>("#panel");

let view_width = 0;
let view_height = 0;
let seed = config.seed;
let sprites: Sprite[] = [];

// Every bound control registers a function here that re-reads its value from config; applying a
// style calls them all so the panel snaps to the new preset.
const control_reloaders: Array<() => void> = [];

/** Seeded mulberry32 generator; same routine the project's visuals use, so a seed
 *  reproduces a scene exactly. */
function create_rng(seed_value: number): Rng {
  let state = seed_value >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function random_between(rng: Rng, minimum: number, maximum: number): number {
  return minimum + (maximum - minimum) * rng();
}

function random_int(rng: Rng, minimum: number, maximum: number): number {
  return minimum + Math.floor(rng() * (maximum - minimum + 1));
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

/** One draw from a standard normal distribution via the Box–Muller transform, so a tuft's
 *  blades can be scattered densest at its centre. Consumes two of the seeded RNG's uniforms,
 *  keeping a seed reproducible. */
function standard_normal(rng: Rng): number {
  const uniform_radius = Math.max(rng(), Number.EPSILON);
  const uniform_angle = rng();
  return Math.sqrt(-2 * Math.log(uniform_radius)) * Math.cos(2 * Math.PI * uniform_angle);
}

/** Walks a closed hill <path> from its start and collects the crest (the top edge) as an
 *  x-sorted polyline in the SVG's 0..100 space, stopping once the outline reaches the
 *  right edge and turns downward. This makes each hill's <path> the single source of
 *  truth for both its drawn shape and the line the grass roots on. */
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

const near_crest = sample_crest_polyline(require_element<SVGPathElement>("#hill_near"));
const far_crest = sample_crest_polyline(require_element<SVGPathElement>("#hill_far"));

/** Height of a crest at a given horizontal position, both in the SVG's 0..100 space. */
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

function near_crest_y(x_pixels: number): number {
  return (crest_height_at(near_crest, (x_pixels / view_width) * 100) / 100) * view_height;
}

function far_crest_y(x_pixels: number): number {
  return (crest_height_at(far_crest, (x_pixels / view_width) * 100) / 100) * view_height;
}

const blade_gradient_cache = new Map<string, CanvasGradient>();

function quantize(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** A base → tip colour gradient for one blade. Colours are quantized to coarse steps and
 *  the gradient is cached per resulting colour, so a field of thousands of blades reuses a
 *  few dozen gradient objects instead of allocating one each. The gradient lives in a
 *  normalized 0..-1 space; draw_blade scales it onto each blade's real height. */
function blade_gradient(rng: Rng, depth: number, far: boolean): CanvasGradient {
  const hue = quantize(96 + random_between(rng, -8, 14), 3);
  const saturation = far
    ? quantize(32 + random_between(rng, -6, 8), 3)
    : quantize(52 + random_between(rng, -10, 14), 3);
  const base_light = far ? 47 : quantize(27 - depth * 3 + random_between(rng, -4, 5), 2);
  let tip_light = base_light + (far ? 10 : quantize(15 + random_between(rng, 0, 10), 2));
  if (!far && rng() < 0.12) {
    tip_light += 12;
  }
  const key = `${hue}|${saturation}|${base_light}|${tip_light}`;
  let gradient = blade_gradient_cache.get(key);
  if (!gradient) {
    gradient = context.createLinearGradient(0, 0, 0, -1);
    gradient.addColorStop(0, `hsl(${hue}, ${saturation}%, ${base_light}%)`);
    gradient.addColorStop(1, `hsl(${hue}, ${saturation}%, ${tip_light}%)`);
    blade_gradient_cache.set(key, gradient);
  }
  return gradient;
}

/** A single tapered blade: two quadratic curves from the base corners to the tip, bent
 *  sideways by `bend` and leaning its tip by `lean`. Drawn in a local space whose y runs
 *  0 → -1 and is then scaled to the blade's height, so every blade of a colour can share
 *  one cached gradient rather than allocating its own. */
function draw_blade(blade: Blade): void {
  const { root_x, root_y, height, base_width, lean, bend, gradient } = blade;
  const control_x = lean * 0.5 + bend;
  const half = base_width / 2;

  context.save();
  context.translate(root_x, root_y);
  context.scale(1, height);
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(-half, 0);
  context.quadraticCurveTo(control_x - half * 0.5, -0.55, lean, -1);
  context.quadraticCurveTo(control_x + half * 0.5, -0.55, half, 0);
  context.closePath();
  context.fill();
  context.restore();
}

function make_blade(rng: Rng, root_x: number, root_y: number, spec: Blade_spec, depth: number, far: boolean): Blade {
  const height =
    random_between(rng, spec.height_min_fraction, spec.height_max_fraction) * view_height * config.grass_height_scale;
  return {
    root_x,
    root_y,
    height,
    base_width: spec.base_width_fraction * view_height,
    lean: random_between(rng, -0.35, 0.35) * height,
    bend: random_between(rng, -0.18, 0.18) * height,
    gradient: blade_gradient(rng, depth, far),
  };
}

function make_fringe(rng: Rng, spec: Fringe_spec, crest_y_at: (x_pixels: number) => number, far: boolean): Sprite[] {
  const blades: Sprite[] = [];
  for (let x = -spec.jitter_pixels; x <= view_width + spec.jitter_pixels; x += spec.spacing_pixels) {
    const root_x = x + random_between(rng, -spec.jitter_pixels, spec.jitter_pixels);
    const root_y = crest_y_at(root_x);
    if (far) {
      const clearance = (spec.clearance_fraction ?? 0) * view_height;
      if (root_y > near_crest_y(root_x) - clearance) {
        continue;
      }
    }
    const blade = make_blade(rng, root_x, root_y, spec, 0, far);
    blades.push({ root_y, draw: () => draw_blade(blade) });
  }
  return blades;
}

function make_field_tufts(rng: Rng): Sprite[] {
  const spec = config.field;
  const tufts: Sprite[] = [];
  for (let index = 0; index < spec.tuft_count; index += 1) {
    const root_x = random_between(rng, 0, view_width);
    const crest = near_crest_y(root_x);
    const depth = Math.pow(rng(), 1 / spec.foreground_bias);
    const root_y = crest + depth * (view_height - crest);
    const scale = spec.near_scale + depth * (spec.far_scale - spec.near_scale);

    const horizontal_radius =
      random_between(rng, spec.footprint_min_fraction, spec.footprint_max_fraction) * view_height * scale;
    const vertical_radius = horizontal_radius * spec.footprint_roundness;

    const blades: Blade[] = [];
    const count = random_int(rng, spec.blades_per_tuft_min, spec.blades_per_tuft_max);
    for (let step = 0; step < count; step += 1) {
      // Gaussian offset within the footprint ellipse, clamped to its rim so a rare long tail
      // can't fling a blade far outside the clump.
      let unit_x = standard_normal(rng) / FOOTPRINT_RIM_SIGMAS;
      let unit_y = standard_normal(rng) / FOOTPRINT_RIM_SIGMAS;
      const unit_radius = Math.hypot(unit_x, unit_y);
      if (unit_radius > 1) {
        unit_x /= unit_radius;
        unit_y /= unit_radius;
      }
      const base_x = root_x + unit_x * horizontal_radius;
      // Grass roots on the ground, so tuck any blade whose offset lifted its base above the near
      // crest back down onto the crest at that blade's own x — no blades left hanging over the horizon.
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
    tufts.push({
      root_y,
      draw: () => {
        for (const blade of blades) {
          draw_blade(blade);
        }
      },
    });
  }
  return tufts;
}

function draw_flower(flower: Flower_render): void {
  context.strokeStyle = flower.stem_color;
  context.lineWidth = flower.stem_width;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(flower.root_x, flower.root_y);
  context.quadraticCurveTo(flower.stem_control_x, flower.stem_control_y, flower.bloom_x, flower.bloom_y);
  context.stroke();

  if (flower.leaf) {
    context.save();
    context.translate(flower.leaf_x, flower.leaf_y);
    context.rotate(flower.leaf_angle);
    context.fillStyle = flower.leaf_color;
    context.beginPath();
    context.ellipse(flower.leaf_length, 0, flower.leaf_length, flower.leaf_width, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  context.fillStyle = flower.petal_color;
  for (let index = 0; index < flower.petals; index += 1) {
    context.save();
    context.translate(flower.bloom_x, flower.bloom_y);
    context.rotate(flower.phase + (index * Math.PI * 2) / flower.petals);
    context.beginPath();
    context.ellipse(flower.petal_length * 0.95, 0, flower.petal_length, flower.petal_width, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  context.fillStyle = flower.center_color;
  context.beginPath();
  context.arc(flower.bloom_x, flower.bloom_y, flower.center_radius, 0, Math.PI * 2);
  context.fill();
}

/** Converts a `#rrggbb` string into HSL, so a flower's palette colour can be jittered in a
 *  perceptual space rather than as raw channel bytes. */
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
 *  palette swatch don't read as a single flat fill. Returns a canvas-ready `hsl()` string. */
function nudge_flower_color(rng: Rng, hex: string, jitter: Color_jitter): string {
  const base = hex_to_hsl(hex);
  const hue = (base.hue + random_between(rng, -jitter.hue_degrees, jitter.hue_degrees) + 360) % 360;
  const saturation = Math.min(100, Math.max(0, base.saturation + random_between(rng, -jitter.saturation_percent, jitter.saturation_percent)));
  const lightness = Math.min(100, Math.max(0, base.lightness + random_between(rng, -jitter.lightness_percent, jitter.lightness_percent)));
  return `hsl(${hue.toFixed(1)}, ${saturation.toFixed(1)}%, ${lightness.toFixed(1)}%)`;
}

function make_flowers(rng: Rng): Sprite[] {
  const spec = config.flowers;
  const flowers: Sprite[] = [];
  for (let index = 0; index < spec.count; index += 1) {
    const overflow = view_width * spec.spawn_overflow_fraction;
    const root_x = random_between(rng, -overflow, view_width + overflow);
    const crest = near_crest_y(root_x);
    const depth = Math.pow(rng(), 1 / spec.foreground_bias);
    const root_y = crest + depth * (view_height - crest);
    const scale = spec.near_scale + depth * (spec.far_scale - spec.near_scale);

    const stem_height =
      random_between(rng, spec.stem_height_min_fraction, spec.stem_height_max_fraction) *
      view_height *
      scale *
      spec.size_scale;
    const lean = random_between(rng, -0.18, 0.18) * stem_height;
    const bloom_x = root_x + lean;
    const bloom_y = root_y - stem_height;
    const swatch = pick(rng, flower_palette);
    const petal_color = nudge_flower_color(rng, swatch.petal, spec.color_jitter);
    const center_color = nudge_flower_color(rng, swatch.center, spec.color_jitter);
    const petal_length = stem_height * random_between(rng, 0.24, 0.32);

    const has_leaf = rng() < spec.leaf_probability;
    const leaf_along = random_between(rng, 0.35, 0.6);

    flowers.push({
      root_y,
      draw: () =>
        draw_flower({
          root_x,
          root_y,
          bloom_x,
          bloom_y,
          stem_control_x: root_x + lean * 0.4,
          stem_control_y: root_y - stem_height * 0.55,
          stem_color: "#3f7d2a",
          stem_width: Math.max(1, stem_height * 0.03),
          phase: random_between(rng, 0, Math.PI * 2),
          petals: swatch.petals,
          petal_color,
          center_color,
          petal_length,
          petal_width: petal_length * random_between(rng, 0.42, 0.56),
          center_radius: petal_length * random_between(rng, 0.5, 0.66),
          leaf: has_leaf,
          leaf_x: root_x + lean * leaf_along,
          leaf_y: root_y - stem_height * leaf_along,
          leaf_angle: (rng() < 0.5 ? -1 : 1) * random_between(rng, 0.4, 0.9),
          leaf_length: stem_height * 0.16,
          leaf_width: stem_height * 0.06,
          leaf_color: "#4c8a26",
        }),
    });
  }
  return flowers;
}

/** Builds every sprite for the current viewport and orders them back-to-front, so
 *  foreground grass and flowers correctly overlap the ones behind them. */
function build_sprites(rng: Rng): Sprite[] {
  const all: Sprite[] = [];
  if (config.far_fringe.enabled) {
    all.push(...make_fringe(rng, config.far_fringe, far_crest_y, true));
  }
  if (config.near_fringe.enabled) {
    all.push(...make_fringe(rng, config.near_fringe, near_crest_y, false));
  }
  all.push(...make_field_tufts(rng));
  all.push(...make_flowers(rng));
  all.sort((first, second) => first.root_y - second.root_y);
  return all;
}

function resize_canvas(): void {
  const device_pixel_ratio = window.devicePixelRatio || 1;
  view_width = window.innerWidth;
  view_height = window.innerHeight;
  canvas.width = Math.round(view_width * device_pixel_ratio);
  canvas.height = Math.round(view_height * device_pixel_ratio);
  canvas.style.width = `${view_width}px`;
  canvas.style.height = `${view_height}px`;
  context.setTransform(device_pixel_ratio, 0, 0, device_pixel_ratio, 0, 0);
}

function render(): void {
  context.clearRect(0, 0, view_width, view_height);
  for (const sprite of sprites) {
    sprite.draw();
  }
}

function rebuild(): void {
  sprites = build_sprites(create_rng(seed));
  render();
}

function regenerate(): void {
  resize_canvas();
  rebuild();
}

// Slider drags fire many events per second; a rAF gate collapses each burst into one
// rebuild so tuning stays smooth even at high tuft counts.
let regenerate_scheduled = false;
function schedule_regenerate(): void {
  if (regenerate_scheduled) {
    return;
  }
  regenerate_scheduled = true;
  requestAnimationFrame(() => {
    regenerate_scheduled = false;
    regenerate();
  });
}

function bind_slider(id: string, read: () => number, write: (value: number) => void, format: (value: number) => string): void {
  const input = require_element<HTMLInputElement>(`#${id}`);
  const value_label = require_element<HTMLElement>(`#${id}_value`);
  const sync = (): void => {
    input.value = String(read());
    value_label.textContent = format(read());
  };
  sync();
  control_reloaders.push(sync);
  input.addEventListener("input", () => {
    const value = Number(input.value);
    write(value);
    value_label.textContent = format(value);
    schedule_regenerate();
  });
}

function bind_dual_range(
  id: string,
  read_min: () => number,
  read_max: () => number,
  write_min: (value: number) => void,
  write_max: (value: number) => void,
  format: (min_value: number, max_value: number) => string,
): void {
  const min_input = require_element<HTMLInputElement>(`#${id}_min`);
  const max_input = require_element<HTMLInputElement>(`#${id}_max`);
  const value_label = require_element<HTMLElement>(`#${id}_value`);
  const dual_range = combine_into_dual_range_input(min_input, max_input, DUAL_RANGE_THUMB_WIDTH_PIXELS);
  const sync = (): void => {
    dual_range.set_values(read_min(), read_max());
    value_label.textContent = format(read_min(), read_max());
  };
  sync();
  control_reloaders.push(sync);

  const on_input = (): void => {
    const min_value = Number(min_input.value);
    const max_value = Number(max_input.value);
    write_min(min_value);
    write_max(max_value);
    value_label.textContent = format(min_value, max_value);
    schedule_regenerate();
  };
  min_input.addEventListener("input", on_input);
  max_input.addEventListener("input", on_input);
}

function bind_checkbox(id: string, read: () => boolean, write: (value: boolean) => void): void {
  const input = require_element<HTMLInputElement>(`#${id}`);
  const sync = (): void => {
    input.checked = read();
  };
  sync();
  control_reloaders.push(sync);
  input.addEventListener("change", () => {
    write(input.checked);
    schedule_regenerate();
  });
}

bind_checkbox("near_fringe_enabled", () => config.near_fringe.enabled, (value) => (config.near_fringe.enabled = value));
bind_checkbox("far_fringe_enabled", () => config.far_fringe.enabled, (value) => (config.far_fringe.enabled = value));
bind_slider("field_tuft_count", () => config.field.tuft_count, (value) => (config.field.tuft_count = value), (value) => String(Math.round(value)));
bind_dual_range(
  "blades_per_tuft",
  () => config.field.blades_per_tuft_min,
  () => config.field.blades_per_tuft_max,
  (value) => (config.field.blades_per_tuft_min = value),
  (value) => (config.field.blades_per_tuft_max = value),
  (min_value, max_value) => `${min_value}–${max_value}`,
);
bind_slider("grass_height_scale", () => config.grass_height_scale, (value) => (config.grass_height_scale = value), (value) => `${value.toFixed(2)}×`);
bind_dual_range(
  "tuft_footprint",
  () => config.field.footprint_min_fraction,
  () => config.field.footprint_max_fraction,
  (value) => (config.field.footprint_min_fraction = value),
  (value) => (config.field.footprint_max_fraction = value),
  (min_value, max_value) => `${(min_value * 100).toFixed(1)}–${(max_value * 100).toFixed(1)}%`,
);
bind_slider("footprint_roundness", () => config.field.footprint_roundness, (value) => (config.field.footprint_roundness = value), (value) => value.toFixed(2));
bind_checkbox("depth_scales_whole_blade", () => config.field.depth_scales_whole_blade, (value) => (config.field.depth_scales_whole_blade = value));
bind_slider("flowers_count", () => config.flowers.count, (value) => (config.flowers.count = value), (value) => String(Math.round(value)));
bind_slider("flowers_size_scale", () => config.flowers.size_scale, (value) => (config.flowers.size_scale = value), (value) => `${value.toFixed(2)}×`);
bind_slider("color_jitter_hue", () => config.flowers.color_jitter.hue_degrees, (value) => (config.flowers.color_jitter.hue_degrees = value), (value) => `±${Math.round(value)}°`);
bind_slider("color_jitter_saturation", () => config.flowers.color_jitter.saturation_percent, (value) => (config.flowers.color_jitter.saturation_percent = value), (value) => `±${Math.round(value)}%`);
bind_slider("color_jitter_lightness", () => config.flowers.color_jitter.lightness_percent, (value) => (config.flowers.color_jitter.lightness_percent = value), (value) => `±${Math.round(value)}%`);

/** Swaps the whole look to a preset: clones it into the live config, re-syncs every control from
 *  the new values, and rebuilds. The seed is left untouched, so the same hill re-lays under the
 *  new style rather than rerolling to a fresh scene. */
function apply_style(style: Flora_style): void {
  const fresh = clone_style(style);
  config.grass_height_scale = fresh.grass_height_scale;
  config.near_fringe = fresh.near_fringe;
  config.far_fringe = fresh.far_fringe;
  config.field = fresh.field;
  config.flowers = fresh.flowers;
  for (const reload of control_reloaders) {
    reload();
  }
  rebuild();
}

const style_select = require_element<HTMLSelectElement>("#flora_style");
flora_styles.forEach((style, index) => {
  const option = document.createElement("option");
  option.value = String(index);
  option.textContent = style.name;
  style_select.append(option);
});
style_select.value = "0";
style_select.addEventListener("change", () => {
  apply_style(flora_styles[Number(style_select.value)]);
});

require_element<HTMLButtonElement>("#reroll").addEventListener("click", () => {
  seed = Math.floor(Math.random() * 0xffffffff);
  regenerate();
});

const growth = config.animation;
const grow_toggle = require_element<HTMLButtonElement>("#grow_toggle");
let growth_running = false;
let growth_elapsed_seconds = 0;
let growth_last_timestamp = 0;
let growth_since_update = 0;

function reflect_slider(id: string, value: number): void {
  require_element<HTMLInputElement>(`#${id}`).value = String(value);
  require_element<HTMLElement>(`#${id}_value`).textContent = `${value.toFixed(2)}×`;
}

/** Derives the grass and flower scales from the elapsed growth time and redraws. Grass
 *  rises at a constant rate; flowers stay closed until the grass passes its start
 *  threshold, then open more slowly. Returns true once both have reached their maximum. */
function apply_growth(): boolean {
  const grass_rate = growth.grass.ramp_scale / growth.grass.ramp_seconds;
  const grass_scale = Math.min(growth.grass.max_scale, grass_rate * growth_elapsed_seconds);

  const flower_start_seconds = growth.flowers.start_at_grass_scale / grass_rate;
  const flower_rate = growth.flowers.max_scale / growth.flowers.grow_seconds;
  const flower_scale =
    growth_elapsed_seconds <= flower_start_seconds
      ? 0
      : Math.min(growth.flowers.max_scale, flower_rate * (growth_elapsed_seconds - flower_start_seconds));

  config.grass_height_scale = grass_scale;
  config.flowers.size_scale = flower_scale;
  reflect_slider("grass_height_scale", grass_scale);
  reflect_slider("flowers_size_scale", flower_scale);
  rebuild();

  return grass_scale >= growth.grass.max_scale && flower_scale >= growth.flowers.max_scale;
}

function growth_frame(timestamp: number): void {
  if (!growth_running) {
    return;
  }
  const delta = growth_last_timestamp ? (timestamp - growth_last_timestamp) / 1000 : 0;
  growth_last_timestamp = timestamp;
  growth_elapsed_seconds += delta;
  growth_since_update += delta;

  if (growth_since_update >= growth.update_interval_seconds) {
    growth_since_update = 0;
    if (apply_growth()) {
      growth_running = false;
      grow_toggle.textContent = "Grow";
      return;
    }
  }
  requestAnimationFrame(growth_frame);
}

grow_toggle.addEventListener("click", () => {
  growth_running = !growth_running;
  grow_toggle.textContent = growth_running ? "Pause" : "Grow";
  if (growth_running) {
    // A fresh timestamp baseline (delta 0) so a long pause never jumps the timeline,
    // and a full interval so the first frame applies growth immediately.
    growth_last_timestamp = 0;
    growth_since_update = growth.update_interval_seconds;
    requestAnimationFrame(growth_frame);
  }
});

require_element<HTMLButtonElement>("#grow_reset").addEventListener("click", () => {
  growth_running = false;
  growth_elapsed_seconds = 0;
  growth_since_update = 0;
  grow_toggle.textContent = "Grow";
  apply_growth();
});

let resize_scheduled = false;
window.addEventListener("resize", () => {
  if (resize_scheduled) {
    return;
  }
  resize_scheduled = true;
  requestAnimationFrame(() => {
    resize_scheduled = false;
    regenerate();
  });
});

canvas.addEventListener("click", () => {
  seed = Math.floor(Math.random() * 0xffffffff);
  regenerate();
});

document.addEventListener("keydown", (event) => {
  if ((event.key === "g" || event.key === "G") && !event.ctrlKey && !event.metaKey && !event.altKey) {
    panel.style.display = panel.style.display === "none" ? "" : "none";
  }
});

regenerate();
