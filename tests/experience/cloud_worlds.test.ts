import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { apply_theme } from "@src/theme/theme_application";
import { theme_ids } from "@src/theme/theme_catalog";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { write_theme } from "@src/storage/preference_store";
import { count_records } from "@src/storage/seam/database_seam";
import { build_custom_style_record, type Stored_custom_style } from "@src/storage/custom_style_store";
import { begin_edit, begin_save_new, type Style_context } from "@src/thinking_visuals/custom_style_controller";
import {
  open_custom_style_dialog,
  type Custom_style_dialog_options,
  type Custom_style_dialog_result,
} from "@src/thinking_visuals/custom_style_dialog";
import {
  all_custom_styles,
  custom_styles_for_world,
  delete_custom_style,
  load_custom_styles,
  save_new_custom_style,
  update_custom_style,
} from "@src/thinking_visuals/custom_styles";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { fractal_clouds_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_controls";
import { fractal_clouds_WebGL_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_WebGL_controls";
import { create_performance_hint } from "@src/thinking_visuals/performance_hint";
import type { Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";
import { thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import { judge_hotkey_entry } from "@src/thinking_visuals/thinking_visual_hotkeys";
import {
  build_thinking_visual_shelf,
  custom_style_buttons,
  shipped_buttons_for_world,
} from "@src/thinking_visuals/thinking_visual_shelf";
import { canvas_to_blob, paint_thumbnail } from "@src/thinking_visuals/thumbnail/thumbnail";
import {
  capped_frames_per_second,
  create_capped_frame_loop,
  type Motion_timing,
} from "@src/thinking_visuals/visuals/capped_frame_loop";
import {
  create_clouds_in_the_sky,
  default_clouds_in_the_sky_settings,
  shipped_cloud_modes,
  type Active_clouds_in_the_sky,
  type Clouds_in_the_sky_settings,
} from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import {
  create_fractal_cloud_gl_renderer,
  type Fractal_gl_renderer_settings,
  type Gl_cloud,
  type Gl_context_state,
} from "@src/thinking_visuals/visuals/fractal_cloud_gl_renderer";
import {
  create_fractal_clouds,
  default_fractal_clouds_settings,
  shipped_fractal_styles,
  type Active_fractal_clouds,
  type Fractal_clouds_settings,
} from "@src/thinking_visuals/visuals/fractal_clouds";
import {
  create_fractal_clouds_WebGL,
  default_fractal_clouds_WebGL_settings,
  shipped_fractal_WebGL_styles,
  type Active_fractal_clouds_WebGL,
  type Fractal_clouds_WebGL_settings,
} from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";
import { create_meadow, default_meadow_settings, type Meadow, type Meadow_settings } from "@src/thinking_visuals/visuals/meadow";
import type { Meadow_paint_message } from "@src/thinking_visuals/visuals/meadow_paint_protocol";

interface Recorded_gl_cloud {
  center_x: number;
  screen_y: number;
  half_width: number;
  half_height: number;
  circles: Array<{ local_x: number; local_y: number; radius: number }>;
}

interface Recorded_gl_draw {
  canvas: HTMLCanvasElement;
  phase_pixels: number;
  clouds: Recorded_gl_cloud[];
}

const gl_draw_log = vi.hoisted(() => ({ draws: [] as Recorded_gl_draw[] }));
const visual_notice_log = vi.hoisted(() => ({ entries: [] as Array<{ world_id: string; detail: string }> }));
const custom_style_reads = vi.hoisted(() => ({
  replacement: undefined as (() => Promise<Stored_custom_style[]>) | undefined,
}));

vi.mock("@src/thinking_visuals/visuals/fractal_cloud_gl_renderer", async (import_original) => {
  const original = await import_original<typeof import("@src/thinking_visuals/visuals/fractal_cloud_gl_renderer")>();
  return {
    ...original,
    create_fractal_cloud_gl_renderer(
      canvas: HTMLCanvasElement,
      on_context_state_change?: (state: Gl_context_state) => void,
    ) {
      const renderer = original.create_fractal_cloud_gl_renderer(canvas, on_context_state_change);
      return {
        ...renderer,
        draw(clouds: readonly Gl_cloud[], phase_pixels: number, settings: Fractal_gl_renderer_settings) {
          gl_draw_log.draws.push({
            canvas,
            phase_pixels,
            clouds: clouds.map((cloud) => ({
              center_x: cloud.center_x,
              screen_y: cloud.screen_y,
              half_width: cloud.half_width,
              half_height: cloud.half_height,
              circles: cloud.circles.map((circle) => ({
                local_x: circle.local_x,
                local_y: circle.local_y,
                radius: circle.radius,
              })),
            })),
          });
          renderer.draw(clouds, phase_pixels, settings);
        },
      };
    },
  };
});

vi.mock("@src/diagnostics/file_log", async (import_original) => {
  const original = await import_original<typeof import("@src/diagnostics/file_log")>();
  return {
    ...original,
    log_thinking_visual_notice(parts: { world_id: string; detail: string }) {
      visual_notice_log.entries.push(parts);
      original.log_thinking_visual_notice(parts);
    },
  };
});

vi.mock("@src/storage/custom_style_store", async (import_original) => {
  const original = await import_original<typeof import("@src/storage/custom_style_store")>();
  return {
    ...original,
    read_all_custom_styles: () =>
      custom_style_reads.replacement ? custom_style_reads.replacement() : original.read_all_custom_styles(),
  };
});

const frame_interval_milliseconds = 1000 / 30;
const fixed_seed = 4242;
const sky_width_pixels = 1200;
const sky_height_pixels = 700;
const frames_past_ramp_up = 70;
// Most panel scenarios open a panel while the sky is still ramping up, because that respawns every cloud across the visible sky; a sky past its ramp-up keeps clouds waiting off-screen to the right that the simulation re-rolls on every update, even in a hold, so comparing every cloud between frames would fail.
const frames_into_ramp_up = 5;
const cloud_world_ids = ["clouds_in_the_sky", "fractal_clouds", "fractal_clouds_WebGL"] as const;

type Cloud_world_id = (typeof cloud_world_ids)[number];
type Cloud_world = Active_clouds_in_the_sky | Active_fractal_clouds | Active_fractal_clouds_WebGL;
type Panel_name = "meadow" | "clouds" | "actions";

interface Frame_clock {
  deliver_frame_at(timestamp_milliseconds: number): void;
  deliver_frames(frame_count: number, interval_milliseconds: number): void;
  advance_clock(milliseconds: number): void;
  current_milliseconds(): number;
}

function install_frame_clock(): Frame_clock {
  let current = 100_000;
  let next_handle = 1;
  const pending = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback): number => {
    const handle = next_handle;
    next_handle += 1;
    pending.set(handle, callback);
    return handle;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number): void => {
    pending.delete(handle);
  });
  vi.spyOn(performance, "now").mockImplementation(() => current);

  function deliver_frame_at(timestamp_milliseconds: number): void {
    current = timestamp_milliseconds;
    for (const handle of Array.from(pending.keys())) {
      const callback = pending.get(handle);
      if (callback === undefined) continue;
      pending.delete(handle);
      callback(timestamp_milliseconds);
    }
  }

  return {
    deliver_frame_at,
    deliver_frames(frame_count, interval_milliseconds) {
      for (let frame = 0; frame < frame_count; frame += 1) deliver_frame_at(current + interval_milliseconds);
    },
    advance_clock(milliseconds) {
      current += milliseconds;
    },
    current_milliseconds: () => current,
  };
}

class Controllable_resize_observer {
  static readonly registrations: Array<{ target: Element; observer: Controllable_resize_observer }> = [];
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element): void {
    Controllable_resize_observer.registrations.push({ target, observer: this });
  }

  unobserve(): void {}

  disconnect(): void {
    const remaining = Controllable_resize_observer.registrations.filter((registration) => registration.observer !== this);
    Controllable_resize_observer.registrations.splice(0, Controllable_resize_observer.registrations.length, ...remaining);
  }

  report(target: Element, width: number, height: number): void {
    const entry = { target, contentRect: { width, height } } as unknown as ResizeObserverEntry;
    this.callback([entry], this as unknown as ResizeObserver);
  }
}

function report_size(target: Element, width: number, height: number): void {
  for (const registration of Controllable_resize_observer.registrations) {
    if (registration.target === target) registration.observer.report(target, width, height);
  }
}

class Paint_worker_stub {
  static readonly instances: Paint_worker_stub[] = [];
  readonly script_url: string | URL;
  readonly worker_options: WorkerOptions | undefined;
  readonly posted_messages: unknown[] = [];
  readonly transfer_lists: Transferable[][] = [];
  terminated = false;

  constructor(script_url: string | URL, worker_options?: WorkerOptions) {
    this.script_url = script_url;
    this.worker_options = worker_options;
    Paint_worker_stub.instances.push(this);
  }

  postMessage(message: unknown, transfer: Transferable[] = []): void {
    this.posted_messages.push(message);
    this.transfer_lists.push(transfer);
  }

  terminate(): void {
    this.terminated = true;
  }
}

const offscreen_canvas_stub = { kind: "offscreen canvas stub" };

function install_paint_worker_stub(): void {
  vi.stubGlobal("Worker", Paint_worker_stub);
  Object.defineProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen", {
    value: () => offscreen_canvas_stub,
    configurable: true,
    writable: true,
  });
}

interface Flora_scales {
  grass_scale: number;
  flower_scale: number;
}

function flora_scales_posted_to(worker: Paint_worker_stub): Flora_scales[] {
  return worker.posted_messages
    .map((message) => message as Meadow_paint_message)
    .flatMap((message) =>
      message.kind === "canvas" ? [] : [{ grass_scale: message.grass_scale, flower_scale: message.flower_scale }],
    );
}

function latest_flora_scales(worker: Paint_worker_stub): Flora_scales {
  const latest = flora_scales_posted_to(worker).at(-1);
  if (latest === undefined) throw new Error("The meadow has posted no flora scales.");
  return latest;
}

function latest_paint_worker(): Paint_worker_stub {
  const worker = Paint_worker_stub.instances.at(-1);
  if (worker === undefined) throw new Error("The test installed no paint worker stub.");
  return worker;
}

const cleanups: Array<() => void> = [];

interface Context_request {
  canvas: HTMLCanvasElement;
  context_identifier: string;
}

function stub_canvas_get_context(answer: (request: Context_request) => unknown): Context_request[] {
  const requests: Context_request[] = [];
  const previous = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, context_identifier: string): unknown {
    const request = { canvas: this, context_identifier };
    requests.push(request);
    return answer(request) ?? null;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  cleanups.push(() => {
    HTMLCanvasElement.prototype.getContext = previous;
  });
  return requests;
}

interface Recorded_call {
  name: string;
  call_arguments: unknown[];
}

interface Recording_context {
  context: CanvasRenderingContext2D;
  calls: Recorded_call[];
}

function create_recording_context(): Recording_context {
  const calls: Recorded_call[] = [];

  class Gradient_stub {
    readonly gradient_signature: string;

    constructor(gradient_signature: string) {
      this.gradient_signature = gradient_signature;
    }

    addColorStop(offset: number, color: string): void {
      calls.push({ name: "addColorStop", call_arguments: [this.gradient_signature, offset, color] });
    }
  }

  const context = new Proxy<Record<string, unknown>>(
    {},
    {
      get(target, property) {
        if (typeof property === "symbol" || property in target) return Reflect.get(target, property);
        if (property === "createLinearGradient" || property === "createRadialGradient") {
          return (...call_arguments: unknown[]) => {
            calls.push({ name: property, call_arguments });
            return new Gradient_stub(`${property}(${call_arguments.join(",")})`);
          };
        }
        return (...call_arguments: unknown[]) => {
          calls.push({ name: property, call_arguments });
        };
      },
      set(target, property, value) {
        if (typeof property === "string") calls.push({ name: `set ${property}`, call_arguments: [value] });
        return Reflect.set(target, property, value);
      },
    },
  );
  return { context: context as unknown as CanvasRenderingContext2D, calls };
}

function install_recording_canvas_contexts(): Map<HTMLCanvasElement, Recording_context> {
  const recordings = new Map<HTMLCanvasElement, Recording_context>();
  stub_canvas_get_context((request) => {
    if (request.context_identifier !== "2d") return null;
    let recording = recordings.get(request.canvas);
    if (recording === undefined) {
      recording = create_recording_context();
      recordings.set(request.canvas, recording);
    }
    return recording.context;
  });
  return recordings;
}

function create_fake_WebGL_context(): object {
  const accept_anything = (): object => ({});
  return {
    createShader: accept_anything,
    shaderSource() {},
    compileShader() {},
    getShaderParameter: () => true,
    getShaderInfoLog: () => "",
    deleteShader() {},
    createProgram: accept_anything,
    attachShader() {},
    linkProgram() {},
    getProgramParameter: () => true,
    getProgramInfoLog: () => "",
    useProgram() {},
    createBuffer: accept_anything,
    bindBuffer() {},
    bufferData() {},
    getAttribLocation: () => 0,
    enableVertexAttribArray() {},
    vertexAttribPointer() {},
    getUniformLocation: accept_anything,
    viewport() {},
    deleteProgram() {},
    deleteBuffer() {},
    deleteTexture() {},
    getExtension: () => null,
  };
}

function must_find<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (found === null) throw new Error(`Nothing matches ${selector}.`);
  return found;
}

function find_button(root: ParentNode, label_start: string): HTMLButtonElement {
  const button = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((candidate) =>
    candidate.textContent?.startsWith(label_start),
  );
  if (button === undefined) throw new Error(`No button starts with ${label_start}.`);
  return button;
}

function press_key(key: string, target: EventTarget = document.body, modifiers: KeyboardEventInit = {}): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true, ...modifiers }));
}

function set_range_input(input: HTMLInputElement, value: number): void {
  input.value = String(value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function let_pending_work_finish(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

interface World_parts {
  seed?: number;
  style_context?: Style_context;
  overrides?: Record<string, unknown>;
}

function create_cloud_world(world_id: Cloud_world_id, parts: World_parts = {}): Cloud_world {
  const seed = parts.seed ?? fixed_seed;
  const style_context: Style_context = parts.style_context ?? { origin: "shipped" };
  switch (world_id) {
    case "clouds_in_the_sky":
      return create_clouds_in_the_sky(
        { ...default_clouds_in_the_sky_settings(), ...parts.overrides } as Clouds_in_the_sky_settings,
        seed,
        style_context,
      );
    case "fractal_clouds":
      return create_fractal_clouds(
        { ...default_fractal_clouds_settings(), ...parts.overrides } as Fractal_clouds_settings,
        seed,
        style_context,
      );
    case "fractal_clouds_WebGL":
      return create_fractal_clouds_WebGL(
        { ...default_fractal_clouds_WebGL_settings(), ...parts.overrides } as Fractal_clouds_WebGL_settings,
        seed,
        style_context,
      );
  }
}

interface Mounted_world {
  world_id: Cloud_world_id;
  world: Cloud_world;
  shadow_root: ShadowRoot;
  paint_worker: Paint_worker_stub | undefined;
}

const mounted_worlds: Mounted_world[] = [];
const tracked_visuals: Array<{ dispose(): void }> = [];

function mount_cloud_world(world_id: Cloud_world_id, parts: World_parts = {}): Mounted_world {
  const workers_before = Paint_worker_stub.instances.length;
  const world = create_cloud_world(world_id, parts);
  document.body.append(world.element);
  const shadow_root = world.element.shadowRoot;
  if (shadow_root === null) throw new Error(`${world_id} has no shadow root.`);
  const mounted: Mounted_world = {
    world_id,
    world,
    shadow_root,
    paint_worker: Paint_worker_stub.instances[workers_before],
  };
  mounted_worlds.push(mounted);
  return mounted;
}

function mount_all_cloud_worlds(parts: World_parts = {}): Mounted_world[] {
  return cloud_world_ids.map((world_id) => mount_cloud_world(world_id, parts));
}

const sky_stage_selectors: Record<Cloud_world_id, string> = {
  clouds_in_the_sky: ".clouds-scene__sky-clouds",
  fractal_clouds: ".fractal-clouds__sky",
  fractal_clouds_WebGL: ".fractal-clouds__sky",
};

function sky_stage_of(mounted: Mounted_world): HTMLElement {
  return must_find(mounted.shadow_root, sky_stage_selectors[mounted.world_id]);
}

// Only the sky stage gets a size: a sized meadow would sample its hill outlines through SVG path methods that jsdom does not implement.
function give_sky_a_size(mounted: Mounted_world): void {
  report_size(sky_stage_of(mounted), sky_width_pixels, sky_height_pixels);
}

function start_worlds(worlds: readonly Mounted_world[], frame_count: number): void {
  for (const mounted of worlds) {
    give_sky_a_size(mounted);
    mounted.world.start();
  }
  frame_clock.deliver_frames(frame_count, frame_interval_milliseconds);
}

function settings_of(mounted: Mounted_world): Record<string, number | boolean | string> {
  return mounted.world.read_settings() as unknown as Record<string, number | boolean | string>;
}

function number_setting_of(mounted: Mounted_world, name: string): number {
  const value = settings_of(mounted)[name];
  if (typeof value !== "number") throw new Error(`${name} is not a number setting.`);
  return value;
}

function flora_scales_of(mounted: Mounted_world): Flora_scales {
  if (mounted.paint_worker === undefined) throw new Error("The test installed no paint worker stub.");
  return latest_flora_scales(mounted.paint_worker);
}

interface Sky_observation {
  population: number;
  positions: string[];
  visible_positions: string[];
  noise_phase: string;
}

function observe_sky(mounted: Mounted_world): Sky_observation {
  if (mounted.world_id === "clouds_in_the_sky") {
    const clouds = Array.from(mounted.shadow_root.querySelectorAll<HTMLElement>(".clouds-scene__cloud"));
    const positions = clouds.map((cloud) => cloud.style.transform);
    return {
      population: clouds.length,
      positions,
      visible_positions: positions.filter((position) => Number(/^translate3d\((-?[\d.]+)px/.exec(position)?.[1]) < sky_width_pixels),
      noise_phase: "",
    };
  }
  if (mounted.world_id === "fractal_clouds") {
    const noise_frame = must_find(mounted.shadow_root, ".fractal-clouds__noise-frame");
    const noise_shift = translation_of(noise_frame).x;
    const clouds = Array.from(noise_frame.children);
    return {
      population: clouds.length,
      positions: clouds.map((cloud) => cloud.getAttribute("transform") ?? ""),
      visible_positions: clouds
        .filter((cloud) => translation_of(cloud).x + noise_shift < sky_width_pixels)
        .map((cloud) => cloud.getAttribute("transform") ?? ""),
      noise_phase: noise_frame.getAttribute("transform") ?? "",
    };
  }
  const sky_canvas = must_find<HTMLCanvasElement>(mounted.shadow_root, "canvas.fractal-clouds__canvas");
  const last_draw = gl_draw_log.draws.filter((draw) => draw.canvas === sky_canvas).at(-1);
  if (last_draw === undefined) throw new Error("The WebGL world has not drawn a frame yet.");
  const describe_position = (cloud: Recorded_gl_cloud): string => `${cloud.center_x.toFixed(3)},${cloud.screen_y.toFixed(3)}`;
  return {
    population: last_draw.clouds.length,
    positions: last_draw.clouds.map(describe_position),
    visible_positions: last_draw.clouds
      .filter((cloud) => cloud.center_x - cloud.half_width < sky_width_pixels)
      .map(describe_position),
    noise_phase: String(last_draw.phase_pixels),
  };
}

function panel_of(mounted: Mounted_world, panel_name: Panel_name): HTMLElement {
  return must_find(mounted.shadow_root, `.world-panel--${panel_name}`);
}

function control_rows_of(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(".world-panel__row, .world-panel__check"));
}

function visible_control_rows_of(panel: HTMLElement): HTMLElement[] {
  return control_rows_of(panel).filter((row) => !row.hidden);
}

function find_control_row(mounted: Mounted_world, panel_name: "meadow" | "clouds", label: string): HTMLElement {
  const row = control_rows_of(panel_of(mounted, panel_name)).find(
    (candidate) => candidate.querySelector(".world-panel__label")?.textContent === label,
  );
  if (row === undefined) throw new Error(`No ${panel_name} control is labelled ${label}.`);
  return row;
}

interface Roster_entry {
  kind: string;
  label: string;
  panel: "meadow" | "clouds";
  friendly: boolean;
  field?: string;
  min_field?: string;
}

function roster_of(world_id: Cloud_world_id): Roster_entry[] {
  switch (world_id) {
    case "clouds_in_the_sky":
      return clouds_in_the_sky_panel_controls({ base_cloud_width: 1, fastest_cloud_drift_pixels_per_second: 1 });
    case "fractal_clouds":
      return fractal_clouds_panel_controls({ base_cloud_width: 1 });
    case "fractal_clouds_WebGL":
      return fractal_clouds_WebGL_panel_controls({ base_cloud_width: 1 });
  }
}

function roster_label_of(world_id: Cloud_world_id, field: string): string {
  const entry = roster_of(world_id).find(
    (candidate) => candidate.field === field || candidate.min_field === field,
  );
  if (entry === undefined) throw new Error(`${world_id} has no control for ${field}.`);
  return entry.label;
}


function unmount_cloud_world(mounted: Mounted_world): void {
  mounted.world.dispose();
  mounted_worlds.splice(mounted_worlds.indexOf(mounted), 1);
}

function control_input_of(mounted: Mounted_world, field: string): HTMLInputElement {
  const entry = roster_of(mounted.world_id).find((candidate) => candidate.field === field || candidate.min_field === field);
  if (entry === undefined) throw new Error(`${mounted.world_id} has no control for ${field}.`);
  return must_find<HTMLInputElement>(find_control_row(mounted, entry.panel, entry.label), "input");
}

function cloud_count_input_of(mounted: Mounted_world): HTMLInputElement {
  return control_input_of(mounted, "target_cloud_count");
}

async function read_stored_custom_style_records(): Promise<Array<Record<string, unknown>>> {
  const database = await open_personal_data_database();
  try {
    const store = database.transaction(custom_styles_store_name, "readonly").objectStore(custom_styles_store_name);
    return (await await_request(store.getAll())) as Array<Record<string, unknown>>;
  } finally {
    database.close();
  }
}

function make_emblem_blob(): Blob {
  return new Blob(["emblem"], { type: "image/webp" });
}

async function save_style(parts: {
  world_id?: string;
  display_name: string;
  hotkey?: string;
  settings?: object;
  image_blob?: Blob;
}): ReturnType<typeof save_new_custom_style> {
  return save_new_custom_style({
    world_id: parts.world_id ?? "clouds_in_the_sky",
    display_name: parts.display_name,
    hotkey: parts.hotkey,
    settings: parts.settings ?? default_clouds_in_the_sky_settings(),
    image_blob: parts.image_blob ?? make_emblem_blob(),
  });
}

interface Dialog_parts {
  dialog: HTMLDialogElement;
  name_input: HTMLInputElement;
  hotkey_input: HTMLInputElement;
  hotkey_row: HTMLElement;
  hotkey_message: HTMLElement;
  reroll_button: HTMLButtonElement;
  preview_canvas: HTMLCanvasElement;
  cancel_button: HTMLButtonElement;
  save_button: HTMLButtonElement;
  delete_button: HTMLButtonElement | null;
}

function dialog_parts_in(root: ParentNode): Dialog_parts {
  const dialog = must_find<HTMLDialogElement>(root, "dialog.custom-style-dialog");
  return {
    dialog,
    name_input: must_find(dialog, ".custom-style-dialog__name"),
    hotkey_input: must_find(dialog, ".custom-style-dialog__hotkey"),
    hotkey_row: must_find(dialog, ".custom-style-dialog__hotkey-row"),
    hotkey_message: must_find(dialog, ".custom-style-dialog__hotkey-message"),
    reroll_button: must_find(dialog, ".custom-style-dialog__reroll"),
    preview_canvas: must_find(dialog, ".custom-style-dialog__preview"),
    cancel_button: must_find(dialog, ".custom-style-dialog__cancel"),
    save_button: must_find(dialog, ".custom-style-dialog__save"),
    delete_button: dialog.querySelector<HTMLButtonElement>(".custom-style-dialog__delete"),
  };
}

function type_name(parts: Dialog_parts, text: string): void {
  parts.name_input.value = text;
  parts.name_input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_key_in_hotkey_field(parts: Dialog_parts, key: string, modifiers: KeyboardEventInit = {}): void {
  press_key(key, parts.hotkey_input, modifiers);
}

function open_test_dialog(overrides: Partial<Custom_style_dialog_options> = {}): {
  parts: Dialog_parts;
  result: Promise<Custom_style_dialog_result>;
} {
  const host = document.createElement("div");
  document.body.append(host);
  const result = open_custom_style_dialog({
    host,
    world_id: "clouds_in_the_sky",
    settings: default_clouds_in_the_sky_settings(),
    mode: "create",
    hotkey_owners: new Map<string, string>(),
    ...overrides,
  });
  return { parts: dialog_parts_in(host), result };
}

function grow_meadow(meadow: Meadow, seconds: number): void {
  for (let second = 0; second < seconds; second += 1) {
    frame_clock.advance_clock(1000);
    meadow.step(1);
  }
}

const visual_context_stub: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

let frame_clock: Frame_clock;
const canvas_blob_requests: Array<{ type: string | undefined; quality: unknown; blob: Blob }> = [];

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  window.localStorage.clear();
  frame_clock = install_frame_clock();
  Controllable_resize_observer.registrations.length = 0;
  vi.stubGlobal("ResizeObserver", Controllable_resize_observer);
  Paint_worker_stub.instances.length = 0;
  gl_draw_log.draws.length = 0;
  visual_notice_log.entries.length = 0;
  canvas_blob_requests.length = 0;
  custom_style_reads.replacement = undefined;
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type, quality) => {
    const blob = new Blob(["emblem"], { type: type ?? "image/png" });
    canvas_blob_requests.push({ type, quality, blob });
    callback(blob);
  });
  await load_custom_styles();
});

afterEach(() => {
  for (const mounted of mounted_worlds.splice(0)) mounted.world.dispose();
  for (const visual of tracked_visuals.splice(0)) visual.dispose();
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
  document.body.replaceChildren();
  document.documentElement.removeAttribute("data-theme");
  Reflect.deleteProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function record_growth_per_second(settings: Meadow_settings, seconds: number): Flora_scales[] {
  const meadow = create_meadow(settings, fixed_seed);
  const worker = Paint_worker_stub.instances.at(-1);
  if (worker === undefined) throw new Error("The test installed no paint worker stub.");
  meadow.start();
  const scales: Flora_scales[] = [latest_flora_scales(worker)];
  for (let second = 1; second <= seconds; second += 1) {
    grow_meadow(meadow, 1);
    scales.push(latest_flora_scales(worker));
  }
  meadow.dispose();
  return scales;
}

function translation_of(element: Element): { x: number; y: number } {
  const match = /^translate\((-?[\d.]+), (-?[\d.]+)\)$/.exec(element.getAttribute("transform") ?? "");
  if (match === null) throw new Error("The element carries no translate transform.");
  return { x: Number(match[1]), y: Number(match[2]) };
}

// The SVG world writes positions and radii with one decimal, so the same cloud differs from the exact WebGL value by at most half a tenth.
const SVG_rounding_tolerance = 0.1;

describe("The worlds", () => {
  test("Each cloud world is a full-viewport scene grounded by the shared meadow.", () => {
    const hill_counts = Object.fromEntries(
      cloud_world_ids.map((world_id) => [
        world_id,
        mount_cloud_world(world_id).shadow_root.querySelectorAll(".meadow .meadow__hills").length,
      ]),
    );

    expect(hill_counts).toEqual({ clouds_in_the_sky: 1, fractal_clouds: 1, fractal_clouds_WebGL: 1 });
  });

  test("`clouds_in_the_sky` is the Bliss-style sky with its shipped modes.", () => {
    const clouds_visual = thinking_visuals.find((visual) => visual.world_id === "clouds_in_the_sky");
    if (clouds_visual === undefined) throw new Error("The catalog has no clouds_in_the_sky.");
    const buttons = shipped_buttons_for_world(clouds_visual);
    const modes = shipped_cloud_modes();
    const started_settings = buttons.map((button) => {
      const world = button.visual.create(visual_context_stub) as Active_clouds_in_the_sky;
      tracked_visuals.push(world);
      return world.read_settings();
    });

    expect({
      has_modes: modes.length > 0,
      style_ids: buttons.map((button) => button.style_id),
      captions: buttons.map((button) => button.caption),
      started_settings,
    }).toEqual({
      has_modes: true,
      style_ids: modes.map((mode) => mode.style_id),
      captions: modes.map((mode) => mode.display_name),
      started_settings: modes.map((mode) => mode.settings),
    });
  });

  test("`fractal_clouds` draws photoreal cloud edges displaced by one whole-sky noise field.", () => {
    const mounted = mount_cloud_world("fractal_clouds", { overrides: { target_cloud_count: 4 } });
    give_sky_a_size(mounted);
    mounted.world.respawn_clouds();
    const noise_frames = mounted.shadow_root.querySelectorAll("g[filter]");
    const puffs = Array.from(mounted.shadow_root.querySelectorAll("circle"));

    expect({
      displacement_filters: mounted.shadow_root.querySelectorAll("feDisplacementMap").length,
      noise_frames: noise_frames.length,
      clouds_in_the_noise_frame: noise_frames[0]?.children.length,
      has_puffs: puffs.length > 0,
      puffs_outside_the_noise_frame: puffs.filter((puff) => puff.closest("g[filter]") === null).length,
    }).toEqual({
      displacement_filters: 1,
      noise_frames: 1,
      clouds_in_the_noise_frame: 4,
      has_puffs: true,
      puffs_outside_the_noise_frame: 0,
    });
  });

  test("`fractal_clouds_WebGL` draws the same clouds as `fractal_clouds`.", () => {
    const shared_sky = { target_cloud_count: 5, bob_min_pixels: 2, bob_max_pixels: 9 };
    const SVG_world = mount_cloud_world("fractal_clouds", { overrides: shared_sky });
    const gl_world = mount_cloud_world("fractal_clouds_WebGL", { overrides: shared_sky });
    for (const mounted of [SVG_world, gl_world]) {
      give_sky_a_size(mounted);
      mounted.world.respawn_clouds();
    }
    frame_clock.deliver_frames(1, frame_interval_milliseconds);

    const SVG_clouds = Array.from(SVG_world.shadow_root.querySelectorAll("g[filter] > g"));
    const gl_canvas = must_find<HTMLCanvasElement>(gl_world.shadow_root, "canvas.fractal-clouds__canvas");
    const gl_clouds = gl_draw_log.draws.filter((draw) => draw.canvas === gl_canvas).at(-1)?.clouds ?? [];
    const differences = SVG_clouds.flatMap((SVG_cloud, cloud_index) => {
      const gl_cloud = gl_clouds[cloud_index];
      if (gl_cloud === undefined) return [Infinity];
      const SVG_circles = Array.from(SVG_cloud.querySelectorAll("circle"));
      if (SVG_circles.length !== gl_cloud.circles.length) return [Infinity];
      const position = translation_of(SVG_cloud);
      return [
        Math.abs(position.x + gl_cloud.half_width - gl_cloud.center_x),
        Math.abs(position.y + gl_cloud.half_height - gl_cloud.screen_y),
        ...SVG_circles.flatMap((SVG_circle, circle_index) => {
          const gl_circle = gl_cloud.circles[circle_index];
          return [
            Math.abs(Number(SVG_circle.getAttribute("cx")) - (gl_circle.local_x + gl_cloud.half_width)),
            Math.abs(Number(SVG_circle.getAttribute("cy")) - (gl_circle.local_y + gl_cloud.half_height)),
            Math.abs(Number(SVG_circle.getAttribute("r")) - gl_circle.radius),
          ];
        }),
      ];
    });

    expect({
      cloud_counts: [SVG_clouds.length, gl_clouds.length],
      geometry_matches_within_SVG_rounding: Math.max(...differences) < SVG_rounding_tolerance,
    }).toEqual({ cloud_counts: [5, 5], geometry_matches_within_SVG_rounding: true });
  });

  test("`fractal_clouds_WebGL` exposes as settings the values `fractal_clouds` hardcodes.", () => {
    const SVG_world = mount_cloud_world("fractal_clouds");
    const noise = must_find(SVG_world.shadow_root, "feTurbulence");
    const blur = must_find(SVG_world.shadow_root, "feGaussianBlur");
    const WebGL_settings = default_fractal_clouds_WebGL_settings();
    const SVG_setting_names = Object.keys(default_fractal_clouds_settings());
    const WebGL_control_fields = roster_of("fractal_clouds_WebGL").map((entry) => entry.field);
    const exposed_names = ["base_frequency_x", "base_frequency_y", "noise_seed", "blur_std_deviation"];

    expect({
      SVG_world_hardcodes: {
        base_frequency: noise.getAttribute("baseFrequency"),
        noise_seed: noise.getAttribute("seed"),
        blur_std_deviation: blur.getAttribute("stdDeviation"),
      },
      SVG_settings_hold_them: exposed_names.some((name) => SVG_setting_names.includes(name)),
      WebGL_settings_hold_them: exposed_names.every((name) => name in WebGL_settings),
      WebGL_panel_exposes_them: exposed_names.every((name) => WebGL_control_fields.includes(name)),
    }).toEqual({
      SVG_world_hardcodes: {
        base_frequency: `${WebGL_settings.base_frequency_x} ${WebGL_settings.base_frequency_y}`,
        noise_seed: String(WebGL_settings.noise_seed),
        blur_std_deviation: String(WebGL_settings.blur_std_deviation),
      },
      SVG_settings_hold_them: false,
      WebGL_settings_hold_them: true,
      WebGL_panel_exposes_them: true,
    });
  });

  test("`fractal_clouds` and `fractal_clouds_WebGL` differ only in rendering", () => {
    const shared_sky = { target_cloud_count: 4, bob_min_pixels: 2, bob_max_pixels: 9 };
    const SVG_world = mount_cloud_world("fractal_clouds", { overrides: shared_sky });
    const gl_world = mount_cloud_world("fractal_clouds_WebGL", { overrides: shared_sky });
    start_worlds([SVG_world, gl_world], 0);
    const populations = { SVG: [] as number[], gl: [] as number[] };
    for (let frame = 0; frame < frames_past_ramp_up; frame += 1) {
      frame_clock.deliver_frames(1, frame_interval_milliseconds);
      populations.SVG.push(observe_sky(SVG_world).population);
      populations.gl.push(observe_sky(gl_world).population);
    }

    const noise_shift = translation_of(must_find(SVG_world.shadow_root, ".fractal-clouds__noise-frame")).x;
    const gl_canvas = must_find<HTMLCanvasElement>(gl_world.shadow_root, "canvas.fractal-clouds__canvas");
    const gl_clouds = gl_draw_log.draws.filter((draw) => draw.canvas === gl_canvas).at(-1)?.clouds ?? [];
    const position_differences = Array.from(SVG_world.shadow_root.querySelectorAll("g[filter] > g")).flatMap(
      (SVG_cloud, cloud_index) => {
        const gl_cloud = gl_clouds[cloud_index];
        if (gl_cloud === undefined) return [Infinity];
        const position = translation_of(SVG_cloud);
        return [
          Math.abs(position.x + noise_shift + gl_cloud.half_width - gl_cloud.center_x),
          Math.abs(position.y + gl_cloud.half_height - gl_cloud.screen_y),
        ];
      },
    );

    press_key("c");
    const reconciled_counts: number[][] = [];
    for (const target_count of [6, 3]) {
      set_range_input(cloud_count_input_of(SVG_world), target_count);
      set_range_input(cloud_count_input_of(gl_world), target_count);
      frame_clock.deliver_frames(1, frame_interval_milliseconds);
      reconciled_counts.push([observe_sky(SVG_world).population, observe_sky(gl_world).population]);
    }

    expect({
      spawn_counts_match_every_frame: populations.SVG.every((count, frame) => count === populations.gl[frame]),
      population_reached_the_target: Math.max(...populations.SVG),
      drift_positions_match_within_SVG_rounding: Math.max(...position_differences) < SVG_rounding_tolerance,
      reconciled_counts,
    }).toEqual({
      spawn_counts_match_every_frame: true,
      population_reached_the_target: 4,
      drift_positions_match_within_SVG_rounding: true,
      reconciled_counts: [
        [6, 6],
        [3, 3],
      ],
    });
  });

  test("A world's settings are one flat object, its sky half plus the meadow half, `Meadow_settings`.", () => {
    const meadow_names = Object.keys(default_meadow_settings());
    const reports = Object.fromEntries(
      cloud_world_ids.map((world_id) => {
        const settings = settings_of(mount_cloud_world(world_id));
        return [
          world_id,
          {
            flat: Object.values(settings).every((value) => ["number", "boolean", "string"].includes(typeof value)),
            holds_the_meadow_half: meadow_names.every((name) => name in settings),
            holds_a_sky_half: Object.keys(settings).length > meadow_names.length,
          },
        ];
      }),
    );

    expect(reports).toEqual(
      Object.fromEntries(
        cloud_world_ids.map((world_id) => [world_id, { flat: true, holds_the_meadow_half: true, holds_a_sky_half: true }]),
      ),
    );
  });

  test("A world's settings hold look and motion only, no identity and no pace.", () => {
    const identity_names = ["style_id", "world_id", "display_name", "hotkey", "created_at", "origin", "image_url", "image_blob"];
    const settings_objects: object[] = [
      ...cloud_world_ids.map((world_id) => settings_of(mount_cloud_world(world_id))),
      ...shipped_cloud_modes().map((mode) => mode.settings),
      ...shipped_fractal_styles().map((style) => style.settings),
      ...shipped_fractal_WebGL_styles().map((style) => style.settings),
    ];
    const offending_names = settings_objects
      .flatMap((settings) => Object.keys(settings))
      .filter((name) => identity_names.includes(name) || /ramp|growth|pace/.test(name));

    expect(offending_names).toEqual([]);
  });

  test("Pace is constant, so a style cannot capture it", () => {
    install_paint_worker_stub();
    const reference_world = mount_cloud_world("clouds_in_the_sky");
    const restyled_world = mount_cloud_world("clouds_in_the_sky", {
      overrides: { target_cloud_count: 3, speed_scale: 8, start_ramp_seconds: 60, finish_ramp_seconds: 60, growth_seconds: 1 },
    });
    start_worlds([reference_world, restyled_world], 0);
    const first_running_frame = new Map<Mounted_world, number>();
    for (let frame = 1; frame <= 120; frame += 1) {
      frame_clock.deliver_frames(1, frame_interval_milliseconds);
      for (const mounted of [reference_world, restyled_world]) {
        if (!first_running_frame.has(mounted) && mounted.world.element.dataset.phase === "running") {
          first_running_frame.set(mounted, frame);
        }
      }
    }
    const reference_growth = record_growth_per_second(default_meadow_settings(), 200);
    const enlarged_growth = record_growth_per_second(
      { ...default_meadow_settings(), grass_height_scale: 2, flowers_size_scale: 1 },
      200,
    );

    expect({
      ramp_up_ends_on_the_same_frame:
        first_running_frame.has(reference_world) &&
        first_running_frame.get(restyled_world) === first_running_frame.get(reference_world),
      grass_grows_at_the_same_rate:
        reference_growth[60].grass_scale > 0 && enlarged_growth[60].grass_scale === reference_growth[60].grass_scale,
      flowers_grow_at_the_same_rate:
        reference_growth[200].flower_scale > 0 &&
        enlarged_growth[200].flower_scale === reference_growth[200].flower_scale,
    }).toEqual({
      ramp_up_ends_on_the_same_frame: true,
      grass_grows_at_the_same_rate: true,
      flowers_grow_at_the_same_rate: true,
    });
  });
});

describe("The meadow", () => {
  test("The scene starts at a bare hill.", () => {
    install_paint_worker_stub();
    const mounted = mount_cloud_world("clouds_in_the_sky");
    mounted.world.start();
    frame_clock.deliver_frames(1, frame_interval_milliseconds);

    expect({
      hills: mounted.shadow_root.querySelectorAll(".meadow__hills").length,
      flora_scales: flora_scales_of(mounted),
    }).toEqual({ hills: 1, flora_scales: { grass_scale: 0, flower_scale: 0 } });
  });

  test("Grass grows first.", () => {
    install_paint_worker_stub();
    const growth = record_growth_per_second(default_meadow_settings(), 60);

    expect({
      grass_has_grown: growth[60].grass_scale > 0,
      flowers_have_grown: growth[60].flower_scale > 0,
    }).toEqual({ grass_has_grown: true, flowers_have_grown: false });
  });

  test("Flowers start later than grass.", () => {
    install_paint_worker_stub();
    const growth = record_growth_per_second(default_meadow_settings(), 200);
    const grass_start = growth.findIndex((scales) => scales.grass_scale > 0);
    const flower_start = growth.findIndex((scales) => scales.flower_scale > 0);

    expect({
      grass_starts: grass_start >= 0,
      flowers_start: flower_start >= 0,
      flowers_start_after_grass: flower_start > grass_start,
    }).toEqual({ grass_starts: true, flowers_start: true, flowers_start_after_grass: true });
  });

  test("Flowers grow slower than grass.", () => {
    install_paint_worker_stub();
    const growth = record_growth_per_second(default_meadow_settings(), 200);
    const grass_gain = growth[190].grass_scale - growth[130].grass_scale;
    const flower_gain = growth[190].flower_scale - growth[130].flower_scale;

    expect({ both_grow: grass_gain > 0 && flower_gain > 0, flowers_gain_less: flower_gain < grass_gain }).toEqual({
      both_grow: true,
      flowers_gain_less: true,
    });
  });

  test("Grass and flowers both cap into a stable completed scene.", () => {
    install_paint_worker_stub();
    const settings = default_meadow_settings();
    const meadow = create_meadow(settings, fixed_seed);
    const worker = latest_paint_worker();
    meadow.start();
    grow_meadow(meadow, 1500);
    const completed = latest_flora_scales(worker);
    const messages_at_completion = worker.posted_messages.length;
    grow_meadow(meadow, 300);

    const targets = { grass_scale: settings.grass_height_scale, flower_scale: settings.flowers_size_scale };
    expect({
      completed,
      reports_complete: meadow.read_growth_complete(),
      messages_after_completion: worker.posted_messages.length - messages_at_completion,
      scales_later: latest_flora_scales(worker),
    }).toEqual({ completed: targets, reports_complete: true, messages_after_completion: 0, scales_later: targets });
  });

  test("The stable completed scene outlasts the clearing sky.", () => {
    install_paint_worker_stub();
    const mounted = mount_cloud_world("clouds_in_the_sky");
    mounted.world.set_time_scale(200);
    start_worlds([mounted], 0);
    const targets = {
      grass_scale: number_setting_of(mounted, "grass_height_scale"),
      flower_scale: number_setting_of(mounted, "flowers_size_scale"),
    };
    const frames_until = (reached: () => boolean): number => {
      let frames = 0;
      while (!reached() && frames < 600) {
        frame_clock.deliver_frames(1, frame_interval_milliseconds);
        frames += 1;
      }
      return frames;
    };
    frames_until(() => {
      const scales = flora_scales_of(mounted);
      return scales.grass_scale === targets.grass_scale && scales.flower_scale === targets.flower_scale;
    });
    mounted.world.finish();
    frames_until(() => mounted.world.element.dataset.phase === "stopped");

    expect({
      sky_phase: mounted.world.element.dataset.phase,
      flora_scales: flora_scales_of(mounted),
      meadow_still_in_the_scene: mounted.shadow_root.querySelectorAll(".meadow").length,
      painter_terminated: mounted.paint_worker?.terminated,
    }).toEqual({ sky_phase: "stopped", flora_scales: targets, meadow_still_in_the_scene: 1, painter_terminated: false });
  });

  test("Painting runs in a Web Worker that owns the flora canvas", () => {
    install_paint_worker_stub();
    const context_requests = stub_canvas_get_context(() => null);
    const meadow = create_meadow(default_meadow_settings(), fixed_seed);
    const worker = latest_paint_worker();
    const flora_canvas = must_find<HTMLCanvasElement>(meadow.element, "canvas.meadow__flora");
    meadow.start();
    grow_meadow(meadow, 3);
    const messages = worker.posted_messages as Meadow_paint_message[];
    const first_message = messages[0];

    expect({
      workers_created: Paint_worker_stub.instances.length,
      worker_type: worker.worker_options?.type,
      first_message_hands_over_the_canvas:
        first_message.kind === "canvas" && (first_message.canvas as unknown) === offscreen_canvas_stub,
      transfer_list_of_the_first_message: worker.transfer_lists[0],
      growth_is_posted: messages.some((message) => message.kind === "growth"),
      painting_contexts_requested_on_the_main_thread: context_requests.filter((request) => request.canvas === flora_canvas)
        .length,
    }).toEqual({
      workers_created: 1,
      worker_type: "module",
      first_message_hands_over_the_canvas: true,
      transfer_list_of_the_first_message: [offscreen_canvas_stub],
      growth_is_posted: true,
      painting_contexts_requested_on_the_main_thread: 0,
    });
  });

  test("Without worker or offscreen-canvas support, the hills render and no flora is painted.", () => {
    const context_requests = stub_canvas_get_context(() => null);
    const outcomes = [undefined, Paint_worker_stub].map((worker_support) => {
      vi.stubGlobal("Worker", worker_support);
      const meadow = create_meadow(default_meadow_settings(), fixed_seed);
      const flora_canvas = must_find<HTMLCanvasElement>(meadow.element, "canvas.meadow__flora");
      meadow.start();
      grow_meadow(meadow, 3);
      meadow.apply_settings({ ...default_meadow_settings(), flowers_count: 10 });
      return {
        hills: meadow.element.querySelectorAll(".meadow__hills").length,
        workers_created: Paint_worker_stub.instances.length,
        flora_painting_requests: context_requests.filter((request) => request.canvas === flora_canvas).length,
      };
    });

    expect(outcomes).toEqual([
      { hills: 1, workers_created: 0, flora_painting_requests: 0 },
      { hills: 1, workers_created: 0, flora_painting_requests: 0 },
    ]);
  });
});

describe("The frame loop", () => {
  test("One `requestAnimationFrame` loop steps every world.", () => {
    const worlds = mount_all_cloud_worlds();
    for (const mounted of worlds) {
      give_sky_a_size(mounted);
      mounted.world.start();
    }
    const phases_before_any_frame = worlds.map((mounted) => mounted.world.element.dataset.phase);
    frame_clock.deliver_frames(frames_past_ramp_up, frame_interval_milliseconds);
    const phases_after_the_frames = worlds.map((mounted) => mounted.world.element.dataset.phase);

    expect({ before: phases_before_any_frame, after: phases_after_the_frames }).toEqual({
      before: ["ramp_up", "ramp_up", "ramp_up"],
      after: ["running", "running", "running"],
    });
  });

  test("The loop is throttled to a capped frame rate.", () => {
    const steps: number[] = [];
    const loop = create_capped_frame_loop((step_seconds) => steps.push(step_seconds));
    const start = frame_clock.current_milliseconds();
    for (let frame = 1; frame <= 120; frame += 1) frame_clock.deliver_frame_at(start + (frame * 1000) / 120);
    loop.dispose();

    expect(steps.length).toBe(capped_frames_per_second);
  });

  test("The loop calls the world's step once per rendered frame, with the step in seconds.", () => {
    const start = frame_clock.current_milliseconds();
    const frame_offsets_milliseconds = [40, 85, 95, 125];
    const steps_by_timing = {} as Record<Motion_timing, number[]>;
    for (const timing of ["time_based", "frame_based"] as const) {
      const steps: number[] = [];
      const loop = create_capped_frame_loop((step_seconds) => steps.push(step_seconds), timing);
      for (const offset of frame_offsets_milliseconds) frame_clock.deliver_frame_at(start + offset);
      loop.dispose();
      steps_by_timing[timing] = steps;
    }

    expect(steps_by_timing).toEqual({
      time_based: [0, 0.045, 0.04],
      frame_based: [0, 1 / capped_frames_per_second, 1 / capped_frames_per_second],
    });
  });

  test("The loop exposes the frame's script time for the performance hint.", () => {
    let script_milliseconds_per_frame = 30;
    const loop = create_capped_frame_loop(() => frame_clock.advance_clock(script_milliseconds_per_frame));
    const hint = create_performance_hint({ read_step_milliseconds: () => loop.last_step_milliseconds() });
    const reading_before_any_frame = loop.last_step_milliseconds();
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const reading_after_one_frame = loop.last_step_milliseconds();
    frame_clock.deliver_frames(120, frame_interval_milliseconds);
    const badge_after_slow_script = hint.element.dataset.active;
    script_milliseconds_per_frame = 2;
    frame_clock.deliver_frames(240, frame_interval_milliseconds);
    const badge_after_fast_script = hint.element.dataset.active;
    hint.dispose();
    loop.dispose();

    expect({
      reading_before_any_frame,
      reading_after_one_frame,
      badge_after_slow_script,
      badge_after_fast_script,
    }).toEqual({
      reading_before_any_frame: 0,
      reading_after_one_frame: 30,
      badge_after_slow_script: "true",
      badge_after_fast_script: "false",
    });
  });

  test("The first rendered frame is a zero step", () => {
    const first_steps = {} as Record<Motion_timing, number | undefined>;
    for (const timing of ["time_based", "frame_based"] as const) {
      const steps: number[] = [];
      const loop = create_capped_frame_loop((step_seconds) => steps.push(step_seconds), timing);
      frame_clock.deliver_frame_at(frame_clock.current_milliseconds() + 5000);
      frame_clock.deliver_frame_at(frame_clock.current_milliseconds() + frame_interval_milliseconds);
      loop.dispose();
      first_steps[timing] = steps[0];
    }

    expect(first_steps).toEqual({ time_based: 0, frame_based: 0 });
  });

  test("Under time-based motion timing, screen speed is independent of frame rate.", () => {
    const simulated_seconds_by_display_rate = [30, 60, 144].map((frames_per_second) => {
      let simulated_seconds = 0;
      const loop = create_capped_frame_loop((step_seconds) => {
        simulated_seconds += step_seconds;
      }, "time_based");
      const start = frame_clock.current_milliseconds();
      for (let frame = 1; frame <= frames_per_second * 2; frame += 1) {
        frame_clock.deliver_frame_at(start + (frame * 1000) / frames_per_second);
      }
      loop.dispose();
      return Math.round(simulated_seconds * 10) / 10;
    });

    expect(simulated_seconds_by_display_rate).toEqual([2, 2, 2]);
  });

  test("Under frame-based motion timing, a slow machine runs the world slower rather than stuttering.", () => {
    const steps: number[] = [];
    const loop = create_capped_frame_loop((step_seconds) => steps.push(step_seconds), "frame_based");
    const start = frame_clock.current_milliseconds();
    for (let frame = 1; frame <= 30; frame += 1) frame_clock.deliver_frame_at(start + frame * 100);
    loop.dispose();
    const wall_seconds = (steps.length - 1) * 0.1;
    const simulated_seconds = steps.reduce((total, step_seconds) => total + step_seconds, 0);

    expect({
      distinct_step_sizes_after_the_first: Array.from(new Set(steps.slice(1))),
      slowdown: Math.round((wall_seconds / simulated_seconds) * 1000) / 1000,
    }).toEqual({ distinct_step_sizes_after_the_first: [1 / capped_frames_per_second], slowdown: 3 });
  });
});

function hidden_control_count_of(mounted: Mounted_world): number {
  return (["meadow", "clouds"] as const).flatMap((panel_name) =>
    control_rows_of(panel_of(mounted, panel_name)).filter((row) => row.hidden),
  ).length;
}

function visible_control_count_of(mounted: Mounted_world): number {
  return (["meadow", "clouds"] as const).flatMap((panel_name) => visible_control_rows_of(panel_of(mounted, panel_name)))
    .length;
}

function panel_visibility_of(worlds: readonly Mounted_world[]): boolean[][] {
  return worlds.map((mounted) => [!panel_of(mounted, "meadow").hidden, !panel_of(mounted, "clouds").hidden]);
}

function for_every_world<Value>(value: Value): Value[] {
  return cloud_world_ids.map(() => value);
}

describe("The panels", () => {
  test("`M` toggles the Meadow panel.", () => {
    const worlds = mount_all_cloud_worlds();
    press_key("m");
    const after_first_press = panel_visibility_of(worlds);
    press_key("m");
    const after_second_press = panel_visibility_of(worlds);

    expect({ after_first_press, after_second_press }).toEqual({
      after_first_press: for_every_world([true, false]),
      after_second_press: for_every_world([false, false]),
    });
  });

  test("`C` toggles the Clouds panel.", () => {
    const worlds = mount_all_cloud_worlds();
    press_key("c");
    const after_first_press = panel_visibility_of(worlds);
    press_key("c");
    const after_second_press = panel_visibility_of(worlds);

    expect({ after_first_press, after_second_press }).toEqual({
      after_first_press: for_every_world([false, true]),
      after_second_press: for_every_world([false, false]),
    });
  });

  test("The actions panel shows while a settings panel is open.", () => {
    const worlds = mount_all_cloud_worlds();
    const actions_panel_shown = (): boolean[] => worlds.map((mounted) => !panel_of(mounted, "actions").hidden);
    const shown_after_each_key = [actions_panel_shown()];
    for (const key of ["m", "c", "m", "c"]) {
      press_key(key);
      shown_after_each_key.push(actions_panel_shown());
    }

    expect(shown_after_each_key).toEqual([
      for_every_world(false),
      for_every_world(true),
      for_every_world(true),
      for_every_world(true),
      for_every_world(false),
    ]);
  });

  test("While a panel is open, the scene completes and freezes.", () => {
    const hold_a_scene = (time_scale: number, frames_before_opening: number) => {
      const worlds = mount_all_cloud_worlds();
      for (const mounted of worlds) mounted.world.set_time_scale(time_scale);
      start_worlds(worlds, frames_before_opening);
      const phases_before_opening = worlds.map((mounted) => mounted.world.element.dataset.phase);
      press_key("c");
      frame_clock.deliver_frames(1, frame_interval_milliseconds);
      const just_opened = worlds.map(observe_sky);
      frame_clock.deliver_frames(10, frame_interval_milliseconds);
      const ten_frames_later = worlds.map(observe_sky);
      const held_view = (observations: Sky_observation[]): string =>
        JSON.stringify(observations.map(({ visible_positions, noise_phase }) => ({ visible_positions, noise_phase })));
      const report = {
        phases_before_opening,
        phases_when_open: worlds.map((mounted) => mounted.world.element.dataset.phase),
        population_is_full: just_opened.every(
          (observation, index) => observation.population === number_setting_of(worlds[index], "target_cloud_count"),
        ),
        clouds_are_on_screen: just_opened.map((observation) => observation.visible_positions.length > 0),
        view_unchanged_after_ten_frames: held_view(ten_frames_later) === held_view(just_opened),
      };
      for (const mounted of worlds) unmount_cloud_world(mounted);
      return report;
    };

    expect({
      opened_during_ramp_up: hold_a_scene(1, frames_into_ramp_up),
      opened_in_a_running_sky: hold_a_scene(20, 150),
    }).toEqual({
      opened_during_ramp_up: {
        phases_before_opening: for_every_world("ramp_up"),
        phases_when_open: for_every_world("running"),
        population_is_full: true,
        clouds_are_on_screen: for_every_world(true),
        view_unchanged_after_ten_frames: true,
      },
      opened_in_a_running_sky: {
        phases_before_opening: for_every_world("running"),
        phases_when_open: for_every_world("running"),
        population_is_full: true,
        clouds_are_on_screen: for_every_world(true),
        view_unchanged_after_ten_frames: true,
      },
    });
  });

  test("While a panel is open, every control applies live to the frozen scene.", () => {
    const mounted = mount_cloud_world("clouds_in_the_sky");
    start_worlds([mounted], frames_into_ramp_up);
    press_key("c");
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const sky_before = observe_sky(mounted);
    const sky_layer = must_find(mounted.shadow_root, ".clouds-scene__sky-clouds");

    set_range_input(control_input_of(mounted, "layer_opacity"), 0.5);
    const turbulence_checkbox = control_input_of(mounted, "turbulence");
    turbulence_checkbox.checked = true;
    turbulence_checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    const blend_select = must_find<HTMLSelectElement>(
      find_control_row(mounted, "clouds", roster_label_of("clouds_in_the_sky", "blend")),
      "select",
    );
    blend_select.value = "multiply";
    blend_select.dispatchEvent(new Event("change", { bubbles: true }));
    const bob_range_inputs = Array.from(
      find_control_row(mounted, "clouds", roster_label_of("clouds_in_the_sky", "bob_min_pixels")).querySelectorAll("input"),
    );
    set_range_input(bob_range_inputs[1], 30);
    const applied_at_once = {
      opacity: sky_layer.style.opacity,
      cloud_style: sky_layer.dataset.clouds,
      blend: sky_layer.style.getPropertyValue("--cloud-blend"),
      bob_max_pixels: settings_of(mounted).bob_max_pixels,
    };
    frame_clock.deliver_frames(3, frame_interval_milliseconds);

    expect({ applied_at_once, sky_still_frozen: JSON.stringify(observe_sky(mounted)) === JSON.stringify(sky_before) }).toEqual({
      applied_at_once: { opacity: "0.5", cloud_style: "turbulence", blend: "multiply", bob_max_pixels: 30 },
      sky_still_frozen: true,
    });
  });

  test("While a panel is open, the meadow is full-grown.", () => {
    install_paint_worker_stub();
    const worlds = mount_all_cloud_worlds();
    start_worlds(worlds, frames_into_ramp_up);
    const targets = worlds.map((mounted) => ({
      grass_scale: number_setting_of(mounted, "grass_height_scale"),
      flower_scale: number_setting_of(mounted, "flowers_size_scale"),
    }));
    const scales_before_opening = worlds.map(flora_scales_of);
    press_key("m");

    expect({
      grass_still_growing_before_opening: scales_before_opening.every(
        (scales, index) => scales.grass_scale < targets[index].grass_scale,
      ),
      scales_when_open: worlds.map(flora_scales_of),
    }).toEqual({ grass_still_growing_before_opening: true, scales_when_open: targets });
  });

  test("When the last panel closes, the meadow returns to its growth.", () => {
    install_paint_worker_stub();
    const worlds = mount_all_cloud_worlds();
    start_worlds(worlds, 20);
    const scales_before_opening = worlds.map(flora_scales_of);
    press_key("m");
    press_key("c");
    const scales_when_open = worlds.map(flora_scales_of);
    press_key("m");
    const scales_with_one_panel_left = worlds.map(flora_scales_of);
    press_key("c");
    const scales_after_closing = worlds.map(flora_scales_of);
    frame_clock.deliver_frames(15, frame_interval_milliseconds);
    const scales_later = worlds.map(flora_scales_of);

    expect({
      full_while_a_panel_remains_open: JSON.stringify(scales_with_one_panel_left) === JSON.stringify(scales_when_open),
      back_in_growth_after_the_last_panel_closes: scales_after_closing.every(
        (scales, index) =>
          scales.grass_scale < scales_when_open[index].grass_scale &&
          scales.grass_scale >= scales_before_opening[index].grass_scale,
      ),
      growing_again: scales_later.every((scales, index) => scales.grass_scale > scales_after_closing[index].grass_scale),
    }).toEqual({
      full_while_a_panel_remains_open: true,
      back_in_growth_after_the_last_panel_closes: true,
      growing_again: true,
    });
  });

  test("Controls are number, checkbox, select and dual-range.", () => {
    const control_kind_of = (row: HTMLElement): string => {
      if (row.querySelector(".world-panel__dual-range") !== null) return "dual_range";
      if (row.querySelector("select") !== null) return "select";
      if (row.querySelector("input[type=checkbox]") !== null) return "checkbox";
      if (row.querySelectorAll("input[type=range]").length === 1) return "number";
      return "unrecognised";
    };
    const kinds_present = new Set(
      mount_all_cloud_worlds().flatMap((mounted) =>
        (["meadow", "clouds"] as const).flatMap((panel_name) =>
          control_rows_of(panel_of(mounted, panel_name)).map(control_kind_of),
        ),
      ),
    );

    expect(Array.from(kinds_present).sort()).toEqual(["checkbox", "dual_range", "number", "select"]);
  });

  test("Each control is tagged with its panel and whether it is friendly.", () => {
    const reports = Object.fromEntries(
      mount_all_cloud_worlds().map((mounted) => {
        const roster = roster_of(mounted.world_id);
        return [
          mounted.world_id,
          {
            every_control_tagged: roster.every(
              (entry) => (entry.panel === "meadow" || entry.panel === "clouds") && typeof entry.friendly === "boolean",
            ),
            rows_follow_the_panel_tag: (["meadow", "clouds"] as const).every(
              (panel_name) =>
                control_rows_of(panel_of(mounted, panel_name)).length ===
                roster.filter((entry) => entry.panel === panel_name).length,
            ),
            non_friendly_rows_are_the_hidden_ones:
              hidden_control_count_of(mounted) === roster.filter((entry) => !entry.friendly).length,
          },
        ];
      }),
    );

    expect(reports).toEqual(
      Object.fromEntries(
        cloud_world_ids.map((world_id) => [
          world_id,
          { every_control_tagged: true, rows_follow_the_panel_tag: true, non_friendly_rows_are_the_hidden_ones: true },
        ]),
      ),
    );
  });

  test("`E` toggles the world's expert flag.", () => {
    const worlds = mount_all_cloud_worlds();
    const hidden_counts = (): number[] => worlds.map(hidden_control_count_of);
    const friendly = hidden_counts();
    press_key("e");
    const expert = hidden_counts();
    press_key("e");
    const friendly_again = hidden_counts();

    expect({
      friendly_hides_controls: friendly.every((count) => count > 0),
      expert_hides_nothing: expert,
      friendly_again,
    }).toEqual({ friendly_hides_controls: true, expert_hides_nothing: for_every_world(0), friendly_again: friendly });
  });

  test("Friendly shows a hand-picked subset of the controls.", () => {
    const reports = Object.fromEntries(
      mount_all_cloud_worlds().map((mounted) => {
        const roster = roster_of(mounted.world_id);
        const friendly_count = roster.filter((entry) => entry.friendly).length;
        const visible_count = visible_control_count_of(mounted);
        return [
          mounted.world_id,
          { shows_the_friendly_controls: visible_count === friendly_count, is_a_proper_subset: visible_count > 0 && visible_count < roster.length },
        ];
      }),
    );

    expect(reports).toEqual(
      Object.fromEntries(
        cloud_world_ids.map((world_id) => [world_id, { shows_the_friendly_controls: true, is_a_proper_subset: true }]),
      ),
    );
  });

  test("Expert shows the full set of the controls.", () => {
    const worlds = mount_all_cloud_worlds();
    press_key("e");

    expect(worlds.map(visible_control_count_of)).toEqual(worlds.map((mounted) => roster_of(mounted.world_id).length));
  });

  test("The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.", () => {
    const first_session = mount_cloud_world("clouds_in_the_sky");
    press_key("e");
    const stored_preference = window.localStorage.getItem("otis_dio_expert_world_ids");
    unmount_cloud_world(first_session);
    const other_world = mount_cloud_world("fractal_clouds");
    const same_world = mount_cloud_world("clouds_in_the_sky");

    expect({
      stored_preference,
      other_world_opens_friendly: hidden_control_count_of(other_world) > 0,
      same_world_opens_expert: hidden_control_count_of(same_world) === 0,
    }).toEqual({
      stored_preference: '["clouds_in_the_sky"]',
      other_world_opens_friendly: true,
      same_world_opens_expert: true,
    });
  });

  test("The Clouds panel carries Animate, which lets the clouds move.", () => {
    const worlds = mount_all_cloud_worlds();
    start_worlds(worlds, frames_into_ramp_up);
    press_key("c");
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const held = worlds.map(observe_sky);
    frame_clock.deliver_frames(10, frame_interval_milliseconds);
    const still_held = worlds.map(observe_sky);
    for (const mounted of worlds) find_button(panel_of(mounted, "clouds"), "Animate").click();
    frame_clock.deliver_frames(10, frame_interval_milliseconds);
    const animated = worlds.map(observe_sky);

    expect({
      held_without_animate: JSON.stringify(still_held) === JSON.stringify(held),
      moving_with_animate: animated.map(
        (observation, index) => JSON.stringify(observation.positions) !== JSON.stringify(still_held[index].positions),
      ),
    }).toEqual({ held_without_animate: true, moving_with_animate: for_every_world(true) });
  });

  test("The Clouds panel carries Respawn, which replaces the sky's clouds from the current settings.", () => {
    const worlds = mount_all_cloud_worlds();
    start_worlds(worlds, frames_into_ramp_up);
    press_key("c");
    for (const mounted of worlds) set_range_input(cloud_count_input_of(mounted), 4);
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const before = worlds.map(observe_sky);
    for (const mounted of worlds) find_button(panel_of(mounted, "clouds"), "Respawn").click();
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const after = worlds.map(observe_sky);

    expect({
      population_follows_the_current_settings: after.map((observation) => observation.population),
      clouds_kept_from_before: after.map(
        (observation, index) => observation.positions.filter((position) => before[index].positions.includes(position)).length,
      ),
    }).toEqual({
      population_follows_the_current_settings: for_every_world(4),
      clouds_kept_from_before: for_every_world(0),
    });
  });

  test("A change of the cloud count reconciles the population at once.", () => {
    const worlds = mount_all_cloud_worlds();
    start_worlds(worlds, frames_into_ramp_up);
    press_key("c");
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const initial = worlds.map(observe_sky);
    const initial_counts = initial.map((observation) => observation.population);
    worlds.forEach((mounted, index) => set_range_input(cloud_count_input_of(mounted), initial_counts[index] + 2));
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const grown = worlds.map(observe_sky);
    const reduced_counts = initial_counts.map((count) => Math.max(1, count - 1));
    worlds.forEach((mounted, index) => set_range_input(cloud_count_input_of(mounted), reduced_counts[index]));
    frame_clock.deliver_frames(1, frame_interval_milliseconds);
    const reduced = worlds.map(observe_sky);

    expect({
      grown_counts: grown.map((observation) => observation.population),
      earlier_clouds_untouched_when_grown: grown.map(
        (observation, index) =>
          JSON.stringify(observation.positions.slice(0, initial_counts[index])) === JSON.stringify(initial[index].positions),
      ),
      reduced_counts: reduced.map((observation) => observation.population),
      remaining_clouds_untouched_when_reduced: reduced.map(
        (observation, index) =>
          JSON.stringify(observation.positions) === JSON.stringify(grown[index].positions.slice(0, reduced_counts[index])),
      ),
    }).toEqual({
      grown_counts: initial_counts.map((count) => count + 2),
      earlier_clouds_untouched_when_grown: for_every_world(true),
      reduced_counts,
      remaining_clouds_untouched_when_reduced: for_every_world(true),
    });
  });

  test("The actions panel carries New and Update.", () => {
    const worlds = mount_all_cloud_worlds();
    const labels = worlds.map((mounted) =>
      Array.from(panel_of(mounted, "actions").querySelectorAll("button")).map((button) => button.textContent?.split(" ")[0]),
    );

    expect(labels).toEqual(for_every_world(["New", "Update"]));
  });
});

async function stored_custom_style_count(): Promise<number> {
  return count_records({ store_name: custom_styles_store_name });
}

function build_stored_style(parts: { style_id: string; display_name: string; created_at: string; world_id?: string }) {
  return build_custom_style_record({
    style_id: parts.style_id,
    world_id: parts.world_id ?? "clouds_in_the_sky",
    display_name: parts.display_name,
    hotkey: undefined,
    created_at: parts.created_at,
    image_blob: make_emblem_blob(),
    settings: default_clouds_in_the_sky_settings(),
  });
}

function mount_world_for_saved_style(entry: Awaited<ReturnType<typeof save_style>>): Mounted_world {
  return mount_cloud_world("clouds_in_the_sky", {
    overrides: entry.settings as Record<string, unknown>,
    style_context: { origin: "custom", style_id: entry.style_id },
  });
}

function find_scratch_canvas(): HTMLCanvasElement {
  const scratch = Array.from(document.body.children).find(
    (child): child is HTMLCanvasElement => child instanceof HTMLCanvasElement,
  );
  if (scratch === undefined) throw new Error("The dialog left no scratch canvas in the document.");
  return scratch;
}

function open_actions_button(mounted: Mounted_world, label_start: string): HTMLButtonElement {
  return find_button(panel_of(mounted, "actions"), label_start);
}

describe("Custom styles", () => {
  test("A custom style record holds `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`.", async () => {
    await save_style({ display_name: "With key", hotkey: "k" });
    await save_style({ display_name: "Without key" });
    const records = await read_stored_custom_style_records();
    const field_names = Object.fromEntries(records.map((record) => [record.display_name, Object.keys(record).sort()]));
    const required_fields = ["created_at", "display_name", "image_blob", "settings", "style_id", "world_id"];

    expect(field_names).toEqual({
      "With key": [...required_fields, "hotkey"].sort(),
      "Without key": required_fields,
    });
  });

  test("`settings` is the world's flat settings object, stored opaque.", async () => {
    const unrecognised_settings = {
      ...default_clouds_in_the_sky_settings(),
      unrecognised_field: "kept as given",
      nested: { list: [1, 2] },
    };
    await save_style({ display_name: "Opaque", settings: unrecognised_settings });
    const [record] = await read_stored_custom_style_records();

    expect(record.settings).toEqual(unrecognised_settings);
  });

  test("Shipped styles are not stored.", async () => {
    const shipped_style_count =
      shipped_cloud_modes().length + shipped_fractal_styles().length + shipped_fractal_WebGL_styles().length;
    await load_custom_styles();
    const shelf = build_thinking_visual_shelf(() => {});
    document.body.append(shelf);
    const shipped_buttons = shelf.querySelectorAll(
      ".thinking-visual-shelf__band:not(.thinking-visual-shelf__band--custom) .thinking-visual-shelf__button",
    ).length;
    const stored_after_boot = await stored_custom_style_count();
    await save_style({ display_name: "Mine" });

    expect({
      shipped_styles_exist: shipped_style_count > 0,
      shelf_offers_them: shipped_buttons >= shipped_style_count,
      stored_after_boot,
      stored_after_one_save: await stored_custom_style_count(),
    }).toEqual({ shipped_styles_exist: true, shelf_offers_them: true, stored_after_boot: 0, stored_after_one_save: 1 });
  });

  test("The cache marks every saved style as custom.", async () => {
    await save_style({ display_name: "A" });
    await save_style({ display_name: "B", world_id: "fractal_clouds", settings: default_fractal_clouds_settings() });
    await save_style({
      display_name: "C",
      world_id: "fractal_clouds_WebGL",
      settings: default_fractal_clouds_WebGL_settings(),
    });

    expect({
      all_worlds: all_custom_styles().map((entry) => entry.origin),
      one_world: custom_styles_for_world("fractal_clouds").map((entry) => entry.origin),
    }).toEqual({ all_worlds: ["custom", "custom", "custom"], one_world: ["custom"] });
  });

  test("`load_custom_styles` reads every record at boot.", async () => {
    custom_style_reads.replacement = async () => [
      build_stored_style({ style_id: "first", display_name: "First", created_at: "2026-01-01T00:00:01Z" }),
      build_stored_style({ style_id: "second", display_name: "Second", created_at: "2026-01-01T00:00:02Z", world_id: "fractal_clouds" }),
      build_stored_style({ style_id: "third", display_name: "Third", created_at: "2026-01-01T00:00:03Z" }),
    ];
    await load_custom_styles();

    expect(all_custom_styles().map((entry) => [entry.style_id, entry.display_name, entry.world_id])).toEqual([
      ["first", "First", "clouds_in_the_sky"],
      ["second", "Second", "fractal_clouds"],
      ["third", "Third", "clouds_in_the_sky"],
    ]);
  });

  test("`load_custom_styles` replaces the held set.", async () => {
    const first_held = await save_style({ display_name: "Held one" });
    const second_held = await save_style({ display_name: "Held two" });
    const revocations = vi.spyOn(URL, "revokeObjectURL");
    custom_style_reads.replacement = async () => [
      build_stored_style({ style_id: "loaded", display_name: "Loaded", created_at: "2026-01-01T00:00:01Z" }),
    ];
    await load_custom_styles();

    expect({
      held_after_loading: all_custom_styles().map((entry) => entry.style_id),
      images_released: revocations.mock.calls.map(([url]) => url),
    }).toEqual({ held_after_loading: ["loaded"], images_released: [first_held.image_url, second_held.image_url] });
  });

  test("After `load_custom_styles`, every reader is synchronous.", async () => {
    custom_style_reads.replacement = async () => [
      build_stored_style({ style_id: "first", display_name: "First", created_at: "2026-01-01T00:00:01Z" }),
      build_stored_style({ style_id: "second", display_name: "Second", created_at: "2026-01-01T00:00:02Z", world_id: "fractal_clouds" }),
    ];
    await load_custom_styles();
    const readers_answer = [custom_styles_for_world("clouds_in_the_sky"), all_custom_styles(), custom_style_buttons()];
    const shelf = build_thinking_visual_shelf(() => {});

    expect({
      answers_are_arrays: readers_answer.map((answer) => Array.isArray(answer)),
      answer_sizes: readers_answer.map((answer) => answer.length),
      shelf_shows_them_at_once: shelf.querySelectorAll(".thinking-visual-shelf__band--custom .thinking-visual-shelf__button")
        .length,
    }).toEqual({ answers_are_arrays: [true, true, true], answer_sizes: [1, 2, 2], shelf_shows_them_at_once: 2 });
  });

  test("The shelf re-renders when the set changes.", async () => {
    const shelf = build_thinking_visual_shelf(() => {});
    document.body.append(shelf);
    const custom_captions = (): string[] =>
      Array.from(
        shelf.querySelectorAll(".thinking-visual-shelf__band--custom .thinking-visual-shelf__caption"),
        (caption) => caption.textContent ?? "",
      );
    const before_any_save = custom_captions();
    const saved = await save_style({ display_name: "Sunrise" });
    const after_save = custom_captions();
    await update_custom_style(saved.style_id, { display_name: "Sunset", hotkey: undefined, image_blob: make_emblem_blob() });
    const after_rename = custom_captions();
    await delete_custom_style(saved.style_id);
    const after_delete = custom_captions();

    expect({ before_any_save, after_save, after_rename, after_delete }).toEqual({
      before_any_save: [],
      after_save: ["Sunrise"],
      after_rename: ["Sunset"],
      after_delete: [],
    });
  });

  test("The emblem is painted offline from the settings and a seed, never from the live scene.", () => {
    const paint = (settings: object, seed: number): string => {
      const recording = create_recording_context();
      paint_thumbnail(recording.context, "clouds_in_the_sky", settings, seed);
      return JSON.stringify(recording.calls);
    };
    const settings = default_clouds_in_the_sky_settings();
    const painted_before_any_world = paint(settings, 7);
    const live_world = mount_cloud_world("clouds_in_the_sky");
    start_worlds([live_world], frames_past_ramp_up);

    expect({
      painting_something: painted_before_any_world.length > 2,
      painting_ignores_the_live_scene: paint(settings, 7) === painted_before_any_world,
      the_seed_changes_the_emblem: paint(settings, 8) !== painted_before_any_world,
      the_settings_change_the_emblem:
        paint({ ...settings, target_cloud_count: 1, flowers_count: 300 }, 7) !== painted_before_any_world,
    }).toEqual({
      painting_something: true,
      painting_ignores_the_live_scene: true,
      the_seed_changes_the_emblem: true,
      the_settings_change_the_emblem: true,
    });
  });

  test("The emblem is 128 pixels square.", async () => {
    const { parts, result } = open_test_dialog();
    const scratch_canvas = find_scratch_canvas();

    expect({
      preview: [parts.preview_canvas.width, parts.preview_canvas.height],
      scratch: [scratch_canvas.width, scratch_canvas.height],
    }).toEqual({ preview: [128, 128], scratch: [128, 128] });
    parts.cancel_button.click();
    await result;
  });

  test("The emblem is stored as a WebP Blob.", async () => {
    const blob = await canvas_to_blob(document.createElement("canvas"));

    expect({ requested_types: canvas_blob_requests.map((request) => request.type), blob_type: blob.type }).toEqual({
      requested_types: ["image/webp"],
      blob_type: "image/webp",
    });
  });

  test("Save and edit run through one modal dialog.", async () => {
    const show_modal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const host = document.createElement("div");
    document.body.append(host);
    const existing = await save_style({ display_name: "Existing" });
    const settings = default_clouds_in_the_sky_settings();

    const saving = begin_save_new(host, "clouds_in_the_sky", settings);
    const dialogs_while_saving = host.querySelectorAll("dialog.custom-style-dialog").length;
    const saving_parts = dialog_parts_in(host);
    const delete_offered_while_saving = saving_parts.delete_button !== null;
    saving_parts.cancel_button.click();
    await saving;

    const editing = begin_edit(host, existing.style_id, "clouds_in_the_sky", settings);
    const dialogs_while_editing = host.querySelectorAll("dialog.custom-style-dialog").length;
    const editing_parts = dialog_parts_in(host);
    const delete_offered_while_editing = editing_parts.delete_button !== null;
    editing_parts.cancel_button.click();
    await editing;

    expect({
      dialogs_while_saving,
      dialogs_while_editing,
      modal_dialogs_opened: show_modal.mock.calls.length,
      delete_offered: [delete_offered_while_saving, delete_offered_while_editing],
    }).toEqual({
      dialogs_while_saving: 1,
      dialogs_while_editing: 1,
      modal_dialogs_opened: 2,
      delete_offered: [false, true],
    });
  });

  test("The dialog is mounted in the world's shadow root", async () => {
    const mounted = mount_cloud_world("clouds_in_the_sky");
    press_key("c");
    open_actions_button(mounted, "New").click();
    const parts = dialog_parts_in(mounted.shadow_root);

    expect({
      root_of_the_dialog_is_the_world: parts.dialog.getRootNode() === mounted.shadow_root,
      found_from_the_document: document.querySelector("dialog.custom-style-dialog") !== null,
    }).toEqual({ root_of_the_dialog_is_the_world: true, found_from_the_document: false });
    parts.cancel_button.click();
    await let_pending_work_finish();
  });

  test("The dialog previews the emblem.", async () => {
    const recordings = install_recording_canvas_contexts();
    const { parts, result } = open_test_dialog();
    const scratch_canvas = find_scratch_canvas();
    const preview_draw = recordings.get(parts.preview_canvas)?.calls.find((call) => call.name === "drawImage");

    expect({
      preview_shows_the_painted_scratch_canvas: preview_draw?.call_arguments[0] === scratch_canvas,
      scratch_canvas_was_painted: (recordings.get(scratch_canvas)?.calls.length ?? 0) > 0,
    }).toEqual({ preview_shows_the_painted_scratch_canvas: true, scratch_canvas_was_painted: true });
    parts.cancel_button.click();
    await result;
  });

  test("The dialog offers Reroll with a new seed.", async () => {
    const recordings = install_recording_canvas_contexts();
    vi.spyOn(Math, "random").mockReturnValueOnce(0.25).mockReturnValueOnce(0.75);
    const { parts, result } = open_test_dialog();
    const scratch_calls = recordings.get(find_scratch_canvas())?.calls ?? [];
    const first_emblem = JSON.stringify(scratch_calls);
    scratch_calls.length = 0;
    parts.reroll_button.click();
    const rerolled_emblem = JSON.stringify(scratch_calls);
    const preview_draws = recordings.get(parts.preview_canvas)?.calls.filter((call) => call.name === "drawImage").length;

    expect({
      painted_again: scratch_calls.length > 0,
      with_a_different_emblem: rerolled_emblem !== first_emblem,
      preview_drawn_times: preview_draws,
    }).toEqual({ painted_again: true, with_a_different_emblem: true, preview_drawn_times: 2 });
    parts.cancel_button.click();
    await result;
  });

  test("The dialog takes the name.", async () => {
    const creating = open_test_dialog();
    type_name(creating.parts, "  Sunny sky  ");
    creating.parts.save_button.click();
    const created = await creating.result;
    const editing = open_test_dialog({ mode: "edit", initial_display_name: "Old name" });
    const prefilled_name = editing.parts.name_input.value;
    editing.parts.cancel_button.click();
    await editing.result;

    expect({ saved_name: created.action === "save" ? created.display_name : undefined, prefilled_name }).toEqual({
      saved_name: "Sunny sky",
      prefilled_name: "Old name",
    });
  });

  test("Save requires the name.", async () => {
    const { parts, result } = open_test_dialog();
    let settled = false;
    void result.then(() => {
      settled = true;
    });
    const save_disabled_states = [parts.save_button.disabled];
    type_name(parts, "x");
    save_disabled_states.push(parts.save_button.disabled);
    type_name(parts, "   ");
    save_disabled_states.push(parts.save_button.disabled);
    parts.save_button.click();
    await let_pending_work_finish();

    expect({ save_disabled_states, settled_by_save_without_a_name: settled }).toEqual({
      save_disabled_states: [true, false, true],
      settled_by_save_without_a_name: false,
    });
    parts.cancel_button.click();
    await result;
  });

  test("The dialog takes the shelf hotkey as a key press.", async () => {
    const { parts, result } = open_test_dialog();
    const field_values: string[] = [];
    for (const [key, modifiers] of [
      ["q", {}],
      ["z", {}],
      ["x", { ctrlKey: true }],
      ["Backspace", {}],
      ["Q", {}],
    ] as const) {
      press_key_in_hotkey_field(parts, key, modifiers);
      field_values.push(parts.hotkey_input.value);
    }
    type_name(parts, "Named");
    parts.save_button.click();
    const outcome = await result;

    expect({ field_values, saved_hotkey: outcome.action === "save" ? outcome.hotkey : undefined }).toEqual({
      field_values: ["q", "z", "z", "", "Q"],
      saved_hotkey: "q",
    });
  });

  test("In edit mode, the dialog adds a two-step delete.", async () => {
    const creating = open_test_dialog();
    const delete_offered_when_creating = creating.parts.delete_button !== null;
    creating.parts.cancel_button.click();
    await creating.result;

    const { parts, result } = open_test_dialog({ mode: "edit", initial_display_name: "Existing" });
    const delete_button = parts.delete_button;
    if (delete_button === null) throw new Error("Edit mode offers no delete button.");
    let settled = false;
    void result.then(() => {
      settled = true;
    });
    delete_button.click();
    await let_pending_work_finish();
    const after_first_click = { settled, confirming: delete_button.dataset.confirming };
    delete_button.click();
    const outcome = await result;

    expect({ delete_offered_when_creating, after_first_click, outcome_of_second_click: outcome.action }).toEqual({
      delete_offered_when_creating: false,
      after_first_click: { settled: false, confirming: "true" },
      outcome_of_second_click: "delete",
    });
  });

  test("A hotkey is judged against every hotkey the style cannot take.", () => {
    const owners = new Map([["x", "Ex style"]]);
    const verdicts = ["", "x", "X", "-", "q"].map((entry) => judge_hotkey_entry(entry, owners));

    expect(verdicts).toEqual([
      { kind: "none" },
      { kind: "taken", taken_by: "Ex style" },
      { kind: "taken", taken_by: "Ex style" },
      { kind: "not_letter_or_digit" },
      { kind: "accepted", hotkey: "q" },
    ]);
  });

  test("Every hotkey the style cannot take is mapped to the caption of the button that carries it.", async () => {
    const saved = await save_style({ display_name: "Sunrise", hotkey: "x" });
    const shelf = build_thinking_visual_shelf(() => {});
    document.body.append(shelf);
    const blank_screen_caption =
      must_find(shelf, 'button[data-thinking-visual-hotkey="b"] .thinking-visual-shelf__caption').textContent ?? "";
    const host = document.createElement("div");
    document.body.append(host);
    const settings = default_clouds_in_the_sky_settings();

    const creating = begin_save_new(host, "clouds_in_the_sky", settings);
    const creating_parts = dialog_parts_in(host);
    press_key_in_hotkey_field(creating_parts, "b");
    const message_for_shipped_hotkey = creating_parts.hotkey_message.textContent ?? "";
    press_key_in_hotkey_field(creating_parts, "x");
    const message_for_saved_hotkey = creating_parts.hotkey_message.textContent ?? "";
    creating_parts.cancel_button.click();
    await creating;

    const editing = begin_edit(host, saved.style_id, "clouds_in_the_sky", settings);
    const editing_parts = dialog_parts_in(host);
    press_key_in_hotkey_field(editing_parts, "x");
    const message_for_own_hotkey = editing_parts.hotkey_message.textContent ?? "";
    press_key_in_hotkey_field(editing_parts, "b");
    const message_for_shipped_hotkey_when_editing = editing_parts.hotkey_message.textContent ?? "";
    editing_parts.cancel_button.click();
    await editing;

    expect({
      shipped_hotkey_names_its_button:
        blank_screen_caption !== "" && message_for_shipped_hotkey.includes(blank_screen_caption),
      saved_hotkey_names_its_style: message_for_saved_hotkey.includes("Sunrise"),
      own_hotkey_is_free_when_editing: message_for_own_hotkey === "",
      shipped_hotkey_stays_taken_when_editing: message_for_shipped_hotkey_when_editing.includes(blank_screen_caption),
    }).toEqual({
      shipped_hotkey_names_its_button: true,
      saved_hotkey_names_its_style: true,
      own_hotkey_is_free_when_editing: true,
      shipped_hotkey_stays_taken_when_editing: true,
    });
  });

  test("When the hotkey is a taken key, Save is disabled and the reason is shown under the hotkey row.", async () => {
    const { parts, result } = open_test_dialog({ hotkey_owners: new Map([["c", "Cartoon"]]) });
    type_name(parts, "Named");
    press_key_in_hotkey_field(parts, "q");
    const save_disabled_with_a_free_key = parts.save_button.disabled;
    press_key_in_hotkey_field(parts, "c");

    expect({
      save_disabled_with_a_free_key,
      save_disabled: parts.save_button.disabled,
      reason_names_the_owner: (parts.hotkey_message.textContent ?? "").includes("Cartoon"),
      reason_sits_under_the_hotkey_row: parts.hotkey_message.previousElementSibling === parts.hotkey_row,
    }).toEqual({
      save_disabled_with_a_free_key: false,
      save_disabled: true,
      reason_names_the_owner: true,
      reason_sits_under_the_hotkey_row: true,
    });
    parts.cancel_button.click();
    await result;
  });

  test("When the hotkey is a character that is not a letter or a digit, Save is disabled and the reason is shown under the hotkey row.", async () => {
    const { parts, result } = open_test_dialog();
    type_name(parts, "Named");
    press_key_in_hotkey_field(parts, "q");
    const save_disabled_with_a_letter = parts.save_button.disabled;
    press_key_in_hotkey_field(parts, "!");

    expect({
      save_disabled_with_a_letter,
      save_disabled: parts.save_button.disabled,
      reason_is_shown: (parts.hotkey_message.textContent ?? "") !== "",
      reason_sits_under_the_hotkey_row: parts.hotkey_message.previousElementSibling === parts.hotkey_row,
    }).toEqual({
      save_disabled_with_a_letter: false,
      save_disabled: true,
      reason_is_shown: true,
      reason_sits_under_the_hotkey_row: true,
    });
    parts.cancel_button.click();
    await result;
  });

  test("The dialog owns the keyboard while open", async () => {
    const mounted = mount_cloud_world("clouds_in_the_sky");
    const meadow_panel = panel_of(mounted, "meadow");
    press_key("c");
    open_actions_button(mounted, "New").click();
    const parts = dialog_parts_in(mounted.shadow_root);
    // The key lands on a button inside the dialog: the panel hotkeys already ignore text fields, so a key typed into the name field would pass for the wrong reason.
    press_key("m", parts.cancel_button);
    const opened_behind_the_dialog = !meadow_panel.hidden;
    parts.cancel_button.click();
    await let_pending_work_finish();
    press_key("m");

    expect({ opened_behind_the_dialog, opened_once_the_dialog_is_gone: !meadow_panel.hidden }).toEqual({
      opened_behind_the_dialog: false,
      opened_once_the_dialog_is_gone: true,
    });
  });

  test("Escape cancels the dialog.", async () => {
    const { parts, result } = open_test_dialog();
    parts.dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    const outcome = await result;

    expect({ outcome, dialog_is_gone: !parts.dialog.isConnected }).toEqual({
      outcome: { action: "cancel" },
      dialog_is_gone: true,
    });
  });

  test("A backdrop click cancels the dialog.", async () => {
    const { parts, result } = open_test_dialog();
    let settled = false;
    void result.then(() => {
      settled = true;
    });
    must_find(parts.dialog, ".custom-style-dialog__card").click();
    await let_pending_work_finish();
    const settled_by_a_click_inside_the_card = settled;
    parts.dialog.click();
    const outcome = await result;

    expect({ settled_by_a_click_inside_the_card, outcome }).toEqual({
      settled_by_a_click_inside_the_card: false,
      outcome: { action: "cancel" },
    });
  });

  test("The dialog reports its outcome.", async () => {
    const saving = open_test_dialog();
    type_name(saving.parts, "Reported");
    press_key_in_hotkey_field(saving.parts, "q");
    saving.parts.save_button.click();
    const saved = await saving.result;

    const deleting = open_test_dialog({ mode: "edit", initial_display_name: "Existing" });
    deleting.parts.delete_button?.click();
    deleting.parts.delete_button?.click();
    const deleted = await deleting.result;

    const cancelling = open_test_dialog();
    cancelling.parts.cancel_button.click();
    const cancelled = await cancelling.result;

    expect({
      saved:
        saved.action === "save"
          ? {
              action: saved.action,
              display_name: saved.display_name,
              hotkey: saved.hotkey,
              emblem_is_a_blob: saved.image_blob instanceof Blob,
            }
          : saved,
      deleted,
      cancelled,
    }).toEqual({
      saved: { action: "save", display_name: "Reported", hotkey: "q", emblem_is_a_blob: true },
      deleted: { action: "delete" },
      cancelled: { action: "cancel" },
    });
  });

  test("Persistence is the caller's.", async () => {
    const dialog_alone = open_test_dialog();
    type_name(dialog_alone.parts, "Not stored");
    dialog_alone.parts.save_button.click();
    await dialog_alone.result;
    const after_the_dialog_alone = { stored: await stored_custom_style_count(), cached: all_custom_styles().length };

    const host = document.createElement("div");
    document.body.append(host);
    const saving = begin_save_new(host, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const caller_parts = dialog_parts_in(host);
    type_name(caller_parts, "Stored");
    caller_parts.save_button.click();
    await saving;
    const after_the_caller = { stored: await stored_custom_style_count(), cached: all_custom_styles().length };

    expect({ after_the_dialog_alone, after_the_caller }).toEqual({
      after_the_dialog_alone: { stored: 0, cached: 0 },
      after_the_caller: { stored: 1, cached: 1 },
    });
  });

  test("A world runs under a style context, shipped or a custom style's id.", async () => {
    await save_style({ display_name: "Dawn" });
    const dusk = await save_style({ display_name: "Dusk" });
    const shipped_world = mount_cloud_world("clouds_in_the_sky");
    const dusk_world = mount_world_for_saved_style(dusk);
    press_key("c");
    open_actions_button(dusk_world, "Update").click();
    const edit_parts = dialog_parts_in(dusk_world.shadow_root);

    expect({
      update_hidden_under_the_shipped_context: open_actions_button(shipped_world, "Update").hidden,
      update_hidden_under_a_custom_context: open_actions_button(dusk_world, "Update").hidden,
      style_edited_by_update: edit_parts.name_input.value,
    }).toEqual({
      update_hidden_under_the_shipped_context: true,
      update_hidden_under_a_custom_context: false,
      style_edited_by_update: "Dusk",
    });
    edit_parts.cancel_button.click();
    await let_pending_work_finish();
  });

  test("New saves the current settings as a new style.", async () => {
    const mounted = mount_cloud_world("clouds_in_the_sky");
    press_key("c");
    set_range_input(cloud_count_input_of(mounted), 4);
    open_actions_button(mounted, "New").click();
    const parts = dialog_parts_in(mounted.shadow_root);
    type_name(parts, "Mine");
    parts.save_button.click();
    await vi.waitFor(() => expect(custom_styles_for_world("clouds_in_the_sky")).toHaveLength(1));
    const [stored] = await read_stored_custom_style_records();

    expect({
      world_id: stored.world_id,
      display_name: stored.display_name,
      settings: stored.settings,
      cloud_count_saved: (stored.settings as Record<string, unknown>).target_cloud_count,
    }).toEqual({
      world_id: "clouds_in_the_sky",
      display_name: "Mine",
      settings: mounted.world.read_settings(),
      cloud_count_saved: 4,
    });
  });

  test("The world adopts the style that New saves", async () => {
    const mounted = mount_cloud_world("clouds_in_the_sky");
    press_key("c");
    const update_button = open_actions_button(mounted, "Update");
    const update_hidden_before = update_button.hidden;
    open_actions_button(mounted, "New").click();
    const saving_parts = dialog_parts_in(mounted.shadow_root);
    type_name(saving_parts, "Mine");
    saving_parts.save_button.click();
    await vi.waitFor(() => expect(update_button.hidden).toBe(false));
    update_button.click();
    const edit_parts = dialog_parts_in(mounted.shadow_root);

    expect({
      update_hidden_before,
      edit_dialog_name: edit_parts.name_input.value,
      edit_dialog_offers_delete: edit_parts.delete_button !== null,
    }).toEqual({ update_hidden_before: true, edit_dialog_name: "Mine", edit_dialog_offers_delete: true });
    edit_parts.cancel_button.click();
    await let_pending_work_finish();
  });

  test("Update is shown while a custom style is loaded.", async () => {
    const saved = await save_style({ display_name: "Dawn" });
    const shipped_world = mount_cloud_world("clouds_in_the_sky");
    const custom_world = mount_world_for_saved_style(saved);

    expect({
      hidden_under_a_shipped_style: open_actions_button(shipped_world, "Update").hidden,
      hidden_under_a_custom_style: open_actions_button(custom_world, "Update").hidden,
    }).toEqual({ hidden_under_a_shipped_style: true, hidden_under_a_custom_style: false });
  });

  test("Update saves the name, the hotkey, the current settings and a fresh emblem.", async () => {
    const original_emblem = make_emblem_blob();
    const original = await save_style({ display_name: "Dawn", hotkey: "d", image_blob: original_emblem });
    const mounted = mount_world_for_saved_style(original);
    press_key("c");
    set_range_input(cloud_count_input_of(mounted), 6);
    open_actions_button(mounted, "Update").click();
    const parts = dialog_parts_in(mounted.shadow_root);
    type_name(parts, "Dusk");
    press_key_in_hotkey_field(parts, "u");
    const revocations = vi.spyOn(URL, "revokeObjectURL");
    const emblem_displays = vi.spyOn(URL, "createObjectURL");
    parts.save_button.click();
    await vi.waitFor(() => expect(custom_styles_for_world("clouds_in_the_sky")[0].display_name).toBe("Dusk"));
    const [updated] = custom_styles_for_world("clouds_in_the_sky");
    const [stored] = await read_stored_custom_style_records();
    const current_settings = mounted.world.read_settings();

    expect({
      cached: { display_name: updated.display_name, hotkey: updated.hotkey, settings: updated.settings },
      stored: { display_name: stored.display_name, hotkey: stored.hotkey, settings: stored.settings },
      cloud_count_saved: (stored.settings as Record<string, unknown>).target_cloud_count,
      emblem_shown_is_the_fresh_capture: emblem_displays.mock.calls.at(-1)?.[0] === canvas_blob_requests.at(-1)?.blob,
      emblem_shown_is_the_old_one: emblem_displays.mock.calls.at(-1)?.[0] === original_emblem,
      old_emblem_released: revocations.mock.calls.some(([url]) => url === original.image_url),
    }).toEqual({
      cached: { display_name: "Dusk", hotkey: "u", settings: current_settings },
      stored: { display_name: "Dusk", hotkey: "u", settings: current_settings },
      cloud_count_saved: 6,
      emblem_shown_is_the_fresh_capture: true,
      emblem_shown_is_the_old_one: false,
      old_emblem_released: true,
    });
  });

  test("Update deletes the style.", async () => {
    const original = await save_style({ display_name: "Doomed", hotkey: "d" });
    const mounted = mount_world_for_saved_style(original);
    press_key("c");
    open_actions_button(mounted, "Update").click();
    const parts = dialog_parts_in(mounted.shadow_root);
    parts.delete_button?.click();
    parts.delete_button?.click();
    await vi.waitFor(() => expect(custom_styles_for_world("clouds_in_the_sky")).toHaveLength(0));

    expect({ cached: all_custom_styles().length, stored: await stored_custom_style_count() }).toEqual({
      cached: 0,
      stored: 0,
    });
  });

  test("Deleting the style releases the binding back to shipped and frees the hotkey.", async () => {
    const original = await save_style({ display_name: "Doomed", hotkey: "d" });
    const mounted = mount_world_for_saved_style(original);
    press_key("c");
    const update_button = open_actions_button(mounted, "Update");
    open_actions_button(mounted, "New").click();
    const probing_parts = dialog_parts_in(mounted.shadow_root);
    press_key_in_hotkey_field(probing_parts, "d");
    const hotkey_taken_before = (probing_parts.hotkey_message.textContent ?? "") !== "";
    probing_parts.cancel_button.click();
    await let_pending_work_finish();

    update_button.click();
    const deleting_parts = dialog_parts_in(mounted.shadow_root);
    deleting_parts.delete_button?.click();
    deleting_parts.delete_button?.click();
    await vi.waitFor(() => expect(update_button.hidden).toBe(true));
    open_actions_button(mounted, "New").click();
    const reusing_parts = dialog_parts_in(mounted.shadow_root);
    type_name(reusing_parts, "Next");
    press_key_in_hotkey_field(reusing_parts, "d");

    expect({
      hotkey_taken_before,
      update_hidden_after: update_button.hidden,
      hotkey_free_after: reusing_parts.hotkey_message.textContent === "" && !reusing_parts.save_button.disabled,
    }).toEqual({ hotkey_taken_before: true, update_hidden_after: true, hotkey_free_after: true });
    reusing_parts.cancel_button.click();
    await let_pending_work_finish();
  });
});

describe("The shadow boundary", () => {
  test("Each cloud world encapsulates its scene in an open shadow root.", () => {
    const reports = mount_all_cloud_worlds().map((mounted) => ({
      shadow_root_mode: mounted.world.element.shadowRoot?.mode,
      scene_elements_in_the_light_tree: mounted.world.element.children.length,
      scene_elements_in_the_shadow_root:
        mounted.shadow_root.querySelectorAll(".meadow, .performance-hint, .world-panel").length > 0,
    }));

    expect(reports).toEqual(
      for_every_world({
        shadow_root_mode: "open",
        scene_elements_in_the_light_tree: 0,
        scene_elements_in_the_shadow_root: true,
      }),
    );
  });

  test("Document CSS cannot match inside a cloud world's shadow root.", () => {
    const scene_selector = [
      ".meadow",
      ".meadow__hills",
      ".world-panel",
      ".performance-hint",
      ".fps-counter",
      ".clouds-scene__sky-clouds",
      ".fractal-clouds__sky",
    ].join(", ");
    const head_styles_before = document.head.querySelectorAll("style").length;
    const worlds = mount_all_cloud_worlds();

    expect({
      scene_elements_the_document_can_match: document.querySelectorAll(scene_selector).length,
      every_world_has_scene_elements_inside: worlds.every(
        (mounted) => mounted.shadow_root.querySelectorAll(scene_selector).length > 0,
      ),
      every_world_carries_its_own_styles: worlds.every((mounted) => mounted.shadow_root.querySelectorAll("style").length > 0),
      styles_added_to_the_document_head: document.head.querySelectorAll("style").length - head_styles_before,
    }).toEqual({
      scene_elements_the_document_can_match: 0,
      every_world_has_scene_elements_inside: true,
      every_world_carries_its_own_styles: true,
      styles_added_to_the_document_head: 0,
    });
  });

  test("Themes are app-only and reach no world.", () => {
    const reports = Object.fromEntries(
      cloud_world_ids.map((world_id) => {
        const scenes = new Set<string>();
        const themes_on_the_document: Array<string | undefined> = [];
        let theme_attributes_inside_the_world = 0;
        for (const theme_id of theme_ids) {
          write_theme(theme_id);
          apply_theme();
          themes_on_the_document.push(document.documentElement.dataset.theme);
          const mounted = mount_cloud_world(world_id);
          scenes.add(mounted.shadow_root.innerHTML);
          theme_attributes_inside_the_world +=
            mounted.shadow_root.querySelectorAll("[data-theme]").length + (mounted.world.element.hasAttribute("data-theme") ? 1 : 0);
          unmount_cloud_world(mounted);
        }
        return [world_id, { themes_on_the_document, distinct_scenes: scenes.size, theme_attributes_inside_the_world }];
      }),
    );

    expect(reports).toEqual(
      Object.fromEntries(
        cloud_world_ids.map((world_id) => [
          world_id,
          { themes_on_the_document: [...theme_ids], distinct_scenes: 1, theme_attributes_inside_the_world: 0 },
        ]),
      ),
    );
  });
});

describe("The performance hint and the WebGL notice", () => {
  test("Every cloud world carries an in-scene performance hint.", () => {
    const hint_counts = mount_all_cloud_worlds().map(
      (mounted) => mounted.shadow_root.querySelectorAll(".performance-hint").length,
    );

    expect(hint_counts).toEqual(for_every_world(1));
  });

  test("The performance hint is a badge with the glyph U+1F975 in the top-right corner.", () => {
    const badge_glyphs = mount_all_cloud_worlds().map(
      (mounted) => must_find(mounted.shadow_root, ".performance-hint .performance-hint__badge").textContent,
    );

    expect(badge_glyphs).toEqual(for_every_world(String.fromCodePoint(0x1f975)));
  });

  test("The badge is driven by frame-rate sampling with hysteresis.", () => {
    // The behaviour names no thresholds, so the test looks for the frame rates at which a quiet badge stays quiet and a shown badge stays shown; ten seconds leave a whole sampling window at the tested rate after the slow phase.
    const slow_frames_per_second = 5;
    const badge_shown_after = (frames_per_second: number, starts_shown: boolean): boolean => {
      const hint = create_performance_hint({ read_step_milliseconds: () => 0 });
      if (starts_shown) frame_clock.deliver_frames(slow_frames_per_second * 4, 1000 / slow_frames_per_second);
      frame_clock.deliver_frames(frames_per_second * 10, 1000 / frames_per_second);
      const shown = hint.element.dataset.active === "true";
      hint.dispose();
      return shown;
    };
    const tested_rates = Array.from(Array(56).keys(), (index) => index + 5);
    const rates_where_both_states_hold = tested_rates.filter(
      (frames_per_second) => !badge_shown_after(frames_per_second, false) && badge_shown_after(frames_per_second, true),
    );

    expect({
      slow_machine_shows_the_badge: badge_shown_after(10, false),
      healthy_machine_keeps_it_hidden: !badge_shown_after(30, false),
      recovery_hides_the_badge: !badge_shown_after(30, true),
      has_a_band_where_both_states_hold: rates_where_both_states_hold.some((rate) => rates_where_both_states_hold.includes(rate + 1)),
    }).toEqual({
      slow_machine_shows_the_badge: true,
      healthy_machine_keeps_it_hidden: true,
      recovery_hides_the_badge: true,
      has_a_band_where_both_states_hold: true,
    });
  });

  test("A click on the badge opens its explanation.", () => {
    const worlds = mount_all_cloud_worlds();
    const explanations = worlds.map((mounted) => must_find<HTMLDialogElement>(mounted.shadow_root, ".performance-hint dialog"));
    const open_before_the_click = explanations.map((dialog) => dialog.open);
    for (const mounted of worlds) must_find(mounted.shadow_root, ".performance-hint__badge").click();

    expect({
      open_before_the_click,
      open_after_the_click: explanations.map((dialog) => dialog.open),
      explanation_says_something: explanations.every((dialog) => (dialog.textContent ?? "").trim() !== ""),
    }).toEqual({
      open_before_the_click: for_every_world(false),
      open_after_the_click: for_every_world(true),
      explanation_says_something: true,
    });
  });

  test("While a settings panel is open, the performance hint carries a frame-rate readout.", () => {
    const worlds = mount_all_cloud_worlds();
    start_worlds(worlds, frames_into_ramp_up);
    const readout_of = (mounted: Mounted_world): HTMLElement => must_find(mounted.shadow_root, ".fps-counter");
    const readout_states = [worlds.map((mounted) => readout_of(mounted).dataset.active)];
    press_key("m");
    readout_states.push(worlds.map((mounted) => readout_of(mounted).dataset.active));
    frame_clock.deliver_frames(15, frame_interval_milliseconds);
    const readings = worlds.map((mounted) => must_find(readout_of(mounted), ".fps-counter__value").textContent?.trim());
    press_key("m");
    readout_states.push(worlds.map((mounted) => readout_of(mounted).dataset.active));

    expect({ readout_states, readings }).toEqual({
      readout_states: [for_every_world("false"), for_every_world("true"), for_every_world("false")],
      readings: for_every_world("30"),
    });
  });

  test("The WebGL world reports its one dependency instead of probing for it", () => {
    const requests_while_creating_the_world = stub_canvas_get_context(() => null);
    mount_cloud_world("fractal_clouds_WebGL");
    const WebGL_requests = requests_while_creating_the_world.filter((request) =>
      request.context_identifier.includes("webgl"),
    ).length;

    const fired_without_WebGL: Gl_context_state[] = [];
    create_fractal_cloud_gl_renderer(document.createElement("canvas"), (state) => fired_without_WebGL.push(state));

    const fake_WebGL_context = create_fake_WebGL_context();
    stub_canvas_get_context((request) => (request.context_identifier === "webgl" ? fake_WebGL_context : null));
    const canvas_with_WebGL = document.createElement("canvas");
    const fired_with_WebGL: Gl_context_state[] = [];
    create_fractal_cloud_gl_renderer(canvas_with_WebGL, (state) => fired_with_WebGL.push(state));
    canvas_with_WebGL.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));

    expect({ WebGL_requests, fired_without_WebGL, fired_with_WebGL }).toEqual({
      WebGL_requests: 1,
      fired_without_WebGL: ["unavailable"],
      fired_with_WebGL: ["ready", "lost"],
    });
  });

  test("When the renderer fires the context state unavailable or lost, the WebGL world answers with a quiet notice card at the top of the sky", () => {
    install_paint_worker_stub();
    const answer_to = (state: "unavailable" | "lost") => {
      visual_notice_log.entries.length = 0;
      const mounted = mount_cloud_world("fractal_clouds_WebGL");
      const notice = must_find(mounted.shadow_root, ".fractal-clouds__context-notice");
      let notice_hidden_before_the_failure: boolean | null = null;
      if (state === "lost") {
        notice_hidden_before_the_failure = notice.hidden && visual_notice_log.entries.length === 0;
        must_find(mounted.shadow_root, "canvas.fractal-clouds__canvas").dispatchEvent(
          new Event("webglcontextlost", { cancelable: true }),
        );
      }
      start_worlds([mounted], frames_past_ramp_up);
      const [logged] = visual_notice_log.entries;
      return {
        notice_hidden_before_the_failure,
        notice_shown: !notice.hidden,
        notice_has_text: (notice.textContent ?? "") !== "",
        log_entries: visual_notice_log.entries.length,
        entry_names_the_world_and_the_notice: logged?.world_id === "fractal_clouds_WebGL" && logged.detail === notice.textContent,
        sky_phase: mounted.world.element.dataset.phase,
        meadow_grows: flora_scales_of(mounted).grass_scale > 0,
      };
    };
    const answer_to_unavailable = answer_to("unavailable");
    stub_canvas_get_context((request) => (request.context_identifier === "webgl" ? create_fake_WebGL_context() : null));
    const answer_to_lost = answer_to("lost");

    expect({ unavailable: answer_to_unavailable, lost: answer_to_lost }).toEqual({
      unavailable: {
        notice_hidden_before_the_failure: null,
        notice_shown: true,
        notice_has_text: true,
        log_entries: 1,
        entry_names_the_world_and_the_notice: true,
        sky_phase: "running",
        meadow_grows: true,
      },
      lost: {
        notice_hidden_before_the_failure: true,
        notice_shown: true,
        notice_has_text: true,
        log_entries: 1,
        entry_names_the_world_and_the_notice: true,
        sky_phase: "running",
        meadow_grows: true,
      },
    });
  });

  test("A machine without WebGL sees the scene minus the clouds and a sentence saying why.", () => {
    install_paint_worker_stub();
    const mounted = mount_cloud_world("fractal_clouds_WebGL");
    start_worlds([mounted], frames_past_ramp_up);
    const notice = must_find(mounted.shadow_root, ".fractal-clouds__context-notice");

    expect({
      meadow_hills: mounted.shadow_root.querySelectorAll(".meadow__hills").length,
      meadow_flora_grows: flora_scales_of(mounted).grass_scale > 0,
      notice_shown: !notice.hidden,
      notice_is_a_sentence: /^\S+(\s+\S+)+\.$/.test((notice.textContent ?? "").trim()),
    }).toEqual({ meadow_hills: 1, meadow_flora_grows: true, notice_shown: true, notice_is_a_sentence: true });
  });

  test("The shelf button stays unconditional.", () => {
    const requests = stub_canvas_get_context(() => null);
    const chosen_world_ids: string[] = [];
    const shelf = build_thinking_visual_shelf((visual) => chosen_world_ids.push(visual.world_id));
    document.body.append(shelf);
    const WebGL_caption = shipped_fractal_WebGL_styles()[0].display_name;
    const WebGL_button = Array.from(shelf.querySelectorAll<HTMLButtonElement>("button.thinking-visual-shelf__button")).find(
      (button) => button.querySelector(".thinking-visual-shelf__caption")?.textContent === WebGL_caption,
    );
    WebGL_button?.click();

    expect({
      button_is_on_the_shelf: WebGL_button !== undefined,
      button_is_enabled: WebGL_button?.disabled === false,
      chosen_world_ids,
      WebGL_probes: requests.filter((request) => request.context_identifier.includes("webgl")).length,
    }).toEqual({
      button_is_on_the_shelf: true,
      button_is_enabled: true,
      chosen_world_ids: ["fractal_clouds_WebGL"],
      WebGL_probes: 0,
    });
  });
});
