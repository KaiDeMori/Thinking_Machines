import type { Blade_record, Flower_record, Meadow_paint_message, Sprite_record } from "./meadow_paint_protocol";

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

/** Gradients rebuilt from their quantized colour numbers, one per distinct key, because a
 *  CanvasGradient cannot cross the worker boundary. A field of thousands of blades shares a
 *  few dozen entries. Each gradient lives in a normalized 0..-1 space; draw_blade scales it
 *  onto the blade's real height. */
const gradient_cache = new Map<string, CanvasGradient>();

function blade_gradient(paint_context: OffscreenCanvasRenderingContext2D, blade: Blade_record): CanvasGradient {
  const key = `${blade.hue}|${blade.saturation}|${blade.base_light}|${blade.tip_light}`;
  let gradient = gradient_cache.get(key);
  if (!gradient) {
    gradient = paint_context.createLinearGradient(0, 0, 0, -1);
    gradient.addColorStop(0, `hsl(${blade.hue}, ${blade.saturation}%, ${blade.base_light}%)`);
    gradient.addColorStop(1, `hsl(${blade.hue}, ${blade.saturation}%, ${blade.tip_light}%)`);
    gradient_cache.set(key, gradient);
  }
  return gradient;
}

function draw_blade(paint_context: OffscreenCanvasRenderingContext2D, blade: Blade_record): void {
  const { root_x, root_y, base_width } = blade;
  const height = blade.height * grass_scale;
  const lean = blade.lean * grass_scale;
  const bend = blade.bend * grass_scale;
  const control_x = lean * 0.5 + bend;
  const half = base_width / 2;

  paint_context.save();
  paint_context.translate(root_x, root_y);
  paint_context.scale(1, height);
  paint_context.fillStyle = blade_gradient(paint_context, blade);
  paint_context.beginPath();
  paint_context.moveTo(-half, 0);
  paint_context.quadraticCurveTo(control_x - half * 0.5, -0.55, lean, -1);
  paint_context.quadraticCurveTo(control_x + half * 0.5, -0.55, half, 0);
  paint_context.closePath();
  paint_context.fill();
  paint_context.restore();
}

function draw_flower(paint_context: OffscreenCanvasRenderingContext2D, flower: Flower_record): void {
  const stem_height = flower.stem_height * flower_scale;
  const lean = flower.lean * flower_scale;
  const { root_x, root_y } = flower;
  const bloom_x = root_x + lean;
  const bloom_y = root_y - stem_height;
  const petal_length = stem_height * flower.petal_length_ratio;
  const petal_width = petal_length * flower.petal_width_ratio;
  const center_radius = petal_length * flower.center_radius_ratio;

  paint_context.strokeStyle = "#3f7d2a";
  paint_context.lineWidth = Math.max(1, stem_height * 0.03);
  paint_context.lineCap = "round";
  paint_context.beginPath();
  paint_context.moveTo(root_x, root_y);
  paint_context.quadraticCurveTo(root_x + lean * 0.4, root_y - stem_height * 0.55, bloom_x, bloom_y);
  paint_context.stroke();

  if (flower.leaf) {
    const leaf_length = stem_height * 0.16;
    const leaf_width = stem_height * 0.06;
    paint_context.save();
    paint_context.translate(root_x + lean * flower.leaf_along, root_y - stem_height * flower.leaf_along);
    paint_context.rotate(flower.leaf_angle);
    paint_context.fillStyle = "#4c8a26";
    paint_context.beginPath();
    paint_context.ellipse(leaf_length, 0, leaf_length, leaf_width, 0, 0, Math.PI * 2);
    paint_context.fill();
    paint_context.restore();
  }

  paint_context.fillStyle = flower.petal_color;
  for (let index = 0; index < flower.petals; index += 1) {
    paint_context.save();
    paint_context.translate(bloom_x, bloom_y);
    paint_context.rotate(flower.phase + (index * Math.PI * 2) / flower.petals);
    paint_context.beginPath();
    paint_context.ellipse(petal_length * 0.95, 0, petal_length, petal_width, 0, 0, Math.PI * 2);
    paint_context.fill();
    paint_context.restore();
  }

  paint_context.fillStyle = flower.center_color;
  paint_context.beginPath();
  paint_context.arc(bloom_x, bloom_y, center_radius, 0, Math.PI * 2);
  paint_context.fill();
}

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
      draw_blade(context, sprite);
    } else if (sprite.kind === "tuft") {
      for (const blade of sprite.blades) {
        draw_blade(context, blade);
      }
    } else {
      draw_flower(context, sprite);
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
