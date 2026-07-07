import type { Blade_colors, Blade_record, Flower_record } from "./meadow_paint_protocol";
import { random_between, type Rng } from "./seeded_random";

/** A 2D context from either a document canvas or an OffscreenCanvas: the same flora draws onto
 *  the paint worker's transferred canvas and the thumbnail's offscreen capture alike. */
export type Flora_canvas_context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Color_jitter {
  hue_degrees: number;
  saturation_percent: number;
  lightness_percent: number;
}

export const flower_palette = [
  { petal: "#ffffff", center: "#ffce3d", petals: 8 },
  { petal: "#ffffff", center: "#ffce3d", petals: 8 },
  { petal: "#ffd23f", center: "#e8892b", petals: 6 },
  { petal: "#ff8fb3", center: "#ffe66d", petals: 6 },
  { petal: "#e8503a", center: "#3a2b1a", petals: 5 },
  { petal: "#6f93e6", center: "#33407a", petals: 6 },
  { petal: "#b98ce0", center: "#ffce3d", petals: 6 },
];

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
export function nudge_flower_color(rng: Rng, hex: string, jitter: Color_jitter): string {
  const base = hex_to_hsl(hex);
  const hue = (base.hue + random_between(rng, -jitter.hue_degrees, jitter.hue_degrees) + 360) % 360;
  const saturation = Math.min(100, Math.max(0, base.saturation + random_between(rng, -jitter.saturation_percent, jitter.saturation_percent)));
  const lightness = Math.min(100, Math.max(0, base.lightness + random_between(rng, -jitter.lightness_percent, jitter.lightness_percent)));
  return `hsl(${hue.toFixed(1)}, ${saturation.toFixed(1)}%, ${lightness.toFixed(1)}%)`;
}

function quantize(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** The base → tip colours for one blade, quantized to coarse steps so a field of thousands of
 *  blades resolves to a few dozen distinct colour keys — the paint worker caches one gradient
 *  per key. */
export function blade_colors(rng: Rng, depth: number, far: boolean): Blade_colors {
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

/** Resolves a blade's base → tip gradient from the caller's cache, keyed by its quantized colour
 *  numbers so a field of thousands of blades reuses a few dozen entries. The gradient lives in a
 *  normalized 0..-1 space; draw_blade scales it onto the blade's real height. */
function blade_gradient(
  context: Flora_canvas_context,
  blade: Blade_record,
  gradient_cache: Map<string, CanvasGradient>,
): CanvasGradient {
  const key = `${blade.hue}|${blade.saturation}|${blade.base_light}|${blade.tip_light}`;
  let gradient = gradient_cache.get(key);
  if (!gradient) {
    gradient = context.createLinearGradient(0, 0, 0, -1);
    gradient.addColorStop(0, `hsl(${blade.hue}, ${blade.saturation}%, ${blade.base_light}%)`);
    gradient.addColorStop(1, `hsl(${blade.hue}, ${blade.saturation}%, ${blade.tip_light}%)`);
    gradient_cache.set(key, gradient);
  }
  return gradient;
}

/** Draws one blade at the given growth scale. The caller owns the gradient cache — the paint
 *  worker keeps one for the whole scene, a thumbnail one per capture. */
export function draw_blade(
  context: Flora_canvas_context,
  blade: Blade_record,
  grass_scale: number,
  gradient_cache: Map<string, CanvasGradient>,
): void {
  const { root_x, root_y, base_width } = blade;
  const height = blade.height * grass_scale;
  const lean = blade.lean * grass_scale;
  const bend = blade.bend * grass_scale;
  const control_x = lean * 0.5 + bend;
  const half = base_width / 2;

  context.save();
  context.translate(root_x, root_y);
  context.scale(1, height);
  context.fillStyle = blade_gradient(context, blade, gradient_cache);
  context.beginPath();
  context.moveTo(-half, 0);
  context.quadraticCurveTo(control_x - half * 0.5, -0.55, lean, -1);
  context.quadraticCurveTo(control_x + half * 0.5, -0.55, half, 0);
  context.closePath();
  context.fill();
  context.restore();
}

/** Draws one flower at the given growth scale. Colours ride on the record, so no cache is needed. */
export function draw_flower(
  context: Flora_canvas_context,
  flower: Flower_record,
  flower_scale: number,
): void {
  const stem_height = flower.stem_height * flower_scale;
  const lean = flower.lean * flower_scale;
  const { root_x, root_y } = flower;
  const bloom_x = root_x + lean;
  const bloom_y = root_y - stem_height;
  const petal_length = stem_height * flower.petal_length_ratio;
  const petal_width = petal_length * flower.petal_width_ratio;
  const center_radius = petal_length * flower.center_radius_ratio;

  context.strokeStyle = "#3f7d2a";
  context.lineWidth = Math.max(1, stem_height * 0.03);
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(root_x, root_y);
  context.quadraticCurveTo(root_x + lean * 0.4, root_y - stem_height * 0.55, bloom_x, bloom_y);
  context.stroke();

  if (flower.leaf) {
    const leaf_length = stem_height * 0.16;
    const leaf_width = stem_height * 0.06;
    context.save();
    context.translate(root_x + lean * flower.leaf_along, root_y - stem_height * flower.leaf_along);
    context.rotate(flower.leaf_angle);
    context.fillStyle = "#4c8a26";
    context.beginPath();
    context.ellipse(leaf_length, 0, leaf_length, leaf_width, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  context.fillStyle = flower.petal_color;
  for (let index = 0; index < flower.petals; index += 1) {
    context.save();
    context.translate(bloom_x, bloom_y);
    context.rotate(flower.phase + (index * Math.PI * 2) / flower.petals);
    context.beginPath();
    context.ellipse(petal_length * 0.95, 0, petal_length, petal_width, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  context.fillStyle = flower.center_color;
  context.beginPath();
  context.arc(bloom_x, bloom_y, center_radius, 0, Math.PI * 2);
  context.fill();
}
