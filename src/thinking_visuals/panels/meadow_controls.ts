import type { Meadow_settings } from "../visuals/meadow";
import type { Panel_control_definition } from "./world_panels";

/** The Meadow panel roster shared by both cloud worlds. Ranges are lifted from the hills lab —
 *  the authoritative authoring ranges; meadow fields the lab never exposed stay style-data-only. */
export function meadow_panel_controls(): Panel_control_definition<Meadow_settings>[] {
  return [
    { kind: "checkbox", field: "near_fringe_enabled", label: "Near fringe", panel: "meadow", friendly: true },
    { kind: "checkbox", field: "far_fringe_enabled", label: "Far fringe", panel: "meadow", friendly: true },
    { kind: "number", field: "field_tuft_count", label: "Tuft count", panel: "meadow", friendly: true, min: 0, max: 600, step: 5 },
    { kind: "dual_range", min_field: "field_blades_per_tuft_min", max_field: "field_blades_per_tuft_max", label: "Blades per tuft", panel: "meadow", friendly: true, min: 1, max: 30, step: 1 },
    { kind: "number", field: "grass_height_scale", label: "Grass height", panel: "meadow", friendly: true, min: 0, max: 2, step: 0.01, unit: "×", format: (value) => value.toFixed(2) },
    { kind: "dual_range", min_field: "field_footprint_min_fraction", max_field: "field_footprint_max_fraction", label: "Tuft footprint", panel: "meadow", friendly: false, min: 0.004, max: 0.06, step: 0.001, unit: "%", format: (value) => (value * 100).toFixed(1) },
    { kind: "number", field: "field_footprint_roundness", label: "Footprint roundness", panel: "meadow", friendly: false, min: 0.1, max: 1, step: 0.01, format: (value) => value.toFixed(2) },
    { kind: "checkbox", field: "field_depth_scales_whole_blade", label: "Depth scales whole blade", panel: "meadow", friendly: false },
    { kind: "number", field: "flowers_count", label: "Flower count", panel: "meadow", friendly: true, min: 0, max: 1000, step: 1 },
    { kind: "number", field: "flowers_size_scale", label: "Flower size", panel: "meadow", friendly: true, min: 0, max: 1.6, step: 0.01, unit: "×", format: (value) => value.toFixed(2) },
    { kind: "number", field: "flowers_color_jitter_hue_degrees", label: "Flower hue jitter", panel: "meadow", friendly: false, min: 0, max: 45, step: 1, unit: "°", format: (value) => `±${Math.round(value)}` },
    { kind: "number", field: "flowers_color_jitter_saturation_percent", label: "Flower saturation jitter", panel: "meadow", friendly: false, min: 0, max: 40, step: 1, unit: "%", format: (value) => `±${Math.round(value)}` },
    { kind: "number", field: "flowers_color_jitter_lightness_percent", label: "Flower lightness jitter", panel: "meadow", friendly: false, min: 0, max: 30, step: 1, unit: "%", format: (value) => `±${Math.round(value)}` },
  ];
}
