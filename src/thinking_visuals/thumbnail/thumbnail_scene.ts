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
import { pick, random_between, type Rng } from "../visuals/seeded_random";
import type { Thumbnail_cloud_params, Thumbnail_meadow_params } from "./thumbnail_params";

/** The scaffolding both cloud emblems share: the worlds' daylight sky, the cloud layout, and a
 *  strip of meadow. The cloud drawing itself is what each world does for itself. */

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

/** One drawn cloud's centre and per-cloud scale, so the count and scale range read at a glance. */
export interface Cloud_placement {
  center_x: number;
  center_y: number;
  scale: number;
}

const cloud_band_top_fraction = 0.1;
const cloud_band_bottom_fraction = 0.42;
const cloud_horizontal_margin_fraction = 0.18;

/** Scatters the style's cloud count across the sky band, each cloud taking a scale from the
 *  range, ordered back-to-front so lower clouds overlap the ones behind. */
export function place_clouds(rng: Rng, cloud: Thumbnail_cloud_params, size: number): Cloud_placement[] {
  const margin = size * cloud_horizontal_margin_fraction;
  const band_top = size * cloud_band_top_fraction;
  const band_bottom = size * cloud_band_bottom_fraction;
  const placements: Cloud_placement[] = [];
  for (let index = 0; index < cloud.count; index += 1) {
    const along = cloud.count === 1 ? 0.5 : index / (cloud.count - 1);
    placements.push({
      center_x: margin + along * (size - 2 * margin) + random_between(rng, -size * 0.05, size * 0.05),
      center_y: random_between(rng, band_top, band_bottom),
      scale: random_between(rng, cloud.scale_min, cloud.scale_max),
    });
  }
  placements.sort((first, second) => first.center_y - second.center_y);
  return placements;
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

/** A sparse row of short blades along a crest, standing in for the meadow's fringe. */
function paint_fringe(
  context: Flora_canvas_context,
  crest_y: number,
  far: boolean,
  size: number,
  rng: Rng,
  gradient_cache: Map<string, CanvasGradient>,
): void {
  const spacing = size * 0.075;
  for (let x = spacing * 0.5; x < size; x += spacing) {
    const root_x = x + random_between(rng, -spacing * 0.4, spacing * 0.4);
    const height = random_between(rng, size * 0.02, size * 0.04);
    draw_blade(
      context,
      {
        root_x,
        root_y: crest_y,
        height,
        base_width: size * 0.008,
        lean: random_between(rng, -0.3, 0.3) * height,
        bend: random_between(rng, -0.15, 0.15) * height,
        ...blade_colors(rng, 0, far),
      },
      1,
      gradient_cache,
    );
  }
}

/** A few blades clustered into one tuft, coloured with the meadow's own blade palette and sized
 *  by the style's grass height. */
function make_thumbnail_tuft(
  rng: Rng,
  root_x: number,
  root_y: number,
  height_min: number,
  height_max: number,
  size: number,
): Blade_record[] {
  const blades: Blade_record[] = [];
  const count = 5;
  const spread = size * 0.03;
  for (let index = 0; index < count; index += 1) {
    const blade_x = root_x + random_between(rng, -spread, spread);
    const blade_y = root_y + random_between(rng, -spread * 0.4, spread * 0.4);
    const height = random_between(rng, height_min, height_max);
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

/** One flower, built from the meadow's ratios and palette so the emblem's blooms read as the real
 *  ones; the style's jitter, stem size, and leaf chance carry its character. */
function make_thumbnail_flower(
  rng: Rng,
  root_x: number,
  root_y: number,
  jitter: Color_jitter,
  leaf_probability: number,
  stem_min: number,
  stem_max: number,
): Flower_record {
  const stem_height = random_between(rng, stem_min, stem_max);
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
    leaf: rng() < leaf_probability,
    leaf_along: random_between(rng, 0.35, 0.6),
    leaf_angle: (rng() < 0.5 ? -1 : 1) * random_between(rng, 0.4, 0.9),
  };
}

/** The far and near hills with the style's fringes, tufts, and flowers — densities, sizes, and
 *  colour spread all taken from the thumbnail meadow params. */
export function paint_meadow_strip(
  context: Flora_canvas_context,
  meadow: Thumbnail_meadow_params,
  rng: Rng,
  size: number,
): void {
  const near_crest = size * 0.7;
  const far_crest = near_crest - size * 0.06;
  paint_hill(context, size, far_crest, size * 0.03, "#9cbb72", "#6f9a4e");
  paint_hill(context, size, near_crest, size * 0.04, "#86c23a", "#4c8a26");

  const gradient_cache = new Map<string, CanvasGradient>();
  if (meadow.far_fringe) paint_fringe(context, far_crest, true, size, rng, gradient_cache);
  if (meadow.near_fringe) paint_fringe(context, near_crest, false, size, rng, gradient_cache);

  for (let index = 0; index < meadow.tuft_count; index += 1) {
    const root_x = ((index + 0.5) / meadow.tuft_count) * size + random_between(rng, -size * 0.06, size * 0.06);
    const root_y = near_crest + random_between(rng, 0, size * 0.12);
    for (const blade of make_thumbnail_tuft(rng, root_x, root_y, meadow.blade_height_min, meadow.blade_height_max, size)) {
      draw_blade(context, blade, 1, gradient_cache);
    }
  }

  const flowers: Flower_record[] = [];
  for (let index = 0; index < meadow.flower_count; index += 1) {
    const root_x = ((index + 0.5) / meadow.flower_count) * size + random_between(rng, -size * 0.06, size * 0.06);
    const root_y = near_crest + size * 0.04 + random_between(rng, 0, size * 0.2);
    flowers.push(
      make_thumbnail_flower(rng, root_x, root_y, meadow.color_jitter, meadow.leaf_probability, meadow.flower_stem_min, meadow.flower_stem_max),
    );
  }
  // Back-to-front, so a nearer (lower) bloom overlaps those behind it.
  flowers.sort((first, second) => first.root_y - second.root_y);
  for (const flower of flowers) {
    draw_flower(context, flower, 1);
  }
}
