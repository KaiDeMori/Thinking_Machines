import type { Fractal_clouds_settings } from "../visuals/fractal_clouds";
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
  fractal_cloud_width_fraction,
  fractal_thumbnail_params,
  type Fractal_thumbnail_params,
} from "./thumbnail_params";

/** One displaced blob: white lobes wider than tall over a faint grey underside. The fractal
 *  world's turbulence filter tears the edge; churn scatters the lobes. */
function paint_one_blob(
  context: Flora_canvas_context,
  placement: Cloud_placement,
  churn_jitter: number,
  size: number,
  rng: Rng,
): void {
  const width = size * fractal_cloud_width_fraction * placement.scale;
  const height = width * 0.42;
  const center_x = placement.center_x;
  const center_y = placement.center_y;
  const lobes = 6;

  const jitter = (): number => random_between(rng, -size * 0.03, size * 0.03) + random_between(rng, -churn_jitter, churn_jitter);

  context.fillStyle = "rgba(150, 170, 190, 0.5)";
  context.beginPath();
  for (let index = 0; index < lobes; index += 1) {
    const along = index / (lobes - 1) - 0.5;
    const x = center_x + along * width + jitter();
    const y = center_y + height * 0.18 + jitter();
    add_circle_subpath(context, x, y, height * 0.5 * random_between(rng, 0.7, 1.1));
  }
  context.fill();

  context.fillStyle = "#ffffff";
  context.beginPath();
  for (let index = 0; index < lobes; index += 1) {
    const along = index / (lobes - 1) - 0.5;
    const x = center_x + along * width + jitter();
    const y = center_y + jitter();
    add_circle_subpath(context, x, y, height * 0.55 * random_between(rng, 0.8, 1.2));
  }
  context.fill();
}

function paint_blobs(
  context: Flora_canvas_context,
  params: Fractal_thumbnail_params,
  rng: Rng,
  size: number,
): void {
  const placements = place_clouds(rng, params.cloud, size);
  context.save();
  context.filter = filter_css(params.cloud.filter);
  context.globalAlpha = params.cloud.opacity;
  for (const placement of placements) {
    paint_one_blob(context, placement, params.cloud.churn_jitter, size, rng);
  }
  context.restore();
}

export function paint_fractal_clouds_thumbnail(
  context: Flora_canvas_context,
  settings: object,
  rng: Rng,
  size: number,
): void {
  const params = fractal_thumbnail_params(settings as Fractal_clouds_settings, size);
  paint_sky(context, size);
  paint_blobs(context, params, rng, size);
  paint_meadow_strip(context, params.meadow, rng, size);
}
