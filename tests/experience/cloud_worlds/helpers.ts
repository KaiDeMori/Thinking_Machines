import type { Style_context } from "@src/thinking_visuals/custom_style_controller";
import {
  create_clouds_in_the_sky,
  default_clouds_in_the_sky_settings,
  type Active_clouds_in_the_sky,
  type Clouds_in_the_sky_settings,
} from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import {
  create_fractal_clouds,
  default_fractal_clouds_settings,
  type Active_fractal_clouds,
  type Fractal_clouds_settings,
} from "@src/thinking_visuals/visuals/fractal_clouds";
import {
  create_fractal_clouds_WebGL,
  default_fractal_clouds_WebGL_settings,
  type Active_fractal_clouds_WebGL,
  type Fractal_clouds_WebGL_settings,
} from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";

const fixed_seed = 4242;

export type Cloud_world_id = "clouds_in_the_sky" | "fractal_clouds" | "fractal_clouds_WebGL";
type Cloud_world = Active_clouds_in_the_sky | Active_fractal_clouds | Active_fractal_clouds_WebGL;
type Panel_name = "meadow" | "clouds" | "actions";

export function must_find<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (found === null) throw new Error(`Nothing matches ${selector}.`);
  return found;
}

export function press_key(key: string, target: EventTarget = document.body): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true }));
}

interface World_parts {
  style_context?: Style_context;
  overrides?: Record<string, unknown>;
}

function create_cloud_world(world_id: Cloud_world_id, parts: World_parts = {}): Cloud_world {
  const style_context: Style_context = parts.style_context ?? { origin: "shipped" };
  switch (world_id) {
    case "clouds_in_the_sky":
      return create_clouds_in_the_sky(
        { ...default_clouds_in_the_sky_settings(), ...parts.overrides } as Clouds_in_the_sky_settings,
        fixed_seed,
        style_context,
      );
    case "fractal_clouds":
      return create_fractal_clouds(
        { ...default_fractal_clouds_settings(), ...parts.overrides } as Fractal_clouds_settings,
        fixed_seed,
        style_context,
      );
    case "fractal_clouds_WebGL":
      return create_fractal_clouds_WebGL(
        { ...default_fractal_clouds_WebGL_settings(), ...parts.overrides } as Fractal_clouds_WebGL_settings,
        fixed_seed,
        style_context,
      );
  }
}

export interface Mounted_world {
  world_id: Cloud_world_id;
  world: Cloud_world;
  shadow_root: ShadowRoot;
}

const mounted_worlds: Mounted_world[] = [];

export function mount_cloud_world(world_id: Cloud_world_id, parts: World_parts = {}): Mounted_world {
  const world = create_cloud_world(world_id, parts);
  document.body.append(world.element);
  const shadow_root = world.element.shadowRoot;
  if (shadow_root === null) throw new Error(`${world_id} has no shadow root.`);
  const mounted: Mounted_world = { world_id, world, shadow_root };
  mounted_worlds.push(mounted);
  return mounted;
}

export function unmount_cloud_world(mounted: Mounted_world): void {
  mounted.world.dispose();
  mounted_worlds.splice(mounted_worlds.indexOf(mounted), 1);
}

export function panel_of(mounted: Mounted_world, panel_name: Panel_name): HTMLElement {
  return must_find(mounted.shadow_root, `.world-panel--${panel_name}`);
}

export function control_rows_of(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(".world-panel__row, .world-panel__check"));
}

export function prepare_a_fresh_browser(): void {
  window.localStorage.clear();
  // Every world starts its frame loop as it is built. No frame ever comes, so no world steps in these tests.
  vi.stubGlobal("requestAnimationFrame", (): number => 0);
  vi.stubGlobal("cancelAnimationFrame", (): void => {});
}

export function clean_up_after_the_test(): void {
  for (const mounted of mounted_worlds.splice(0)) mounted.world.dispose();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
}
