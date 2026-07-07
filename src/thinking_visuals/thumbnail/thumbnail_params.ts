import type { Clouds_in_the_sky_settings, Cloud_silhouette } from "../visuals/clouds_in_the_sky";
import type { Fractal_clouds_settings } from "../visuals/fractal_clouds";
import type { Meadow_settings } from "../visuals/meadow";
import type { Color_jitter } from "../visuals/meadow_flora";
import type { Thumbnail_cloud_filter } from "./thumbnail_filters";

/** The intermediate parameters the emblem painters actually consume. The scene Settings are
 *  mapped into these once per capture, so the painters never scale anything themselves and every
 *  scaling constant lives in this one file. Nothing passes through untouched: the emblem is a
 *  tiny, curated view, so even ratio fields get a thumbnail-scale transfer. All values here start
 *  as sensible guesses and are meant to be dialled in by eye. */

export interface Thumbnail_cloud_params {
  /** How many clouds to draw — the scene count compressed and clamped to a readable few. */
  count: number;
  scale_min: number;
  scale_max: number;
  opacity: number;
  /** Static puff displacement standing in for the scene's churn deformation. */
  churn_jitter: number;
  filter: Thumbnail_cloud_filter;
}

export interface Thumbnail_meadow_params {
  tuft_count: number;
  blade_height_min: number;
  blade_height_max: number;
  flower_count: number;
  flower_stem_min: number;
  flower_stem_max: number;
  color_jitter: Color_jitter;
  leaf_probability: number;
  near_fringe: boolean;
  far_fringe: boolean;
}

export interface Clouds_thumbnail_params {
  silhouette: Cloud_silhouette;
  cloud: Thumbnail_cloud_params;
  meadow: Thumbnail_meadow_params;
}

export interface Fractal_thumbnail_params {
  cloud: Thumbnail_cloud_params;
  meadow: Thumbnail_meadow_params;
}

// ===========================================================================================
// Tuning constants — the whole point of this file. Grouped by what they control.
// ===========================================================================================

// The size a canvas coordinate is measured against, so px-based results scale if the emblem size
// ever changes.
const reference_thumbnail_size = 128;

// Counts: scene populations compress toward a small, readable number, then clamp.
const flower_count_per_scene_flower = 0.03;
const flower_count_min = 2;
const flower_count_max = 12;
const tuft_count_per_scene_tuft = 0.01;
const tuft_count_min = 2;
const tuft_count_max = 8;
const cloud_count_per_scene_cloud = 0.34;
const cloud_count_min = 1;
const cloud_count_max = 4;

// Meadow sizes: fractions of the emblem size, scaled by the style's own growth targets.
const blade_height_min_fraction = 0.06;
const blade_height_max_fraction = 0.12;
const flower_stem_min_fraction = 0.09;
const flower_stem_max_fraction = 0.16;
// The flower scale that reads as "unchanged"; the style's flowers_size_scale is relative to it.
const reference_flower_size_scale = 0.35;
// With only a handful of blooms, jitter reads as less variety than in a full field, so it can be
// boosted here. Starts at 1 (honour as authored).
const color_jitter_boost = 1;

// Cloud effect scaling: the emblem cloud is a fraction of a scene cloud, so the turbulence and
// goo parameters scale with that size ratio to keep the same edge character.
export const clouds_cloud_box_width_fraction = 0.5;
export const fractal_cloud_width_fraction = 0.5;
const scene_clouds_base_cloud_width = 210;
const scene_fractal_base_cloud_width = 320;
// The clouds world's turbulence and goo are world constants (the settings only flip the bool);
// these are the scene values the emblem scales down by the cloud-size ratio.
const clouds_turbulence_scene_blur = 6;
const clouds_turbulence_scene_displacement = 42;
const clouds_turbulence_scene_base_frequency_x = 0.01;
const clouds_turbulence_scene_base_frequency_y = 0.014;
const clouds_goo_scene_blur = 12;
const clouds_goo_alpha_scale = 18;
const clouds_goo_alpha_offset = -7;
// The fractal world's noise base frequency is a module constant there too; displacement and
// octaves are real settings, scaled below.
const fractal_scene_blur = 6;
const fractal_scene_base_frequency_x = 0.01;
const fractal_scene_base_frequency_y = 0.014;

// Blur (the plain, non-turbulent/non-goo cloud): scene blur pixels to an emblem edge softness.
const blur_softness_per_pixel = 0.22;
const blur_pixels_ceiling = 12;

// Churn: scene churn pixels to a per-puff jitter amplitude.
const churn_jitter_per_pixel = 1.5;

// ===========================================================================================

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function compress_count(scene_count: number, per_scene: number, low: number, high: number): number {
  return clamp(Math.round(scene_count * per_scene), low, high);
}

function meadow_params(settings: Meadow_settings, size: number): Thumbnail_meadow_params {
  const flower_size_factor = settings.flowers_size_scale / reference_flower_size_scale;
  return {
    tuft_count: compress_count(settings.field_tuft_count, tuft_count_per_scene_tuft, tuft_count_min, tuft_count_max),
    blade_height_min: size * blade_height_min_fraction * settings.grass_height_scale,
    blade_height_max: size * blade_height_max_fraction * settings.grass_height_scale,
    flower_count: compress_count(settings.flowers_count, flower_count_per_scene_flower, flower_count_min, flower_count_max),
    flower_stem_min: size * flower_stem_min_fraction * flower_size_factor,
    flower_stem_max: size * flower_stem_max_fraction * flower_size_factor,
    color_jitter: {
      hue_degrees: settings.flowers_color_jitter_hue_degrees * color_jitter_boost,
      saturation_percent: settings.flowers_color_jitter_saturation_percent * color_jitter_boost,
      lightness_percent: settings.flowers_color_jitter_lightness_percent * color_jitter_boost,
    },
    leaf_probability: settings.flowers_leaf_probability,
    near_fringe: settings.near_fringe_enabled,
    far_fringe: settings.far_fringe_enabled,
  };
}

function churn_jitter(churn_pixels: number, size: number): number {
  return churn_pixels * churn_jitter_per_pixel * (size / reference_thumbnail_size);
}

/** The clouds world's cloud effect, scaled to the emblem cloud size. Turbulence and goo track the
 *  cloud-size ratio so they stay coherent as the cloud scales; otherwise the plain blur. */
function clouds_cloud_filter(settings: Clouds_in_the_sky_settings, size: number): Thumbnail_cloud_filter {
  const size_ratio = (size * clouds_cloud_box_width_fraction) / scene_clouds_base_cloud_width;
  if (settings.goo) {
    return {
      kind: "goo",
      spec: {
        blur: clouds_goo_scene_blur * size_ratio,
        alpha_scale: clouds_goo_alpha_scale,
        alpha_offset: clouds_goo_alpha_offset,
      },
    };
  }
  if (settings.turbulence) {
    return {
      kind: "turbulence",
      spec: {
        blur: clouds_turbulence_scene_blur * size_ratio,
        base_frequency: `${(clouds_turbulence_scene_base_frequency_x / size_ratio).toFixed(4)} ${(clouds_turbulence_scene_base_frequency_y / size_ratio).toFixed(4)}`,
        octaves: 4,
        displacement: clouds_turbulence_scene_displacement * size_ratio,
      },
    };
  }
  const softness = Math.min(settings.blur_pixels, blur_pixels_ceiling) * blur_softness_per_pixel;
  return softness > 0 ? { kind: "blur", std_deviation: softness } : { kind: "none" };
}

export function clouds_thumbnail_params(settings: Clouds_in_the_sky_settings, size: number): Clouds_thumbnail_params {
  return {
    silhouette: settings.silhouette,
    cloud: {
      count: compress_count(settings.target_cloud_count, cloud_count_per_scene_cloud, cloud_count_min, cloud_count_max),
      scale_min: settings.scale_min,
      scale_max: settings.scale_max,
      opacity: settings.layer_opacity,
      churn_jitter: churn_jitter(settings.churn_pixels, size),
      filter: clouds_cloud_filter(settings, size),
    },
    meadow: meadow_params(settings, size),
  };
}

export function fractal_thumbnail_params(settings: Fractal_clouds_settings, size: number): Fractal_thumbnail_params {
  const size_ratio = (size * fractal_cloud_width_fraction) / scene_fractal_base_cloud_width;
  return {
    cloud: {
      count: compress_count(settings.target_cloud_count, cloud_count_per_scene_cloud, cloud_count_min, cloud_count_max),
      scale_min: settings.scale_min,
      scale_max: settings.scale_max,
      opacity: settings.layer_opacity,
      churn_jitter: churn_jitter(settings.churn_pixels, size),
      filter: {
        kind: "turbulence",
        spec: {
          blur: fractal_scene_blur * size_ratio,
          base_frequency: `${(fractal_scene_base_frequency_x / size_ratio).toFixed(4)} ${(fractal_scene_base_frequency_y / size_ratio).toFixed(4)}`,
          octaves: settings.noise_octaves,
          displacement: settings.displacement_scale * size_ratio,
        },
      },
    },
    meadow: meadow_params(settings, size),
  };
}
