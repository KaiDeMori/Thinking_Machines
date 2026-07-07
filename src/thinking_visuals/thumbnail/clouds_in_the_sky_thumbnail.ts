import type { Clouds_in_the_sky_settings } from "../visuals/clouds_in_the_sky";
import type { Flora_canvas_context } from "../visuals/meadow_flora";
import { random_between, type Rng } from "../visuals/seeded_random";
import { add_circle_subpath, paint_meadow_strip, paint_sky } from "./thumbnail_scene";
import {
  clouds_goo_filter_id,
  clouds_turbulence_filter_id,
  ensure_thumbnail_filters,
} from "./thumbnail_filters";

interface Puff {
  left: number;
  top: number;
  width: number;
  shade?: boolean;
}

// The cloud's puff layout, in per-cent of the cloud box, mirroring the world's own two silhouette
// generators — a tidy symmetric stack, or an organic asymmetric one.
const symmetric_puffs: Puff[] = [
  { left: 52, top: 70, width: 80, shade: true },
  { left: 26, top: 64, width: 46 },
  { left: 74, top: 64, width: 46 },
  { left: 50, top: 66, width: 64 },
  { left: 40, top: 48, width: 42 },
  { left: 63, top: 50, width: 40 },
];

function varied_puffs(rng: Rng): Puff[] {
  return [
    { left: random_between(rng, 48, 56), top: random_between(rng, 68, 73), width: random_between(rng, 74, 86), shade: true },
    { left: random_between(rng, 46, 54), top: random_between(rng, 63, 68), width: random_between(rng, 58, 70) },
    { left: random_between(rng, 20, 32), top: random_between(rng, 62, 70), width: random_between(rng, 40, 52) },
    { left: random_between(rng, 68, 80), top: random_between(rng, 62, 70), width: random_between(rng, 40, 52) },
    { left: random_between(rng, 34, 66), top: random_between(rng, 44, 56), width: random_between(rng, 30, 46) },
    { left: random_between(rng, 34, 66), top: random_between(rng, 44, 56), width: random_between(rng, 30, 46) },
  ];
}

/** The style's effect, mapped to a canvas filter: the real turbulence and goo SVG filters where
 *  they apply, otherwise the plain blur (crisp for cartoon at blur 0). */
function cloud_filter_value(settings: Clouds_in_the_sky_settings): string {
  if (settings.goo) return `url(#${clouds_goo_filter_id})`;
  if (settings.turbulence) return `url(#${clouds_turbulence_filter_id})`;
  const softness = Math.min(settings.blur_pixels, 12) * 0.22;
  return softness > 0 ? `blur(${softness.toFixed(2)}px)` : "none";
}

/** Fills the given puffs in one operation, so the active filter treats them as a single cloud. */
function fill_puffs(
  context: Flora_canvas_context,
  box_x: number,
  box_y: number,
  box_width: number,
  box_height: number,
  puffs: Puff[],
  color: string,
): void {
  if (puffs.length === 0) return;
  context.fillStyle = color;
  context.beginPath();
  for (const puff of puffs) {
    const center_x = box_x + (puff.left / 100) * box_width;
    const center_y = box_y + (puff.top / 100) * box_height;
    const radius = ((puff.width / 100) * box_width) / 2;
    add_circle_subpath(context, center_x, center_y, radius);
  }
  context.fill();
}

function paint_puff_cloud(
  context: Flora_canvas_context,
  settings: Clouds_in_the_sky_settings,
  rng: Rng,
  size: number,
): void {
  ensure_thumbnail_filters();
  const puffs = settings.silhouette === "varied" ? varied_puffs(rng) : symmetric_puffs;
  const box_width = size * 0.62;
  const box_height = box_width * (84 / 210);
  const box_x = size * 0.5 - box_width / 2;
  const box_y = size * 0.16;

  context.save();
  context.filter = cloud_filter_value(settings);
  fill_puffs(context, box_x, box_y, box_width, box_height, puffs.filter((puff) => puff.shade), "rgba(190, 208, 226, 0.5)");
  fill_puffs(context, box_x, box_y, box_width, box_height, puffs.filter((puff) => !puff.shade), "#ffffff");
  context.restore();
}

export function paint_clouds_in_the_sky_thumbnail(
  context: Flora_canvas_context,
  settings: object,
  rng: Rng,
  size: number,
): void {
  const cloud_settings = settings as Clouds_in_the_sky_settings;
  paint_sky(context, size);
  paint_puff_cloud(context, cloud_settings, rng, size);
  paint_meadow_strip(context, cloud_settings, rng, size);
}
