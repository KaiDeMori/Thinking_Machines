import type { Flora_canvas_context } from "../visuals/meadow_flora";
import { create_rng, type Rng } from "../visuals/seeded_random";
import { paint_clouds_in_the_sky_thumbnail } from "./clouds_in_the_sky_thumbnail";
import { paint_fractal_clouds_thumbnail } from "./fractal_clouds_thumbnail";

/** The captured emblem's edge length, and the shelf image's native size. */
export const thumbnail_size = 128;

const thumbnail_blob_type = "image/webp";
const thumbnail_blob_quality = 0.92;

/** Paints one world's style emblem into a `size` square, driven only by the settings and the
 *  seed. The scene is never involved: the emblem is a separate offline rendering. */
export type Thumbnail_painter = (
  context: Flora_canvas_context,
  settings: object,
  rng: Rng,
  size: number,
) => void;

const thumbnail_painters: Record<string, Thumbnail_painter> = {
  clouds_in_the_sky: paint_clouds_in_the_sky_thumbnail,
  fractal_clouds: paint_fractal_clouds_thumbnail,
  // The WebGL world's settings are a field-superset of the SVG world's, so the same painter
  // (a canvas-2D approximation, fully decoupled from the real scene either way) applies as-is.
  fractal_clouds_WebGL: paint_fractal_clouds_thumbnail,
};

/** Whether a world can produce an emblem — a world without a painter has no custom styles. */
export function world_has_thumbnail(world_id: string): boolean {
  return world_id in thumbnail_painters;
}

/** Paints a world's style emblem into a 2D context whose canvas is `thumbnail_size` square.
 *  Rerolling is the same call with a new seed. */
export function paint_thumbnail(
  context: Flora_canvas_context,
  world_id: string,
  settings: object,
  seed: number,
): void {
  const painter = thumbnail_painters[world_id];
  if (!painter) return;
  context.clearRect(0, 0, thumbnail_size, thumbnail_size);
  painter(context, settings, create_rng(seed), thumbnail_size);
}

/** The captured emblem as a stored image Blob. */
export function canvas_to_blob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("thumbnail capture produced no blob"))),
      thumbnail_blob_type,
      thumbnail_blob_quality,
    );
  });
}
