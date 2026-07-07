import type { Blade_record, Flower_record } from "../visuals/meadow_paint_protocol";
import {
  blade_colors,
  draw_blade,
  draw_flower,
  flower_palette,
  nudge_flower_color,
  type Color_jitter,
  type Flora_canvas_context,
} from "../visuals/meadow_flora";
import type { Meadow_settings } from "../visuals/meadow";
import { pick, random_between, type Rng } from "../visuals/seeded_random";

/** The scaffolding both cloud emblems share: the worlds' daylight sky and a strip of meadow. The
 *  cloud between them is what each world paints for itself. */

/** Adds one circle as its own subpath, so several circles fill in a single operation — a canvas
 *  filter then applies to the merged shape rather than to each circle separately, which is what
 *  lets goo melt the puffs and turbulence displace them coherently. */
export function add_circle_subpath(
  context: Flora_canvas_context,
  x: number,
  y: number,
  radius: number,
): void {
  context.moveTo(x + radius, y);
  context.arc(x, y, radius, 0, Math.PI * 2);
}

/** The daylight sky the cloud worlds carry on their host background, matched here so the emblem
 *  reads as the same scene. */
export function paint_sky(context: Flora_canvas_context, size: number): void {
  const sky = context.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, "#2f74cf");
  sky.addColorStop(0.26, "#4189d8");
  sky.addColorStop(0.5, "#66a7e6");
  sky.addColorStop(0.74, "#a2ccef");
  sky.addColorStop(1, "#d6e9f6");
  context.fillStyle = sky;
  context.fillRect(0, 0, size, size);

  const glow = context.createRadialGradient(size * 0.4, size * 0.74, 0, size * 0.4, size * 0.74, size * 0.75);
  glow.addColorStop(0, "rgba(255, 253, 244, 0.55)");
  glow.addColorStop(1, "rgba(255, 253, 244, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, size, size);
}

function paint_hill(
  context: Flora_canvas_context,
  size: number,
  crest_y: number,
  dip: number,
  top_color: string,
  bottom_color: string,
): void {
  const gradient = context.createLinearGradient(0, crest_y - dip, 0, size);
  gradient.addColorStop(0, top_color);
  gradient.addColorStop(1, bottom_color);
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(0, crest_y + dip);
  context.quadraticCurveTo(size * 0.5, crest_y - dip, size, crest_y + dip * 0.5);
  context.lineTo(size, size);
  context.lineTo(0, size);
  context.closePath();
  context.fill();
}

/** A few blades clustered into one tuft, coloured with the meadow's own blade palette. */
function make_thumbnail_tuft(rng: Rng, root_x: number, root_y: number, size: number): Blade_record[] {
  const blades: Blade_record[] = [];
  const count = 5;
  const spread = size * 0.03;
  for (let index = 0; index < count; index += 1) {
    const blade_x = root_x + random_between(rng, -spread, spread);
    const blade_y = root_y + random_between(rng, -spread * 0.4, spread * 0.4);
    const height = random_between(rng, size * 0.06, size * 0.12);
    blades.push({
      root_x: blade_x,
      root_y: blade_y,
      height,
      base_width: random_between(rng, size * 0.008, size * 0.014),
      lean: random_between(rng, -0.35, 0.35) * height,
      bend: random_between(rng, -0.18, 0.18) * height,
      ...blade_colors(rng, 0.3, false),
    });
  }
  blades.sort((first, second) => first.root_y - second.root_y);
  return blades;
}

/** One flower, built from the same ratios and palette the meadow uses, so the emblem's blooms
 *  read as the real ones; the style's colour jitter carries the look's character. */
function make_thumbnail_flower(
  rng: Rng,
  root_x: number,
  root_y: number,
  jitter: Color_jitter,
  size: number,
): Flower_record {
  const stem_height = random_between(rng, size * 0.09, size * 0.16);
  const swatch = pick(rng, flower_palette);
  return {
    root_x,
    root_y,
    stem_height,
    lean: random_between(rng, -0.18, 0.18) * stem_height,
    phase: random_between(rng, 0, Math.PI * 2),
    petals: swatch.petals,
    petal_color: nudge_flower_color(rng, swatch.petal, jitter),
    center_color: nudge_flower_color(rng, swatch.center, jitter),
    petal_length_ratio: random_between(rng, 0.24, 0.32),
    petal_width_ratio: random_between(rng, 0.42, 0.56),
    center_radius_ratio: random_between(rng, 0.5, 0.66),
    leaf: rng() < 0.5,
    leaf_along: random_between(rng, 0.35, 0.6),
    leaf_angle: (rng() < 0.5 ? -1 : 1) * random_between(rng, 0.4, 0.9),
  };
}

/** The far and near hills with a few tufts and a handful of flowers. The flowers draw the style's
 *  colour jitter, which is what separates the flora looks at a glance. */
export function paint_meadow_strip(
  context: Flora_canvas_context,
  settings: Meadow_settings,
  rng: Rng,
  size: number,
): void {
  const near_crest = size * 0.7;
  paint_hill(context, size, near_crest - size * 0.06, size * 0.03, "#9cbb72", "#6f9a4e");
  paint_hill(context, size, near_crest, size * 0.04, "#86c23a", "#4c8a26");

  const gradient_cache = new Map<string, CanvasGradient>();
  const tuft_count = 4;
  for (let index = 0; index < tuft_count; index += 1) {
    const root_x = ((index + 0.5) / tuft_count) * size + random_between(rng, -size * 0.06, size * 0.06);
    const root_y = near_crest + random_between(rng, 0, size * 0.12);
    for (const blade of make_thumbnail_tuft(rng, root_x, root_y, size)) {
      draw_blade(context, blade, 1, gradient_cache);
    }
  }

  const jitter: Color_jitter = {
    hue_degrees: settings.flowers_color_jitter_hue_degrees,
    saturation_percent: settings.flowers_color_jitter_saturation_percent,
    lightness_percent: settings.flowers_color_jitter_lightness_percent,
  };
  const flower_count = 6;
  const flowers: Flower_record[] = [];
  for (let index = 0; index < flower_count; index += 1) {
    const root_x = ((index + 0.5) / flower_count) * size + random_between(rng, -size * 0.06, size * 0.06);
    const root_y = near_crest + size * 0.04 + random_between(rng, 0, size * 0.2);
    flowers.push(make_thumbnail_flower(rng, root_x, root_y, jitter, size));
  }
  // Back-to-front, so a nearer (lower) bloom overlaps those behind it.
  flowers.sort((first, second) => first.root_y - second.root_y);
  for (const flower of flowers) {
    draw_flower(context, flower, 1);
  }
}
