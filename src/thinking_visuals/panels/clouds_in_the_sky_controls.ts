import type { Cloud_blend, Clouds_in_the_sky_settings } from "../visuals/clouds_in_the_sky";
import type { Meadow_settings } from "../visuals/meadow";
import { meadow_panel_controls } from "./meadow_controls";
import { widen_controls, type Panel_control_definition } from "./world_panels";

/** The world's engine constants the readouts scale by, passed in by the world so the roster
 *  never duplicates engine values. */
export interface Clouds_in_the_sky_readout_metrics {
  base_cloud_width: number;
  fastest_cloud_drift_pixels_per_second: number;
}

const blend_options: readonly Cloud_blend[] = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];

/** The Clouds panel roster of `clouds_in_the_sky` plus the shared Meadow roster. Ranges and
 *  hints are lifted from the enhanced-clouds lab — the authoritative authoring ranges. */
export function clouds_in_the_sky_panel_controls(
  metrics: Clouds_in_the_sky_readout_metrics,
): Panel_control_definition<Clouds_in_the_sky_settings>[] {
  return [
    { kind: "number", field: "target_cloud_count", label: "Cloud count", panel: "clouds", friendly: true, min: 1, max: 30, step: 1, hint: "How many clouds share the sky at once." },
    { kind: "dual_range", min_field: "scale_min", max_field: "scale_max", label: "Cloud size", panel: "clouds", friendly: true, min: 0.2, max: 3, step: 0.05, unit: "px", display_scale: metrics.base_cloud_width, hint: "Width range of clouds, narrowest to widest (each cloud varies slightly around this)." },
    { kind: "dual_range", min_field: "lifespan_min_seconds", max_field: "lifespan_max_seconds", label: "Lifespan", panel: "clouds", friendly: false, min: 3, max: 240, step: 1, unit: "s", hint: "How long clouds live, shortest to longest." },
    { kind: "number", field: "birth_scale_percent", label: "Birth scale", panel: "clouds", friendly: false, min: 0, max: 100, step: 1, unit: "%", hint: "Starting size as a percentage of a cloud's full size. 100% keeps size constant; lower values make clouds grow in from small." },
    { kind: "number", field: "fade_in_seconds", label: "Fade in", panel: "clouds", friendly: false, min: 0.1, max: 12, step: 0.1, unit: "s", hint: "Seconds a cloud takes to fade in when it appears." },
    { kind: "number", field: "fade_out_seconds", label: "Fade out", panel: "clouds", friendly: false, min: 0.1, max: 15, step: 0.1, unit: "s", hint: "Seconds a cloud takes to fade out as it leaves." },
    { kind: "number", field: "speed_scale", label: "Drift", panel: "clouds", friendly: true, min: 0, max: 8, step: 0.1, unit: "px/s", display_scale: metrics.fastest_cloud_drift_pixels_per_second, hint: "Sideways drift speed of the fastest (closest) cloud; nearer clouds drift faster, farther ones slower." },
    { kind: "dual_range", min_field: "bob_min_pixels", max_field: "bob_max_pixels", label: "Bob", panel: "clouds", friendly: false, min: 0, max: 40, step: 1, unit: "px", hint: "Vertical sway amplitude range, gentlest to strongest." },
    { kind: "number", field: "churn_pixels", label: "Churn", panel: "clouds", friendly: false, min: 0, max: 3, step: 0.01, unit: "px", hint: "How much each cloud's shape wobbles." },
    { kind: "number", field: "blur_pixels", label: "Blur", panel: "clouds", friendly: false, min: 0, max: 24, step: 0.5, unit: "px", hint: "Edge softness of the clouds." },
    { kind: "number", field: "layer_opacity", label: "Opacity", panel: "clouds", friendly: true, min: 0.2, max: 1, step: 0.05, hint: "Overall see-through-ness of the cloud layer." },
    { kind: "checkbox", field: "turbulence", label: "Turbulence", panel: "clouds", friendly: true },
    { kind: "checkbox", field: "goo", label: "Goo merge", panel: "clouds", friendly: true },
    { kind: "select", field: "silhouette", label: "Silhouette", panel: "clouds", friendly: false, options: ["symmetric", "varied"] },
    { kind: "select", field: "blend", label: "Blend", panel: "clouds", friendly: false, options: blend_options, hint: "How overlapping clouds blend together." },
    ...widen_controls<Meadow_settings, Clouds_in_the_sky_settings>(meadow_panel_controls()),
  ];
}
