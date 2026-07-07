import type { Clouds_in_the_sky_settings } from "../visuals/clouds_in_the_sky";
import type { Flora_canvas_context } from "../visuals/meadow_flora";
import { random_between, type Rng } from "../visuals/seeded_random";
import {
  add_circle_subpath,
  paint_meadow_strip,
  paint_sky,
  place_clouds,
  type Cloud_placement,
} from "./thumbnail_scene";
import { filter_css } from "./thumbnail_filters";
import {
  clouds_cloud_box_width_fraction,
  clouds_thumbnail_params,
  type Clouds_thumbnail_params,
} from "./thumbnail_params";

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

/** Fills the given puffs in one operation, so the active filter treats them as a single cloud;
 *  each puff is nudged by the churn jitter, standing in for the scene's churn deformation. */
function fill_puffs(
  context: Flora_canvas_context,
  box_x: number,
  box_y: number,
  box_width: number,
  box_height: number,
  puffs: Puff[],
  color: string,
  churn_jitter: number,
  rng: Rng,
): void {
  if (puffs.length === 0) return;
  context.fillStyle = color;
  context.beginPath();
  for (const puff of puffs) {
    const center_x = box_x + (puff.left / 100) * box_width + random_between(rng, -churn_jitter, churn_jitter);
    const center_y = box_y + (puff.top / 100) * box_height + random_between(rng, -churn_jitter, churn_jitter);
    const radius = ((puff.width / 100) * box_width) / 2;
    add_circle_subpath(context, center_x, center_y, radius);
  }
  context.fill();
}

function paint_one_cloud(
  context: Flora_canvas_context,
  puffs: Puff[],
  placement: Cloud_placement,
  churn_jitter: number,
  size: number,
  rng: Rng,
): void {
  const box_width = size * clouds_cloud_box_width_fraction * placement.scale;
  const box_height = box_width * (84 / 210);
  const box_x = placement.center_x - box_width / 2;
  const box_y = placement.center_y - box_height / 2;
  fill_puffs(context, box_x, box_y, box_width, box_height, puffs.filter((puff) => puff.shade), "rgba(190, 208, 226, 0.5)", churn_jitter, rng);
  fill_puffs(context, box_x, box_y, box_width, box_height, puffs.filter((puff) => !puff.shade), "#ffffff", churn_jitter, rng);
}

function paint_clouds(
  context: Flora_canvas_context,
  params: Clouds_thumbnail_params,
  rng: Rng,
  size: number,
): void {
  const placements = place_clouds(rng, params.cloud, size);
  context.save();
  context.filter = filter_css(params.cloud.filter);
  context.globalAlpha = params.cloud.opacity;
  for (const placement of placements) {
    const puffs = params.silhouette === "varied" ? varied_puffs(rng) : symmetric_puffs;
    paint_one_cloud(context, puffs, placement, params.cloud.churn_jitter, size, rng);
  }
  context.restore();
}

export function paint_clouds_in_the_sky_thumbnail(
  context: Flora_canvas_context,
  settings: object,
  rng: Rng,
  size: number,
): void {
  const params = clouds_thumbnail_params(settings as Clouds_in_the_sky_settings, size);
  paint_sky(context, size);
  paint_clouds(context, params, rng, size);
  paint_meadow_strip(context, params.meadow, rng, size);
}
