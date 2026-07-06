import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";

import { create_world_panels, type Panel_control_definition, type World_panels } from "@src/thinking_visuals/panels/world_panels";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { fractal_clouds_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_controls";
import { shipped_cloud_modes } from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import { default_fractal_clouds_settings, shipped_fractal_styles } from "@src/thinking_visuals/visuals/fractal_clouds";
import { create_capped_frame_loop } from "@src/thinking_visuals/visuals/capped_frame_loop";

interface Test_settings {
  count: number;
  glow: boolean;
  size_min: number;
  size_max: number;
  flavor: string;
}

const test_controls: Panel_control_definition<Test_settings>[] = [
  { kind: "number", field: "count", label: "Count", panel: "meadow", friendly: true, min: 0, max: 10, step: 1 },
  { kind: "checkbox", field: "glow", label: "Glow", panel: "meadow", friendly: false },
  { kind: "dual_range", min_field: "size_min", max_field: "size_max", label: "Size", panel: "clouds", friendly: true, min: 0, max: 4, step: 0.1 },
  { kind: "select", field: "flavor", label: "Flavor", panel: "clouds", friendly: false, options: ["plain", "fancy"] },
];

function press(key: string, target: EventTarget = document): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

describe("world_panels — create_world_panels", () => {
  let host: HTMLElement;
  let panels: World_panels;
  let apply_settings: Mock<(next: Test_settings) => void>;
  let on_set_running: Mock<(running: boolean) => void>;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    apply_settings = vi.fn<(next: Test_settings) => void>();
    on_set_running = vi.fn<(running: boolean) => void>();
    panels = create_world_panels<Test_settings>(host, {
      world_id: "test_world",
      controls: test_controls,
      initial_settings: { count: 3, glow: false, size_min: 1, size_max: 2, flavor: "plain" },
      apply_settings,
      on_set_running,
    });
  });

  afterEach(() => {
    panels.dispose();
    host.remove();
  });

  function panel_of(kind: string): HTMLElement {
    const panel = host.querySelector<HTMLElement>(`.world-panel--${kind}`);
    if (!panel) throw new Error(`missing panel ${kind}`);
    return panel;
  }

  it("starts with all three panels hidden", () => {
    expect(panel_of("meadow").hidden).toBe(true);
    expect(panel_of("clouds").hidden).toBe(true);
    expect(panel_of("actions").hidden).toBe(true);
  });

  it("M and C toggle their panels; the actions panel shows while at least one is open", () => {
    press("m");
    expect(panel_of("meadow").hidden).toBe(false);
    expect(panel_of("actions").hidden).toBe(false);
    press("c");
    expect(panel_of("clouds").hidden).toBe(false);
    press("m");
    expect(panel_of("meadow").hidden).toBe(true);
    expect(panel_of("actions").hidden).toBe(false);
    press("C");
    expect(panel_of("clouds").hidden).toBe(true);
    expect(panel_of("actions").hidden).toBe(true);
  });

  it("hides expert-only rows until E toggles expert mode", () => {
    const glow_row = panel_of("meadow").querySelectorAll<HTMLElement>(".world-panel__row")[1];
    expect(glow_row?.hidden).toBe(true);
    press("e");
    expect(glow_row?.hidden).toBe(false);
    press("e");
    expect(glow_row?.hidden).toBe(true);
  });

  it("disables every control while running and enables on pause", () => {
    const inputs = Array.from(host.querySelectorAll<HTMLInputElement>(".world-panel input, .world-panel select"));
    expect(inputs.length).toBeGreaterThan(0);
    expect(inputs.every((input) => input.disabled)).toBe(true);

    press("m");
    const play_pause = panel_of("actions").querySelector("button");
    play_pause?.click();
    expect(on_set_running).toHaveBeenCalledWith(false);
    expect(inputs.every((input) => !input.disabled)).toBe(true);
    expect(play_pause?.textContent).toBe("Play");

    play_pause?.click();
    expect(on_set_running).toHaveBeenCalledWith(true);
    expect(inputs.every((input) => input.disabled)).toBe(true);
  });

  it("applies edits through apply_settings with the changed field", () => {
    panels.set_running(false);
    const count_input = panel_of("meadow").querySelector<HTMLInputElement>("input[type=range]");
    if (!count_input) throw new Error("missing count input");
    count_input.value = "7";
    count_input.dispatchEvent(new Event("input"));
    expect(apply_settings).toHaveBeenCalledWith(
      expect.objectContaining({ count: 7, glow: false, flavor: "plain" }),
    );
  });

  it("ignores hotkeys typed into text-entry targets", () => {
    const text_input = document.createElement("input");
    text_input.type = "number";
    host.append(text_input);
    press("m", text_input);
    expect(panel_of("meadow").hidden).toBe(true);
  });

  it("stops listening after dispose", () => {
    const meadow_panel = panel_of("meadow");
    panels.dispose();
    press("m");
    expect(meadow_panel.hidden).toBe(true);
    panels = create_world_panels<Test_settings>(host, {
      world_id: "test_world",
      controls: test_controls,
      initial_settings: { count: 3, glow: false, size_min: 1, size_max: 2, flavor: "plain" },
      apply_settings,
      on_set_running,
    });
  });
});

describe("world_panels — the shipped rosters", () => {
  const rosters = [
    ...shipped_cloud_modes().map((mode) => ({
      name: `clouds_in_the_sky/${mode.id}`,
      settings: mode.settings as unknown as Record<string, unknown>,
      controls: clouds_in_the_sky_panel_controls({ base_cloud_width: 210, fastest_cloud_drift_pixels_per_second: 25 }),
    })),
    ...shipped_fractal_styles().map((style) => ({
      name: `fractal_clouds/${style.id}`,
      settings: style.settings as unknown as Record<string, unknown>,
      controls: fractal_clouds_panel_controls({ base_cloud_width: 320, fastest_cloud_drift_pixels_per_second: 25 }),
    })),
    {
      name: "fractal_clouds/defaults",
      settings: default_fractal_clouds_settings() as unknown as Record<string, unknown>,
      controls: fractal_clouds_panel_controls({ base_cloud_width: 320, fastest_cloud_drift_pixels_per_second: 25 }),
    },
  ];

  it("every control matches its settings field and every shipped value sits in its authoring range", () => {
    for (const roster of rosters) {
      for (const control of roster.controls) {
        if (control.kind === "dual_range") {
          const min_value = roster.settings[control.min_field];
          const max_value = roster.settings[control.max_field];
          expect(typeof min_value, `${roster.name} ${control.min_field}`).toBe("number");
          expect(typeof max_value, `${roster.name} ${control.max_field}`).toBe("number");
          expect(min_value as number, `${roster.name} ${control.min_field}`).toBeGreaterThanOrEqual(control.min);
          expect(max_value as number, `${roster.name} ${control.max_field}`).toBeLessThanOrEqual(control.max);
          expect(min_value as number, `${roster.name} ${control.label}`).toBeLessThanOrEqual(max_value as number);
          continue;
        }
        const value = roster.settings[control.field];
        if (control.kind === "number") {
          expect(typeof value, `${roster.name} ${control.field}`).toBe("number");
          expect(value as number, `${roster.name} ${control.field}`).toBeGreaterThanOrEqual(control.min);
          expect(value as number, `${roster.name} ${control.field}`).toBeLessThanOrEqual(control.max);
        } else if (control.kind === "checkbox") {
          expect(typeof value, `${roster.name} ${control.field}`).toBe("boolean");
        } else {
          expect(typeof value, `${roster.name} ${control.field}`).toBe("string");
          expect(control.options, `${roster.name} ${control.field}`).toContain(value);
        }
      }
    }
  });

  it("both worlds populate both settings panels", () => {
    for (const roster of rosters) {
      const panels_present = new Set(roster.controls.map((control) => control.panel));
      expect(panels_present).toEqual(new Set(["meadow", "clouds"]));
    }
  });
});

describe("capped_frame_loop — set_running", () => {
  it("pauses stepping and resumes through a zero step", async () => {
    const steps: number[] = [];
    const loop = create_capped_frame_loop((step_seconds) => {
      steps.push(step_seconds);
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(steps.length).toBeGreaterThan(0);

    loop.set_running(false);
    const paused_count = steps.length;
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(steps.length).toBe(paused_count);

    loop.set_running(true);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(steps.length).toBeGreaterThan(paused_count);
    expect(steps[paused_count]).toBe(0);

    loop.dispose();
  });
});
