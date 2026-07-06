/** The wire format between the meadow and its paint worker. Everything here is plain,
 *  structured-cloneable data: sprites are baked once with the growth factors excluded — all
 *  grown geometry is linear in the two growth scalars — so a growth tick crosses the boundary
 *  as two numbers, never as geometry. */

/** The quantized colour numbers identifying a blade gradient — the worker's gradient-cache key. */
export interface Blade_colors {
  hue: number;
  saturation: number;
  base_light: number;
  tip_light: number;
}

/** A blade's geometry, stored at grass scale 1; the scalar applies at draw time. */
export interface Blade_record extends Blade_colors {
  root_x: number;
  root_y: number;
  height: number;
  base_width: number;
  lean: number;
  bend: number;
}

/** A flower's lengths, stored at flower scale 1; the scalar applies at draw time. */
export interface Flower_record {
  root_x: number;
  root_y: number;
  stem_height: number;
  lean: number;
  phase: number;
  petals: number;
  petal_color: string;
  center_color: string;
  petal_length_ratio: number;
  petal_width_ratio: number;
  center_radius_ratio: number;
  leaf: boolean;
  leaf_along: number;
  leaf_angle: number;
}

export interface Blade_sprite extends Blade_record {
  kind: "blade";
}

/** A tuft's blades stay grouped and pre-sorted back-to-front, so the painter runs them as one
 *  unit at the tuft's depth. */
export interface Tuft_sprite {
  kind: "tuft";
  root_y: number;
  blades: Blade_record[];
}

export interface Flower_sprite extends Flower_record {
  kind: "flower";
}

export type Sprite_record = Blade_sprite | Tuft_sprite | Flower_sprite;

/** Hands the worker the canvas it will own. Sent once at creation, with the canvas in the
 *  transfer list. */
export interface Canvas_message {
  kind: "canvas";
  canvas: OffscreenCanvas;
}

/** A complete paintable state — sent on build, resize, and settings changes. It carries the
 *  growth scalars alongside the sprites, so the worker never depends on message ordering. */
export interface Scene_message {
  kind: "scene";
  view_width: number;
  view_height: number;
  device_pixel_ratio: number;
  sprites: Sprite_record[];
  grass_scale: number;
  flower_scale: number;
}

/** A growth tick: only the two scalars move. */
export interface Growth_message {
  kind: "growth";
  grass_scale: number;
  flower_scale: number;
}

export type Meadow_paint_message = Canvas_message | Scene_message | Growth_message;
