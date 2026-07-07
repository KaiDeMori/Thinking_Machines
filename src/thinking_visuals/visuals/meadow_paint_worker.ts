import type { Meadow_paint_message, Sprite_record } from "./meadow_paint_protocol";
import { draw_blade, draw_flower } from "./meadow_flora";

/** The paint half of the meadow. The worker owns the flora canvas (transferred at creation),
 *  holds the only 2D context, and repaints the baked sprites whenever the scene or the growth
 *  scalars change. A slow paint here delays only the meadow's next repaint — it can no longer
 *  block the world's frame loop, by construction. */

let canvas: OffscreenCanvas | null = null;
let context: OffscreenCanvasRenderingContext2D | null = null;

let view_width = 0;
let view_height = 0;
let device_pixel_ratio = 1;
let sprites: Sprite_record[] = [];
let grass_scale = 0;
let flower_scale = 0;

let repaint_scheduled = false;

// One gradient per distinct blade-colour key, reused across repaints for the scene's lifetime;
// a field of thousands of blades resolves to a few dozen entries. Owned here and handed to the
// shared draw_blade, which can serve a thumbnail's own cache the same way.
const gradient_cache = new Map<string, CanvasGradient>();

function repaint(): void {
  if (!canvas || !context) {
    return;
  }
  const bitmap_width = Math.round(view_width * device_pixel_ratio);
  const bitmap_height = Math.round(view_height * device_pixel_ratio);
  if (canvas.width !== bitmap_width || canvas.height !== bitmap_height) {
    canvas.width = bitmap_width;
    canvas.height = bitmap_height;
  }
  // Resizing the bitmap resets all context state, so the transform is set fresh every paint.
  context.setTransform(device_pixel_ratio, 0, 0, device_pixel_ratio, 0, 0);
  context.clearRect(0, 0, view_width, view_height);
  for (const sprite of sprites) {
    if (sprite.kind === "blade") {
      draw_blade(context, sprite, grass_scale, gradient_cache);
    } else if (sprite.kind === "tuft") {
      for (const blade of sprite.blades) {
        draw_blade(context, blade, grass_scale, gradient_cache);
      }
    } else {
      draw_flower(context, sprite, flower_scale);
    }
  }
}

/** Messages coalesce: however many arrive, the queue drains into the latest state first and a
 *  single paint runs on the next animation frame. */
function schedule_repaint(): void {
  if (repaint_scheduled) {
    return;
  }
  repaint_scheduled = true;
  requestAnimationFrame(() => {
    repaint_scheduled = false;
    repaint();
  });
}

self.onmessage = (event: MessageEvent<Meadow_paint_message>) => {
  const message = event.data;
  switch (message.kind) {
    case "canvas":
      canvas = message.canvas;
      context = canvas.getContext("2d");
      break;
    case "scene":
      view_width = message.view_width;
      view_height = message.view_height;
      device_pixel_ratio = message.device_pixel_ratio;
      sprites = message.sprites;
      grass_scale = message.grass_scale;
      flower_scale = message.flower_scale;
      schedule_repaint();
      break;
    case "growth":
      grass_scale = message.grass_scale;
      flower_scale = message.flower_scale;
      schedule_repaint();
      break;
  }
};
