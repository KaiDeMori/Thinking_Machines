import type { Fractal_clouds_WebGL_settings } from "../visuals/fractal_clouds_WebGL";
import type { Meadow_settings } from "../visuals/meadow";
import { meadow_panel_controls } from "./meadow_controls";
import { widen_controls, type Panel_control_definition } from "./world_panels";

/** The world's engine constants the readouts scale by, passed in by the world so the roster
 *  never duplicates engine values. */
export interface Fractal_clouds_WebGL_readout_metrics {
  base_cloud_width: number;
}

/** The Clouds panel roster of `fractal_clouds_WebGL` plus the shared Meadow roster. Unlike the
 *  SVG world's roster, this one exposes the whole parameter surface — including the values the
 *  SVG world hardcoded (blur, noise frequency, noise seed) — since the world is authored from
 *  scratch and nothing here is tuned yet. Every slider starts wide-open; narrowing them is a
 *  later authoring pass. */
export function fractal_clouds_WebGL_panel_controls(
  metrics: Fractal_clouds_WebGL_readout_metrics,
): Panel_control_definition<Fractal_clouds_WebGL_settings>[] {
  return [
    { kind: "number", field: "target_cloud_count", label: "Cloud count", panel: "clouds", friendly: true, min: 1, max: 12, step: 1, hint: "How many clouds share the sky at once." },
    { kind: "dual_range", min_field: "scale_min", max_field: "scale_max", label: "Cloud size", panel: "clouds", friendly: true, min: 0.2, max: 3, step: 0.05, unit: "px", display_scale: metrics.base_cloud_width, hint: "Width range of clouds, narrowest to widest (each cloud varies slightly around this)." },
    { kind: "number", field: "noise_drift_pixels_per_second", label: "Noise drift", panel: "clouds", friendly: true, min: 0, max: 40, step: 0.1, unit: "px/s", hint: "How fast the turbulence texture slides across the sky." },
    { kind: "number", field: "displacement_scale", label: "Displacement", panel: "clouds", friendly: true, min: 0, max: 400, step: 1, hint: "How strongly the noise erodes and frays the cloud edges." },
    { kind: "number", field: "blur_std_deviation", label: "Blur", panel: "clouds", friendly: true, min: 0, max: 30, step: 0.5, unit: "px", hint: "Softness of the cloud silhouette before displacement." },
    { kind: "number", field: "noise_octaves", label: "Octaves", panel: "clouds", friendly: false, min: 1, max: 9, step: 1, hint: "Detail layers of the fractal noise; more octaves, finer wisps." },
    { kind: "number", field: "base_frequency_x", label: "Noise frequency X", panel: "clouds", friendly: false, min: 0.001, max: 0.05, step: 0.0005, hint: "Horizontal scale of the baked noise field; changing it re-bakes the texture." },
    { kind: "number", field: "base_frequency_y", label: "Noise frequency Y", panel: "clouds", friendly: false, min: 0.001, max: 0.05, step: 0.0005, hint: "Vertical scale of the baked noise field; changing it re-bakes the texture." },
    { kind: "number", field: "noise_seed", label: "Noise seed", panel: "clouds", friendly: false, min: 0, max: 9999, step: 1, hint: "Which fractal noise pattern is baked; changing it re-bakes the texture." },
    { kind: "number", field: "drift_pixels_per_second", label: "Drift", panel: "clouds", friendly: false, min: 0, max: 60, step: 1, unit: "px/s", hint: "Sideways drift speed of the clouds; each cloud varies around this." },
    { kind: "dual_range", min_field: "bob_min_pixels", max_field: "bob_max_pixels", label: "Bob", panel: "clouds", friendly: false, min: 0, max: 60, step: 1, unit: "px", hint: "Vertical sway amplitude range, gentlest to strongest." },
    { kind: "number", field: "churn_pixels", label: "Churn", panel: "clouds", friendly: false, min: 0, max: 8, step: 0.1, unit: "px", hint: "How much each cloud's shape wobbles." },
    { kind: "number", field: "layer_opacity", label: "Opacity", panel: "clouds", friendly: false, min: 0.2, max: 1, step: 0.05, hint: "Overall see-through-ness of the cloud layer." },
    ...widen_controls<Meadow_settings, Fractal_clouds_WebGL_settings>(meadow_panel_controls()),
  ];
}
