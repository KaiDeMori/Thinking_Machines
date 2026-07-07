import type { Fractal_clouds_settings } from "../visuals/fractal_clouds";
import type { Flora_canvas_context } from "../visuals/meadow_flora";
import { random_between, type Rng } from "../visuals/seeded_random";
import { add_circle_subpath, paint_meadow_strip, paint_sky } from "./thumbnail_scene";
import { ensure_thumbnail_filters, fractal_turbulence_filter_id } from "./thumbnail_filters";

/** A displaced blob: white lobes wider than tall over a faint grey underside, run through the
 *  fractal world's own turbulence filter so the edge tears like the real whole-sky pass — an
 *  impression at emblem scale rather than a replica. */
function paint_soft_cloud(
  context: Flora_canvas_context,
  settings: Fractal_clouds_settings,
  rng: Rng,
  size: number,
): void {
  ensure_thumbnail_filters();
  const scale_feel = (settings.scale_min + settings.scale_max) / 2;
  const width = size * 0.6 * scale_feel;
  const height = width * 0.42;
  const center_x = size * 0.5;
  const center_y = size * 0.34;
  const lobes = 6;

  context.save();
  context.filter = `url(#${fractal_turbulence_filter_id})`;

  context.fillStyle = "rgba(150, 170, 190, 0.5)";
  context.beginPath();
  for (let index = 0; index < lobes; index += 1) {
    const along = index / (lobes - 1) - 0.5;
    const x = center_x + along * width + random_between(rng, -size * 0.03, size * 0.03);
    const y = center_y + height * 0.18 + random_between(rng, -size * 0.02, size * 0.02);
    const radius = height * 0.5 * random_between(rng, 0.7, 1.1);
    add_circle_subpath(context, x, y, radius);
  }
  context.fill();

  context.fillStyle = "#ffffff";
  context.beginPath();
  for (let index = 0; index < lobes; index += 1) {
    const along = index / (lobes - 1) - 0.5;
    const x = center_x + along * width + random_between(rng, -size * 0.03, size * 0.03);
    const y = center_y + random_between(rng, -size * 0.03, size * 0.03);
    const radius = height * 0.55 * random_between(rng, 0.8, 1.2);
    add_circle_subpath(context, x, y, radius);
  }
  context.fill();

  context.restore();
}

export function paint_fractal_clouds_thumbnail(
  context: Flora_canvas_context,
  settings: object,
  rng: Rng,
  size: number,
): void {
  const cloud_settings = settings as Fractal_clouds_settings;
  paint_sky(context, size);
  paint_soft_cloud(context, cloud_settings, rng, size);
  paint_meadow_strip(context, cloud_settings, rng, size);
}
