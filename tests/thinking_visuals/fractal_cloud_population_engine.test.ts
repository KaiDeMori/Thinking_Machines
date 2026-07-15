import { describe, it, expect } from "vitest";

import {
  create_fractal_cloud_population_engine,
  type Cloud_core,
  type Fractal_cloud_population_adapter,
  type Population_settings,
  type Sim_phase,
} from "@src/thinking_visuals/visuals/fractal_cloud_population_engine";

function make_settings(overrides: Partial<Population_settings> = {}): Population_settings {
  return {
    target_cloud_count: 4,
    scale_min: 1,
    scale_max: 1,
    drift_pixels_per_second: 10,
    bob_min_pixels: 0,
    bob_max_pixels: 0,
    ...overrides,
  };
}

function make_harness(reach = 50) {
  const removed: Cloud_core[] = [];
  const phases: Sim_phase[] = [];
  const adapter: Fractal_cloud_population_adapter<Cloud_core, Population_settings> = {
    build(core) {
      return core;
    },
    place() {},
    add() {},
    remove(cloud) {
      removed.push(cloud);
    },
    effect_reach_pixels() {
      return reach;
    },
  };
  const engine = create_fractal_cloud_population_engine(adapter, 1, make_settings(), (phase) => {
    phases.push(phase);
  });
  return { engine, removed, phases };
}

describe("fractal_cloud_population_engine", () => {
  it("starts idle with no clouds and never spawns before a resize", () => {
    const { engine } = make_harness();
    engine.begin_ramp_up();
    engine.step(1);
    expect(engine.read_clouds()).toHaveLength(0);
  });

  it("ramps population up over the ramp duration, then switches to running", () => {
    const { engine, phases } = make_harness();
    engine.resize(1000, 600);
    engine.begin_ramp_up();

    // Halfway through the 2s ramp, the target is half of 4, rounded.
    engine.step(1);
    expect(engine.read_clouds()).toHaveLength(2);

    // The remaining half of the ramp reaches the full target and flips the phase.
    engine.step(1);
    expect(engine.read_clouds()).toHaveLength(4);
    expect(phases).toContain("running");
  });

  it("reconcile_population moves the count to the target instantly in both directions", () => {
    const { engine } = make_harness();
    engine.resize(800, 400);
    engine.set_settings(make_settings({ target_cloud_count: 3 }));
    engine.reconcile_population();
    expect(engine.read_clouds()).toHaveLength(3);

    engine.set_settings(make_settings({ target_cloud_count: 1 }));
    engine.reconcile_population();
    expect(engine.read_clouds()).toHaveLength(1);
  });

  it("defers a respawn requested before the first resize, then runs it once sized", () => {
    const { engine } = make_harness();
    engine.respawn_clouds();
    expect(engine.read_clouds()).toHaveLength(0);

    engine.resize(800, 400);
    expect(engine.read_clouds()).toHaveLength(4);
  });

  it("despawns a cloud once it drifts past the effect reach, and stops replacing it once ramping down", () => {
    const { engine, removed, phases } = make_harness(50);
    engine.resize(800, 400);
    engine.set_settings(make_settings({ target_cloud_count: 1, drift_pixels_per_second: 100_000 }));
    engine.reconcile_population();
    expect(engine.read_clouds()).toHaveLength(1);

    engine.begin_ramp_down();
    engine.step(1);
    expect(engine.read_clouds()).toHaveLength(0);
    expect(removed).toHaveLength(1);
    expect(phases).toContain("stopped");
  });

  it("reset clears the population and returns to idle", () => {
    const { engine, phases } = make_harness();
    engine.resize(800, 400);
    engine.begin_ramp_up();
    engine.step(2);
    expect(engine.read_clouds().length).toBeGreaterThan(0);

    engine.reset();
    expect(engine.read_clouds()).toHaveLength(0);
    expect(phases[phases.length - 1]).toBe("idle");
  });
});
