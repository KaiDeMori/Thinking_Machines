import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gallery_settings_storage_prefix } from "@src/dev/gallery_settings_storage_prefix";
import { log_thinking_visual_notice } from "@src/diagnostics/file_log";
import {
  build_custom_style_record,
  delete_custom_style_record,
  validate_stored_custom_style,
} from "@src/storage/custom_style_store";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { expert_world_ids_storage_key, read_expert_world_ids, write_theme } from "@src/storage/preference_store";
import { count_records } from "@src/storage/seam/database_seam";
import { apply_theme } from "@src/theme/theme_application";
import { begin_edit, begin_save_new } from "@src/thinking_visuals/custom_style_controller";
import {
  open_custom_style_dialog,
  type Custom_style_dialog_options,
} from "@src/thinking_visuals/custom_style_dialog";
import {
  all_custom_styles,
  custom_styles_for_world,
  delete_custom_style,
  load_custom_styles,
  save_new_custom_style,
  update_custom_style,
  type Custom_style_entry,
} from "@src/thinking_visuals/custom_styles";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { fractal_clouds_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_controls";
import { fractal_clouds_WebGL_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_WebGL_controls";
import {
  create_world_panels,
  type Panel_control_definition,
  type Panel_id,
  type World_panels_config,
} from "@src/thinking_visuals/panels/world_panels";
import { create_performance_hint } from "@src/thinking_visuals/performance_hint";
import type { Thinking_visual, Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";
import { thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import { create_thinking_visual_overlay } from "@src/thinking_visuals/thinking_visual_overlay";
import {
  build_thinking_visual_shelf,
  custom_style_buttons,
  shipped_buttons_for_world,
} from "@src/thinking_visuals/thinking_visual_shelf";
import { canvas_to_blob, paint_thumbnail, thumbnail_size } from "@src/thinking_visuals/thumbnail/thumbnail";
import { capped_frames_per_second, create_capped_frame_loop } from "@src/thinking_visuals/visuals/capped_frame_loop";
import {
  create_clouds_in_the_sky,
  default_clouds_in_the_sky_settings,
  shipped_cloud_modes,
  type Clouds_in_the_sky_settings,
} from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import {
  create_fractal_cloud_gl_renderer,
  type Gl_context_state,
} from "@src/thinking_visuals/visuals/fractal_cloud_gl_renderer";
import {
  create_fractal_cloud_population_engine,
  type Cloud_core,
} from "@src/thinking_visuals/visuals/fractal_cloud_population_engine";
import {
  create_fractal_clouds,
  default_fractal_clouds_settings,
  shipped_fractal_styles,
} from "@src/thinking_visuals/visuals/fractal_clouds";
import {
  create_fractal_clouds_WebGL,
  default_fractal_clouds_WebGL_settings,
  shipped_fractal_WebGL_styles,
} from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";
import { create_meadow, default_meadow_settings } from "@src/thinking_visuals/visuals/meadow";
import type { Meadow_paint_message } from "@src/thinking_visuals/visuals/meadow_paint_protocol";

// Vitest turns every `?inline` stylesheet into an empty string, so each one is replaced by its own file name, which lets a test read from disk exactly the sheets a world injected.
vi.mock("@src/styles/clouds_in_the_sky.css?inline", () => ({ default: "clouds_in_the_sky.css" }));
vi.mock("@src/styles/fractal_clouds.css?inline", () => ({ default: "fractal_clouds.css" }));
vi.mock("@src/styles/fractal_clouds_WebGL.css?inline", () => ({ default: "fractal_clouds_WebGL.css" }));
vi.mock("@src/styles/meadow.css?inline", () => ({ default: "meadow.css" }));
vi.mock("@src/styles/world_panels.css?inline", () => ({ default: "world_panels.css" }));
vi.mock("@src/styles/performance_hint.css?inline", () => ({ default: "performance_hint.css" }));
vi.mock("@src/styles/fps_counter.css?inline", () => ({ default: "fps_counter.css" }));
vi.mock("@src/styles/custom_style_dialog.css?inline", () => ({ default: "custom_style_dialog.css" }));

vi.mock("@src/thinking_visuals/visuals/capped_frame_loop", async (import_original) => {
  const original = await import_original<typeof import("@src/thinking_visuals/visuals/capped_frame_loop")>();
  return { ...original, create_capped_frame_loop: vi.fn(original.create_capped_frame_loop) };
});

vi.mock("@src/thinking_visuals/visuals/fractal_cloud_population_engine", async (import_original) => {
  const original = await import_original<typeof import("@src/thinking_visuals/visuals/fractal_cloud_population_engine")>();
  return { ...original, create_fractal_cloud_population_engine: vi.fn(original.create_fractal_cloud_population_engine) };
});

vi.mock("@src/diagnostics/file_log", async (import_original) => {
  const original = await import_original<typeof import("@src/diagnostics/file_log")>();
  return { ...original, log_thinking_visual_notice: vi.fn() };
});

interface Frame_driver {
  now_milliseconds(): number;
  advance_clock(milliseconds: number): void;
  advance_frames(count: number, interval_milliseconds: number): void;
}

interface Disposable_thing {
  dispose(): void;
}

interface Cloud_world extends Disposable_thing {
  readonly element: HTMLElement;
  start(): void;
  finish(): void;
  read_open_panels(): Panel_id[];
  open_panels(open: readonly Panel_id[]): void;
  respawn_clouds(): void;
  set_time_scale(factor: number): void;
  read_settings(): object;
}

interface World_kind {
  world_id: string;
  create(seed: number): Cloud_world;
}

interface Recorded_worker {
  messages: { message: Meadow_paint_message; transfer: unknown }[];
  terminated: boolean;
}

interface Paint_worker_recorder {
  workers: Recorded_worker[];
  offscreen_token: object;
}

interface Recorded_call {
  name: string;
  call_arguments: unknown[];
}

interface Canvas_context_log {
  requests: string[];
  webgl_calls: Recorded_call[];
  calls_by_canvas: Map<HTMLCanvasElement, Recorded_call[]>;
}

interface To_blob_log {
  requests: { canvas: HTMLCanvasElement; type: string | undefined; quality: unknown }[];
  blobs: Blob[];
}

interface Control_summary {
  kind: string;
  label: string;
  panel: string;
  friendly: boolean;
  fields: string[];
}

interface Synthetic_settings {
  count: number;
  enabled: boolean;
  mode: string;
  low: number;
  high: number;
}

interface Dialog_parts {
  dialog: HTMLDialogElement;
  card: HTMLElement;
  preview: HTMLCanvasElement;
  reroll_button: HTMLButtonElement;
  name_input: HTMLInputElement;
  hotkey_row: HTMLElement;
  hotkey_input: HTMLInputElement;
  hotkey_message: HTMLElement;
  cancel_button: HTMLButtonElement;
  save_button: HTMLButtonElement;
  delete_button: HTMLButtonElement | null;
}

const repository_root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const world_kinds: readonly World_kind[] = [
  {
    world_id: "clouds_in_the_sky",
    create: (seed) => create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), seed),
  },
  {
    world_id: "fractal_clouds",
    create: (seed) => create_fractal_clouds(default_fractal_clouds_settings(), seed),
  },
  {
    world_id: "fractal_clouds_WebGL",
    create: (seed) => create_fractal_clouds_WebGL(default_fractal_clouds_WebGL_settings(), seed),
  },
];

const readout_metrics = { base_cloud_width: 320, fastest_cloud_drift_pixels_per_second: 25 };

const stub_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

let frame_driver: Frame_driver;
const created_things: Disposable_thing[] = [];
const document_listeners: {
  type: string;
  listener: EventListenerOrEventListenerObject;
  options: boolean | AddEventListenerOptions | undefined;
}[] = [];

type Size_entries = { target: Element; contentRect: { width: number; height: number } }[];

class Controllable_resize_observer {
  static readonly live_observers = new Set<Controllable_resize_observer>();
  private readonly observed_targets = new Set<Element>();
  private readonly notify: (entries: Size_entries) => void;

  constructor(notify: (entries: Size_entries) => void) {
    this.notify = notify;
    Controllable_resize_observer.live_observers.add(this);
  }

  observe(target: Element): void {
    this.observed_targets.add(target);
  }

  unobserve(target: Element): void {
    this.observed_targets.delete(target);
  }

  disconnect(): void {
    this.observed_targets.clear();
    Controllable_resize_observer.live_observers.delete(this);
  }

  deliver_size(width: number, height: number): void {
    if (this.observed_targets.size === 0) return;
    this.notify(Array.from(this.observed_targets, (target) => ({ target, contentRect: { width, height } })));
  }
}

function deliver_size_to_all_observers(width: number, height: number): void {
  for (const observer of Array.from(Controllable_resize_observer.live_observers)) observer.deliver_size(width, height);
}

function install_frame_driver(): Frame_driver {
  let now_milliseconds = 0;
  let next_handle = 1;
  const pending_callbacks = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback): number => {
    const handle = next_handle;
    next_handle += 1;
    pending_callbacks.set(handle, callback);
    return handle;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number): void => {
    pending_callbacks.delete(handle);
  });
  vi.spyOn(performance, "now").mockImplementation(() => now_milliseconds);
  return {
    now_milliseconds: () => now_milliseconds,
    advance_clock(milliseconds) {
      now_milliseconds += milliseconds;
    },
    advance_frames(count, interval_milliseconds) {
      for (let frame_index = 0; frame_index < count; frame_index += 1) {
        now_milliseconds += interval_milliseconds;
        const due_callbacks = Array.from(pending_callbacks.values());
        pending_callbacks.clear();
        for (const callback of due_callbacks) callback(now_milliseconds);
      }
    },
  };
}

// The worlds register their key handlers on the document and never see a teardown from the gallery or the probe, so every listener a test adds is removed when the test ends.
function install_document_listener_ledger(): void {
  const add_listener = document.addEventListener.bind(document);
  vi.spyOn(document, "addEventListener").mockImplementation((type, listener, options) => {
    document_listeners.push({ type, listener, options });
    add_listener(type, listener, options);
  });
}

// jsdom has neither Worker nor transferControlToOffscreen, so the paint worker the meadow talks to is replaced by a recorder.
function install_paint_worker_fake(): Paint_worker_recorder {
  const workers: Recorded_worker[] = [];
  const offscreen_token = {};
  class Recording_worker {
    readonly recorded: Recorded_worker = { messages: [], terminated: false };

    constructor() {
      workers.push(this.recorded);
    }

    postMessage(message: Meadow_paint_message, transfer?: unknown): void {
      this.recorded.messages.push({ message, transfer });
    }

    terminate(): void {
      this.recorded.terminated = true;
    }
  }
  vi.stubGlobal("Worker", Recording_worker);
  Object.defineProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen", {
    configurable: true,
    writable: true,
    value: () => offscreen_token,
  });
  return { workers, offscreen_token };
}

// jsdom implements no SVG geometry; the meadow samples its hill crests through these two calls once it has a size.
function install_svg_geometry_stubs(): void {
  Object.defineProperty(SVGElement.prototype, "getTotalLength", { configurable: true, writable: true, value: () => 100 });
  Object.defineProperty(SVGElement.prototype, "getPointAtLength", {
    configurable: true,
    writable: true,
    value: (length: number) => ({ x: length, y: 60 }),
  });
}

function remove_prototype_stubs(): void {
  const canvas_prototype = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  delete canvas_prototype.transferControlToOffscreen;
  const svg_prototype = SVGElement.prototype as unknown as Record<string, unknown>;
  delete svg_prototype.getTotalLength;
  delete svg_prototype.getPointAtLength;
}

function create_recording_context(calls: Recorded_call[]): object {
  const assigned_properties = new Map<string, unknown>();
  return new Proxy(
    {},
    {
      get(target, property) {
        if (typeof property !== "string") return Reflect.get(target, property);
        if (assigned_properties.has(property)) return assigned_properties.get(property);
        return (...call_arguments: unknown[]) => {
          calls.push({ name: property, call_arguments });
          if (property === "createLinearGradient" || property === "createRadialGradient") {
            return {
              addColorStop: (...stop_arguments: unknown[]) => {
                calls.push({ name: "addColorStop", call_arguments: stop_arguments });
              },
            };
          }
          return undefined;
        };
      },
      set(target, property, value) {
        if (typeof property !== "string") return Reflect.set(target, property, value);
        assigned_properties.set(property, value);
        calls.push({ name: `set ${property}`, call_arguments: [value] });
        return true;
      },
    },
  );
}

function create_fake_webgl_context(calls: Recorded_call[]): object {
  const constants = new Map<string, number>();
  return new Proxy(
    {},
    {
      get(target, property) {
        if (typeof property !== "string") return Reflect.get(target, property);
        if (/^[A-Z][A-Z0-9_]*$/.test(property)) {
          if (!constants.has(property)) constants.set(property, constants.size + 1);
          return constants.get(property);
        }
        return (...call_arguments: unknown[]) => {
          calls.push({ name: property, call_arguments });
          if (property === "getShaderParameter" || property === "getProgramParameter") return true;
          if (property.startsWith("create") || property === "getUniformLocation") return { made_by: property };
          if (property === "getAttribLocation") return 0;
          return null;
        };
      },
    },
  );
}

function install_canvas_contexts(webgl: "unavailable" | "ready"): Canvas_context_log {
  const log: Canvas_context_log = { requests: [], webgl_calls: [], calls_by_canvas: new Map() };
  const contexts = new Map<HTMLCanvasElement, object>();
  const provide = function (this: HTMLCanvasElement, context_kind: string): object | null {
    log.requests.push(context_kind);
    const existing = contexts.get(this);
    if (existing !== undefined) return existing;
    let created: object | null = null;
    if (context_kind === "2d") {
      const calls: Recorded_call[] = [];
      log.calls_by_canvas.set(this, calls);
      created = create_recording_context(calls);
    } else if (context_kind === "webgl" && webgl === "ready") {
      created = create_fake_webgl_context(log.webgl_calls);
    }
    if (created !== null) contexts.set(this, created);
    return created;
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    provide as unknown as typeof HTMLCanvasElement.prototype.getContext,
  );
  return log;
}

function install_image_recorder(): string[] {
  const sources: string[] = [];
  class Recording_image {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;

    set src(value: string) {
      sources.push(value);
      queueMicrotask(() => this.onload?.());
    }
  }
  vi.stubGlobal("Image", Recording_image);
  return sources;
}

function install_to_blob_stub(): To_blob_log {
  const log: To_blob_log = { requests: [], blobs: [] };
  const capture = function (this: HTMLCanvasElement, callback: BlobCallback, type?: string, quality?: unknown): void {
    const blob = new Blob([`emblem ${log.blobs.length + 1}`], { type: type ?? "image/png" });
    log.requests.push({ canvas: this, type, quality });
    log.blobs.push(blob);
    callback(blob);
  };
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    capture as unknown as typeof HTMLCanvasElement.prototype.toBlob,
  );
  return log;
}

function flush_microtasks(): Promise<void> {
  return new Promise((resolve_flush) => setTimeout(resolve_flush, 0));
}

function track<Thing extends Disposable_thing>(thing: Thing): Thing {
  created_things.push(thing);
  return thing;
}

function create_tracked_world(kind: World_kind, seed = 1): Cloud_world {
  return track(kind.create(seed));
}

function shadow_root_of(world: { element: HTMLElement }): ShadowRoot {
  const shadow_root = world.element.shadowRoot;
  if (shadow_root === null) throw new Error("The world has no open shadow root.");
  return shadow_root;
}

function query_required<Found extends Element>(root: ParentNode, selector: string): Found {
  const found = root.querySelector<Found>(selector);
  if (found === null) throw new Error(`Nothing matches ${selector}.`);
  return found;
}

function find_button(root: ParentNode, label_start: string): HTMLButtonElement {
  const found = Array.from(root.querySelectorAll("button")).find((button) => button.textContent?.startsWith(label_start));
  if (found === undefined) throw new Error(`No button starts with ${label_start}.`);
  return found;
}

function press_key(key: string, target: EventTarget = document.body): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, composed: true });
  target.dispatchEvent(event);
  return event;
}

function latest_growth(worker: Recorded_worker): { grass_scale: number; flower_scale: number } {
  for (let index = worker.messages.length - 1; index >= 0; index -= 1) {
    const message = worker.messages[index].message;
    if (message.kind === "growth" || message.kind === "scene") {
      return { grass_scale: message.grass_scale, flower_scale: message.flower_scale };
    }
  }
  throw new Error("The worker received no growth state.");
}

function last_worker(paint: Paint_worker_recorder): Recorded_worker {
  return paint.workers[paint.workers.length - 1];
}

function read_source_file(relative_path: string): string {
  return readFileSync(resolve(repository_root, relative_path), "utf8");
}

function list_files(directory: string, extension: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entry_path = resolve(directory, entry.name);
    if (entry.isDirectory()) found.push(...list_files(entry_path, extension));
    else if (entry.name.endsWith(extension)) found.push(entry_path);
  }
  return found;
}

function read_rule_declarations(css_text: string, selector: string): Record<string, string> {
  const declarations: Record<string, string> = {};
  const without_comments = css_text.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of without_comments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].split(",").map((candidate) => candidate.trim());
    if (!selectors.includes(selector)) continue;
    for (const declaration of match[2].split(";")) {
      const separator_index = declaration.indexOf(":");
      if (separator_index < 0) continue;
      declarations[declaration.slice(0, separator_index).trim()] = declaration.slice(separator_index + 1).trim();
    }
  }
  return declarations;
}

function style_sheet_names_of(shadow_root: ShadowRoot): string[] {
  return Array.from(shadow_root.querySelectorAll("style"), (style) => style.textContent ?? "");
}

function summarize_roster<Settings extends object>(
  roster: readonly Panel_control_definition<Settings>[],
): Control_summary[] {
  return roster.map((definition) => ({
    kind: definition.kind,
    label: definition.label,
    panel: definition.panel,
    friendly: definition.friendly,
    fields: definition.kind === "dual_range" ? [definition.min_field, definition.max_field] : [definition.field],
  }));
}

function roster_of(world_id: string): Control_summary[] {
  if (world_id === "clouds_in_the_sky") return summarize_roster(clouds_in_the_sky_panel_controls(readout_metrics));
  if (world_id === "fractal_clouds") return summarize_roster(fractal_clouds_panel_controls(readout_metrics));
  return summarize_roster(fractal_clouds_WebGL_panel_controls(readout_metrics));
}

function label_of(roster: readonly Control_summary[], field: string): string {
  const control = roster.find((candidate) => candidate.fields.includes(field));
  if (control === undefined) throw new Error(`No control drives ${field}.`);
  return control.label;
}

function control_rows_of(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(".world-panel__row, .world-panel__check"));
}

function find_control_row(root: ParentNode, label: string): HTMLElement {
  const found = control_rows_of(root).find((row) => row.querySelector(".world-panel__label")?.textContent === label);
  if (found === undefined) throw new Error(`No control row is labelled ${label}.`);
  return found;
}

function set_range_value(row: HTMLElement, value: number): void {
  const input = query_required<HTMLInputElement>(row, "input[type=range]");
  input.value = String(value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function synthetic_panels_config(): World_panels_config<Synthetic_settings> {
  return {
    world_id: "synthetic_world",
    controls: [
      { kind: "number", field: "count", label: "Count", panel: "meadow", friendly: true, min: 0, max: 10, step: 1 },
      { kind: "checkbox", field: "enabled", label: "Enabled", panel: "meadow", friendly: false },
      { kind: "select", field: "mode", label: "Mode", panel: "clouds", friendly: true, options: ["a", "b"] },
      {
        kind: "dual_range",
        min_field: "low",
        max_field: "high",
        label: "Range",
        panel: "clouds",
        friendly: false,
        min: 0,
        max: 10,
        step: 1,
      },
    ],
    initial_settings: { count: 3, enabled: true, mode: "b", low: 2, high: 8 },
    apply_settings: () => {},
    on_author_mode_change: () => {},
  };
}

function classify_control_row(row: HTMLElement): string {
  if (row.querySelector(".world-panel__dual-range") !== null) return "dual_range";
  if (row.querySelector("select") !== null) return "select";
  const input = query_required<HTMLInputElement>(row, "input");
  return input.type === "range" ? "number" : input.type;
}

function dialog_parts_in(root: ParentNode): Dialog_parts {
  const dialog = query_required<HTMLDialogElement>(root, "dialog.custom-style-dialog");
  return {
    dialog,
    card: query_required(dialog, ".custom-style-dialog__card"),
    preview: query_required(dialog, ".custom-style-dialog__preview"),
    reroll_button: query_required(dialog, ".custom-style-dialog__reroll"),
    name_input: query_required(dialog, ".custom-style-dialog__name"),
    hotkey_row: query_required(dialog, ".custom-style-dialog__hotkey-row"),
    hotkey_input: query_required(dialog, ".custom-style-dialog__hotkey"),
    hotkey_message: query_required(dialog, ".custom-style-dialog__hotkey-message"),
    cancel_button: query_required(dialog, ".custom-style-dialog__cancel"),
    save_button: query_required(dialog, ".custom-style-dialog__save"),
    delete_button: dialog.querySelector<HTMLButtonElement>(".custom-style-dialog__delete"),
  };
}

function type_name(parts: Dialog_parts, text: string): void {
  parts.name_input.value = text;
  parts.name_input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_hotkey(parts: Dialog_parts, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  parts.hotkey_input.dispatchEvent(event);
  return event;
}

function dialog_options(overrides: Partial<Custom_style_dialog_options> = {}): Custom_style_dialog_options {
  return {
    host: document.body,
    world_id: "clouds_in_the_sky",
    settings: default_clouds_in_the_sky_settings(),
    mode: "create",
    hotkey_owners: new Map(),
    ...overrides,
  };
}

function throws(action: () => unknown): boolean {
  try {
    action();
    return false;
  } catch {
    return true;
  }
}

async function save_plain_style(
  display_name: string,
  hotkey?: string,
  world_id = "clouds_in_the_sky",
): Promise<Custom_style_entry> {
  return save_new_custom_style({
    world_id,
    display_name,
    hotkey,
    settings: default_clouds_in_the_sky_settings(),
    image_blob: make_emblem_blob(display_name),
  });
}

function make_emblem_blob(label = "emblem"): Blob {
  return new Blob([label], { type: "image/webp" });
}

async function save_style_through_world(world: Cloud_world, name: string, hotkey?: string): Promise<void> {
  const shadow_root = shadow_root_of(world);
  if (world.read_open_panels().length === 0) world.open_panels(["meadow"]);
  find_button(shadow_root, "New").click();
  const parts = dialog_parts_in(shadow_root);
  type_name(parts, name);
  if (hotkey !== undefined) press_hotkey(parts, hotkey);
  parts.save_button.click();
  await vi.waitFor(() => expect(find_button(shadow_root, "Update").hidden).toBe(false), { timeout: 3000 });
}

// fake-indexeddb hands a stored Blob back as a plain object, so the records are read without the validator.
async function read_raw_custom_style_records(): Promise<Record<string, unknown>[]> {
  const database = await open_personal_data_database();
  try {
    const store = database.transaction(custom_styles_store_name, "readonly").objectStore(custom_styles_store_name);
    return (await await_request(store.getAll())) as Record<string, unknown>[];
  } finally {
    database.close();
  }
}

async function open_gallery_page(): Promise<HTMLElement> {
  document.body.replaceChildren();
  const controls = document.createElement("div");
  controls.id = "gallery_controls";
  const overlay_host = document.createElement("div");
  overlay_host.id = "overlay_host";
  document.body.append(controls, overlay_host);
  vi.resetModules();
  await import("@src/dev/thinking_visuals_gallery");
  return controls;
}

async function open_probe_page(): Promise<HTMLElement> {
  document.body.replaceChildren();
  const probe_host = document.createElement("div");
  probe_host.id = "probe_host";
  const probe_readout = document.createElement("div");
  probe_readout.id = "probe_readout";
  document.body.append(probe_host, probe_readout);
  vi.resetModules();
  await import("@src/dev/fractal_clouds_probe");
  return probe_host;
}

function gallery_buttons_in_group(controls: HTMLElement, group_label: string): HTMLButtonElement[] {
  const buttons: HTMLButtonElement[] = [];
  let current_group = "";
  for (const child of Array.from(controls.children)) {
    if (child.classList.contains("gallery-group")) {
      current_group = child.textContent ?? "";
    } else if (child.classList.contains("gallery-settings")) {
      if (group_label === "Settings") buttons.push(...Array.from(child.querySelectorAll("button")));
    } else if (child instanceof HTMLButtonElement && current_group === group_label) {
      buttons.push(child);
    }
  }
  return buttons;
}

function gallery_scene_element(): HTMLElement {
  return query_required<HTMLElement>(document.body, "#overlay_host .thinking-visual");
}

function structure_signature(shadow_root: ShadowRoot): string[] {
  return Array.from(shadow_root.querySelectorAll("*"), (element) => `${element.localName}.${element.getAttribute("class") ?? ""}`);
}

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("ResizeObserver", Controllable_resize_observer);
  localStorage.clear();
  frame_driver = install_frame_driver();
  install_svg_geometry_stubs();
  install_document_listener_ledger();
  vi.mocked(create_capped_frame_loop).mockClear();
  vi.mocked(create_fractal_cloud_population_engine).mockClear();
  vi.mocked(log_thinking_visual_notice).mockClear();
  await load_custom_styles();
});

afterEach(() => {
  for (const thing of created_things.splice(0)) thing.dispose();
  for (const { type, listener, options } of document_listeners.splice(0)) document.removeEventListener(type, listener, options);
  Controllable_resize_observer.live_observers.clear();
  remove_prototype_stubs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  delete document.documentElement.dataset.thinkingVisualActive;
  delete document.documentElement.dataset.theme;
  document.documentElement.style.overflow = "";
});

describe("The worlds", () => {
  test("Each cloud world is a full-viewport scene grounded by the shared meadow.", () => {
    const viewport_layer = read_rule_declarations(
      read_source_file("src/styles/thinking_visual_overlay.css"),
      ".thinking-visual-overlay",
    );
    const worlds: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const shadow_root = shadow_root_of(create_tracked_world(kind));
      const own_sheet = style_sheet_names_of(shadow_root)[0];
      const host_rule = read_rule_declarations(read_source_file(`src/styles/${own_sheet}`), ":host");
      worlds[kind.world_id] = {
        meadows: shadow_root.querySelectorAll(".meadow").length,
        host_position: host_rule.position,
        host_inset: host_rule.inset,
      };
    }
    expect({ viewport_layer: { position: viewport_layer.position, inset: viewport_layer.inset }, worlds }).toEqual({
      viewport_layer: { position: "fixed", inset: "0" },
      worlds: Object.fromEntries(
        world_kinds.map((kind) => [kind.world_id, { meadows: 1, host_position: "absolute", host_inset: "0" }]),
      ),
    });
  });

  test("`clouds_in_the_sky` is the Bliss-style sky with its shipped modes.", () => {
    const modes = shipped_cloud_modes();
    const clouds_world = thinking_visuals.find((world) => world.world_id === "clouds_in_the_sky");
    const shelf_buttons = clouds_world === undefined ? [] : shipped_buttons_for_world(clouds_world);
    const host_rule = read_rule_declarations(read_source_file("src/styles/clouds_in_the_sky.css"), ":host");
    expect({
      shelf_style_ids: shelf_buttons.map((button) => button.style_id),
      shelf_captions: shelf_buttons.map((button) => button.caption),
      distinct_settings: new Set(modes.map((mode) => JSON.stringify(mode.settings))).size,
      more_than_one_mode: modes.length > 1,
      sky_is_vertical_gradient: host_rule.background.includes("linear-gradient(to bottom"),
    }).toEqual({
      shelf_style_ids: modes.map((mode) => mode.style_id),
      shelf_captions: modes.map((mode) => mode.display_name),
      distinct_settings: modes.length,
      more_than_one_mode: true,
      sky_is_vertical_gradient: true,
    });
  });

  test("`fractal_clouds` draws photoreal cloud edges displaced by one whole-sky noise field", () => {
    const world = create_fractal_clouds({ ...default_fractal_clouds_settings(), target_cloud_count: 3 }, 1);
    track(world);
    deliver_size_to_all_observers(800, 600);
    world.respawn_clouds();
    const shadow_root = shadow_root_of(world);
    const noise_frame = query_required(shadow_root, ".fractal-clouds__noise-frame");
    const filter = query_required(shadow_root, "filter");
    const turbulence = query_required(shadow_root, "feTurbulence");
    const displacement = query_required(shadow_root, "feDisplacementMap");
    expect({
      turbulence_primitives: shadow_root.querySelectorAll("feTurbulence").length,
      displacement_reads_the_noise: displacement.getAttribute("in2") === turbulence.getAttribute("result"),
      frame_uses_the_filter: noise_frame.getAttribute("filter") === `url(#${filter.id})`,
      clouds_inside_the_frame: noise_frame.children.length,
      puffs_outside_the_frame:
        shadow_root.querySelectorAll(".fractal-clouds__puff").length -
        noise_frame.querySelectorAll(".fractal-clouds__puff").length,
    }).toEqual({
      turbulence_primitives: 1,
      displacement_reads_the_noise: true,
      frame_uses_the_filter: true,
      clouds_inside_the_frame: 3,
      puffs_outside_the_frame: 0,
    });
  });

  test("`fractal_clouds_WebGL` draws the same clouds on the GPU against a baked noise texture.", async () => {
    const canvas_log = install_canvas_contexts("ready");
    const baked_sources = install_image_recorder();
    create_tracked_world(world_kinds[2]);
    deliver_size_to_all_observers(800, 600);
    frame_driver.advance_frames(1, 1000 / 30);
    await flush_microtasks();
    frame_driver.advance_frames(5, 1000 / 30);
    expect({
      noise_bakes: baked_sources.length,
      bake_is_fractal_noise: decodeURIComponent(baked_sources[0] ?? "").includes("feTurbulence"),
      gpu_draws: canvas_log.webgl_calls.filter((call) => call.name === "drawArrays").length,
      webgl_requests: canvas_log.requests.filter((kind) => kind === "webgl").length,
    }).toEqual({ noise_bakes: 1, bake_is_fractal_noise: true, gpu_draws: 5, webgl_requests: 1 });
  });

  test("`fractal_clouds_WebGL` exposes as settings the values the SVG world hardcodes.", () => {
    const svg_shadow_root = shadow_root_of(create_tracked_world(world_kinds[1]));
    const noise = query_required(svg_shadow_root, "feTurbulence");
    const blur = query_required(svg_shadow_root, "feGaussianBlur");
    const webgl_settings = default_fractal_clouds_WebGL_settings();
    const svg_fields = roster_of("fractal_clouds").flatMap((control) => control.fields);
    const webgl_only_fields = roster_of("fractal_clouds_WebGL")
      .flatMap((control) => control.fields)
      .filter((field) => !svg_fields.includes(field))
      .sort();
    expect({
      webgl_values: {
        base_frequency: `${webgl_settings.base_frequency_x} ${webgl_settings.base_frequency_y}`,
        noise_seed: String(webgl_settings.noise_seed),
        blur_std_deviation: String(webgl_settings.blur_std_deviation),
      },
      webgl_only_controls: webgl_only_fields,
    }).toEqual({
      webgl_values: {
        base_frequency: noise.getAttribute("baseFrequency"),
        noise_seed: noise.getAttribute("seed"),
        blur_std_deviation: blur.getAttribute("stdDeviation"),
      },
      webgl_only_controls: ["base_frequency_x", "base_frequency_y", "blur_std_deviation", "noise_seed"],
    });
  });

  test("The two fractal worlds share one population engine", () => {
    const shared_settings = { ...default_fractal_clouds_WebGL_settings(), target_cloud_count: 5 };
    const svg_world = track(create_fractal_clouds(shared_settings, 7));
    const webgl_world = track(create_fractal_clouds_WebGL(shared_settings, 7));
    const engines = vi.mocked(create_fractal_cloud_population_engine).mock.results.map((result) => result.value);
    const describe_population = (engine: (typeof engines)[number]): Cloud_core[] =>
      engine.read_clouds().map((cloud: Cloud_core) => ({
        center_x: cloud.center_x,
        base_center_y: cloud.base_center_y,
        half_width: cloud.half_width,
        half_height: cloud.half_height,
        speed_factor: cloud.speed_factor,
        age_seconds: cloud.age_seconds,
        bob_amplitude: cloud.bob_amplitude,
        bob_angular_speed: cloud.bob_angular_speed,
        bob_phase: cloud.bob_phase,
      }));

    deliver_size_to_all_observers(800, 600);
    svg_world.respawn_clouds();
    webgl_world.respawn_clouds();
    const svg_after_respawn = describe_population(engines[0]);
    const webgl_after_respawn = describe_population(engines[1]);
    frame_driver.advance_frames(60, 1000 / 30);
    const svg_after_drift = describe_population(engines[0]);
    const webgl_after_drift = describe_population(engines[1]);

    expect({
      engines_created: engines.length,
      population_sizes: [svg_after_respawn.length, webgl_after_respawn.length],
      drifted_left: webgl_after_drift[0].center_x < webgl_after_respawn[0].center_x,
      after_respawn: webgl_after_respawn,
      after_drift: webgl_after_drift,
    }).toEqual({
      engines_created: 2,
      population_sizes: [5, 5],
      drifted_left: true,
      after_respawn: svg_after_respawn,
      after_drift: svg_after_drift,
    });
  });

  test("A world's settings are one flat object", () => {
    const meadow_keys = Object.keys(default_meadow_settings());
    const settings_by_world: Record<string, object> = {
      clouds_in_the_sky: default_clouds_in_the_sky_settings(),
      fractal_clouds: default_fractal_clouds_settings(),
      fractal_clouds_WebGL: default_fractal_clouds_WebGL_settings(),
    };
    const summary = Object.fromEntries(
      Object.entries(settings_by_world).map(([world_id, settings]) => [
        world_id,
        {
          includes_meadow_half: meadow_keys.every((key) => key in settings),
          only_primitive_values: Object.values(settings).every(
            (value) => typeof value === "number" || typeof value === "boolean" || typeof value === "string",
          ),
          has_sky_half: Object.keys(settings).length > meadow_keys.length,
        },
      ]),
    );
    const every_world_is_flat = { includes_meadow_half: true, only_primitive_values: true, has_sky_half: true };
    expect(summary).toEqual({
      clouds_in_the_sky: every_world_is_flat,
      fractal_clouds: every_world_is_flat,
      fractal_clouds_WebGL: every_world_is_flat,
    });
  });

  test("A world's settings hold look and motion only, no identity and no pace.", () => {
    const identity_keys = ["style_id", "world_id", "display_name", "hotkey", "origin", "created_at"];
    const pace_pattern = /ramp|grow|pace/;
    const shipped_settings: object[] = [
      ...shipped_cloud_modes().map((mode) => mode.settings),
      ...shipped_fractal_styles().map((style) => style.settings),
      ...shipped_fractal_WebGL_styles().map((style) => style.settings),
    ];
    const offending_keys = shipped_settings.flatMap((settings) =>
      Object.keys(settings).filter((key) => identity_keys.includes(key) || pace_pattern.test(key)),
    );
    expect({ styles_checked: shipped_settings.length, offending_keys }).toEqual({
      styles_checked: shipped_cloud_modes().length + shipped_fractal_styles().length + shipped_fractal_WebGL_styles().length,
      offending_keys: [],
    });
  });

  test("A style cannot capture pace.", async () => {
    install_to_blob_stub();
    const paint = install_paint_worker_fake();
    const source_world = track(create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1));
    deliver_size_to_all_observers(800, 600);
    source_world.start();
    frame_driver.advance_frames(60, 1000 / 30);
    await save_style_through_world(source_world, "Captured");

    const [captured_style] = all_custom_styles();
    const restored_world = track(custom_style_buttons()[0].visual.create(stub_visual_context));
    restored_world.start();
    expect({
      stored_keys_match_the_world_settings:
        JSON.stringify(Object.keys(captured_style.settings).sort()) ===
        JSON.stringify(Object.keys(source_world.read_settings()).sort()),
      growth_of_the_restored_world: latest_growth(last_worker(paint)),
      phase_of_the_restored_world: restored_world.element.dataset.phase,
    }).toEqual({
      stored_keys_match_the_world_settings: true,
      growth_of_the_restored_world: { grass_scale: 0, flower_scale: 0 },
      phase_of_the_restored_world: "ramp_up",
    });
  });

  test("No custom style can change how a world breathes.", { timeout: 20_000 }, () => {
    const paint = install_paint_worker_fake();
    const hostile_settings = Object.assign({}, default_clouds_in_the_sky_settings(), {
      target_cloud_count: 20,
      speed_scale: 8,
      grass_height_scale: 2,
      ramp_up_seconds: 60,
      finish_ramp_seconds: 60,
      growth_seconds: 1,
      grass_growth_scale_per_second: 9,
    }) as Clouds_in_the_sky_settings;
    const standard_world = track(
      create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1, { origin: "custom", style_id: "standard" }),
    );
    const hostile_world = track(create_clouds_in_the_sky(hostile_settings, 1, { origin: "custom", style_id: "hostile" }));
    deliver_size_to_all_observers(800, 600);
    standard_world.start();
    hostile_world.start();

    const frames_until_running = { standard: 0, hostile: 0 };
    for (let frame_number = 1; frame_number <= 120; frame_number += 1) {
      frame_driver.advance_frames(1, 1000 / 30);
      if (frames_until_running.standard === 0 && standard_world.element.dataset.phase === "running") {
        frames_until_running.standard = frame_number;
      }
      if (frames_until_running.hostile === 0 && hostile_world.element.dataset.phase === "running") {
        frames_until_running.hostile = frame_number;
      }
    }

    const standard_growth = latest_growth(paint.workers[0]);
    expect({
      ramp_up_frames: frames_until_running.hostile,
      ramp_up_completed: frames_until_running.standard > 0,
      grass_grew: standard_growth.grass_scale > 0,
      growth_after_four_seconds: latest_growth(paint.workers[1]),
    }).toEqual({
      ramp_up_frames: frames_until_running.standard,
      ramp_up_completed: true,
      grass_grew: true,
      growth_after_four_seconds: standard_growth,
    });
  });
});

describe("The meadow", () => {
  test("The hills with growing grass and flowers are one component that grounds every cloud world.", () => {
    const world_meadow_markups = world_kinds.map(
      (kind) => query_required(shadow_root_of(create_tracked_world(kind)), ".meadow").outerHTML,
    );
    const standalone_meadow = track(create_meadow(default_meadow_settings(), 1));
    expect({
      distinct_markups: new Set([...world_meadow_markups, standalone_meadow.element.outerHTML]).size,
      hill_paths: standalone_meadow.element.querySelectorAll("path").length,
      flora_canvases: standalone_meadow.element.querySelectorAll("canvas").length,
    }).toEqual({ distinct_markups: 1, hill_paths: 2, flora_canvases: 1 });
  });

  test("The scene starts at a bare hill.", () => {
    const paint = install_paint_worker_fake();
    const meadow = track(create_meadow(default_meadow_settings(), 1));
    meadow.start();
    expect({
      growth: latest_growth(paint.workers[0]),
      complete: meadow.read_growth_complete(),
      hills: meadow.element.querySelectorAll("path").length,
    }).toEqual({ growth: { grass_scale: 0, flower_scale: 0 }, complete: false, hills: 2 });
  });

  test("Grass grows first, and flowers start later.", () => {
    const paint = install_paint_worker_fake();
    const meadow = track(create_meadow(default_meadow_settings(), 1));
    meadow.start();
    let first_grass_second = Infinity;
    let first_flower_second = Infinity;
    let flowers_when_grass_first_grew = -1;
    for (let second = 1; second <= 400; second += 1) {
      frame_driver.advance_clock(200);
      meadow.step(1);
      const growth = latest_growth(paint.workers[0]);
      if (first_grass_second === Infinity && growth.grass_scale > 0) {
        first_grass_second = second;
        flowers_when_grass_first_grew = growth.flower_scale;
      }
      if (first_flower_second === Infinity && growth.flower_scale > 0) first_flower_second = second;
    }
    expect({
      flowers_started: first_flower_second < Infinity,
      grass_started_first: first_grass_second < first_flower_second,
      flowers_when_grass_first_grew,
    }).toEqual({ flowers_started: true, grass_started_first: true, flowers_when_grass_first_grew: 0 });
  });

  test("Grass grows almost imperceptibly.", () => {
    const paint = install_paint_worker_fake();
    const settings = default_meadow_settings();
    const meadow = track(create_meadow(settings, 1));
    meadow.start();
    frame_driver.advance_clock(200);
    meadow.step(1);
    const grass_share_gained_in_one_second = latest_growth(paint.workers[0]).grass_scale / settings.grass_height_scale;
    // Imperceptible is read as under one percent of the full height per simulated second.
    expect({
      grows: grass_share_gained_in_one_second > 0,
      under_one_percent_per_second: grass_share_gained_in_one_second < 0.01,
    }).toEqual({ grows: true, under_one_percent_per_second: true });
  });

  test("Flowers grow slower than the grass.", () => {
    const paint = install_paint_worker_fake();
    const meadow = track(create_meadow(default_meadow_settings(), 1));
    meadow.start();
    const step_seconds = (seconds: number): void => {
      for (let second = 0; second < seconds; second += 1) {
        frame_driver.advance_clock(200);
        meadow.step(1);
      }
    };
    step_seconds(130);
    const before = latest_growth(paint.workers[0]);
    step_seconds(10);
    const after = latest_growth(paint.workers[0]);
    const flower_gain = after.flower_scale - before.flower_scale;
    const grass_gain = after.grass_scale - before.grass_scale;
    expect({ flowers_are_growing: flower_gain > 0, flowers_gain_less_than_grass: flower_gain < grass_gain }).toEqual({
      flowers_are_growing: true,
      flowers_gain_less_than_grass: true,
    });
  });

  test("Grass and flowers both cap into a stable completed scene.", () => {
    const paint = install_paint_worker_fake();
    const settings = default_meadow_settings();
    const meadow = track(create_meadow(settings, 1));
    meadow.start();
    for (let step_count = 0; step_count < 5000 && !meadow.read_growth_complete(); step_count += 1) {
      frame_driver.advance_clock(200);
      meadow.step(10);
    }
    const messages_at_completion = paint.workers[0].messages.length;
    for (let step_count = 0; step_count < 100; step_count += 1) {
      frame_driver.advance_clock(200);
      meadow.step(10);
    }
    expect({
      complete: meadow.read_growth_complete(),
      final_growth: latest_growth(paint.workers[0]),
      messages_after_completion: paint.workers[0].messages.length - messages_at_completion,
    }).toEqual({
      complete: true,
      final_growth: { grass_scale: settings.grass_height_scale, flower_scale: settings.flowers_size_scale },
      messages_after_completion: 0,
    });
  });

  test("The stable completed scene outlasts the clearing sky.", () => {
    const paint = install_paint_worker_fake();
    const world = create_tracked_world(world_kinds[0]);
    const settings = default_clouds_in_the_sky_settings();
    deliver_size_to_all_observers(800, 600);
    world.set_time_scale(2000);
    world.start();
    frame_driver.advance_frames(40, 1000 / 30);
    const growth_before_clearing = latest_growth(paint.workers[0]);
    world.finish();
    frame_driver.advance_frames(10, 1000 / 30);
    expect({
      grown_before_clearing: growth_before_clearing,
      sky_phase_after_clearing: world.element.dataset.phase,
      growth_after_clearing: latest_growth(paint.workers[0]),
    }).toEqual({
      grown_before_clearing: { grass_scale: settings.grass_height_scale, flower_scale: settings.flowers_size_scale },
      sky_phase_after_clearing: "stopped",
      growth_after_clearing: { grass_scale: settings.grass_height_scale, flower_scale: settings.flowers_size_scale },
    });
  });

  test("Painting runs in a Web Worker that owns the flora canvas", async () => {
    const paint = install_paint_worker_fake();
    const canvas_log = install_canvas_contexts("unavailable");
    const meadow = track(create_meadow(default_meadow_settings(), 1));
    deliver_size_to_all_observers(800, 600);
    meadow.start();
    const first_message = paint.workers[0].messages[0];
    const growth_tick = paint.workers[0].messages.filter((recorded) => recorded.message.kind === "growth").pop();

    await import("@src/thinking_visuals/visuals/meadow_paint_worker");
    const worker_context_calls: Recorded_call[] = [];
    const offscreen_canvas = { width: 0, height: 0, getContext: () => create_recording_context(worker_context_calls) };
    const deliver_to_the_worker = (data: unknown): void => {
      self.onmessage?.call(self, new MessageEvent("message", { data }));
    };
    for (const { message } of paint.workers[0].messages) {
      deliver_to_the_worker(message.kind === "canvas" ? { kind: "canvas", canvas: offscreen_canvas } : message);
    }
    const drawn_before_the_next_frame = worker_context_calls.length;
    frame_driver.advance_frames(1, 1000 / 30);
    const repaints_for_all_messages = worker_context_calls.filter((call) => call.name === "clearRect").length;
    const sprites_drawn = worker_context_calls.some((call) => call.name === "fill");
    deliver_to_the_worker({ kind: "growth", grass_scale: 0.5, flower_scale: 0.5 });
    frame_driver.advance_frames(1, 1000 / 30);

    expect({
      workers_created: paint.workers.length,
      first_message_kind: first_message.message.kind,
      flora_canvas_handed_over_by_transfer:
        first_message.message.kind === "canvas" &&
        first_message.message.canvas === paint.offscreen_token &&
        Array.isArray(first_message.transfer) &&
        first_message.transfer[0] === paint.offscreen_token,
      growth_tick_fields: Object.keys(growth_tick?.message ?? {}).sort(),
      main_thread_context_requests: canvas_log.requests.length,
      worker_draws_before_the_next_frame: drawn_before_the_next_frame,
      worker_repaints_for_all_messages_of_one_frame: repaints_for_all_messages,
      worker_draws_the_sprites: sprites_drawn,
      worker_repaints_after_a_growth_tick: worker_context_calls.filter((call) => call.name === "clearRect").length,
    }).toEqual({
      workers_created: 1,
      first_message_kind: "canvas",
      flora_canvas_handed_over_by_transfer: true,
      growth_tick_fields: ["flower_scale", "grass_scale", "kind"],
      main_thread_context_requests: 0,
      worker_draws_before_the_next_frame: 0,
      worker_repaints_for_all_messages_of_one_frame: 1,
      worker_draws_the_sprites: true,
      worker_repaints_after_a_growth_tick: 2,
    });
  });

  test("Without worker or offscreen-canvas support, the hills render and no flora is painted.", () => {
    const canvas_log = install_canvas_contexts("unavailable");
    const without_worker = track(create_meadow(default_meadow_settings(), 1));
    without_worker.start();
    frame_driver.advance_clock(200);
    without_worker.step(1);

    const paint = install_paint_worker_fake();
    delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).transferControlToOffscreen;
    const without_offscreen_canvas = track(create_meadow(default_meadow_settings(), 1));
    without_offscreen_canvas.start();
    frame_driver.advance_clock(200);
    without_offscreen_canvas.step(1);

    expect({
      hills: [
        without_worker.element.querySelectorAll("path").length,
        without_offscreen_canvas.element.querySelectorAll("path").length,
      ],
      workers_created: paint.workers.length,
      flora_context_requests: canvas_log.requests.length,
    }).toEqual({ hills: [2, 2], workers_created: 0, flora_context_requests: 0 });
  });
});

describe("The frame loop", () => {
  test("One loop steps every world", () => {
    const loop_creations_before = vi.mocked(create_capped_frame_loop).mock.calls.length;
    for (const kind of world_kinds) create_tracked_world(kind);
    const loops_created_by_three_worlds = vi.mocked(create_capped_frame_loop).mock.calls.length - loop_creations_before;

    const rendered_frames: number[] = [];
    const loop = create_capped_frame_loop(() => rendered_frames.push(frame_driver.now_milliseconds()));
    frame_driver.advance_frames(240, 1000 / 240);
    loop.dispose();

    expect({ loops_created_by_three_worlds, rendered_frames_in_one_second: rendered_frames.length }).toEqual({
      loops_created_by_three_worlds: 3,
      rendered_frames_in_one_second: capped_frames_per_second,
    });
  });

  test("The loop calls the world's step once per rendered frame with the step in seconds.", () => {
    const steps: number[] = [];
    const loop = create_capped_frame_loop((step_seconds) => steps.push(step_seconds), "time_based");
    frame_driver.advance_frames(10, 40);
    loop.dispose();
    expect({ calls: steps.length, steps_after_first: steps.slice(1) }).toEqual({
      calls: 10,
      steps_after_first: new Array<number>(9).fill(0.04),
    });
  });

  test("The loop exposes the frame's script time for the performance hint.", () => {
    const loop = create_capped_frame_loop(() => frame_driver.advance_clock(7));
    const before_the_first_frame = loop.last_step_milliseconds();
    frame_driver.advance_frames(1, 40);
    const after_the_first_frame = loop.last_step_milliseconds();
    loop.dispose();

    const world = create_tracked_world(world_kinds[0]);
    world.start();
    const hint = query_required<HTMLElement>(shadow_root_of(world), ".performance-hint");
    frame_driver.advance_frames(210, 1000 / 30);
    const hint_with_quick_steps = hint.dataset.active;
    let slow_clock_milliseconds = 0;
    vi.spyOn(performance, "now").mockImplementation(() => {
      slow_clock_milliseconds += 30;
      return frame_driver.now_milliseconds() + slow_clock_milliseconds;
    });
    frame_driver.advance_frames(210, 1000 / 30);

    expect({
      before_the_first_frame,
      after_the_first_frame,
      hint_with_quick_steps,
      hint_with_slow_steps_at_a_healthy_frame_rate: hint.dataset.active,
    }).toEqual({
      before_the_first_frame: 0,
      after_the_first_frame: 7,
      hint_with_quick_steps: "false",
      hint_with_slow_steps_at_a_healthy_frame_rate: "true",
    });
  });

  test("The first rendered frame is a zero step", () => {
    const time_based_steps: number[] = [];
    const frame_based_steps: number[] = [];
    const time_based_loop = create_capped_frame_loop((step_seconds) => time_based_steps.push(step_seconds), "time_based");
    const frame_based_loop = create_capped_frame_loop((step_seconds) => frame_based_steps.push(step_seconds), "frame_based");
    frame_driver.advance_frames(1, 5000);
    frame_driver.advance_frames(1, 40);
    time_based_loop.dispose();
    frame_based_loop.dispose();
    expect({ time_based: time_based_steps, frame_based: frame_based_steps }).toEqual({
      time_based: [0, 0.04],
      frame_based: [0, 1 / capped_frames_per_second],
    });
  });

  test("With time-based motion timing, the screen speed is independent of frame rate.", () => {
    const drift_pixels_per_second = 25;
    const screen_speed_by_refresh_rate: Record<string, number> = {};
    for (const refresh_rate of [30, 60, 120]) {
      const render_times: number[] = [];
      let position_pixels = 0;
      const loop = create_capped_frame_loop((step_seconds) => {
        position_pixels += drift_pixels_per_second * step_seconds;
        render_times.push(frame_driver.now_milliseconds());
      }, "time_based");
      frame_driver.advance_frames(refresh_rate * 3, 1000 / refresh_rate);
      loop.dispose();
      const elapsed_seconds = (render_times[render_times.length - 1] - render_times[0]) / 1000;
      screen_speed_by_refresh_rate[String(refresh_rate)] = Number((position_pixels / elapsed_seconds).toFixed(6));
    }
    expect(screen_speed_by_refresh_rate).toEqual({ "30": 25, "60": 25, "120": 25 });
  });

  test("With frame-based motion timing, a slow machine runs the world slower rather than stuttering.", () => {
    const world_seconds_per_real_second: Record<string, number> = {};
    const distinct_steps = new Set<number>();
    for (const refresh_rate of [30, 15, 10]) {
      const render_times: number[] = [];
      let world_seconds = 0;
      const loop = create_capped_frame_loop((step_seconds) => {
        world_seconds += step_seconds;
        render_times.push(frame_driver.now_milliseconds());
        if (step_seconds > 0) distinct_steps.add(step_seconds);
      }, "frame_based");
      frame_driver.advance_frames(refresh_rate * 4, 1000 / refresh_rate);
      loop.dispose();
      const elapsed_seconds = (render_times[render_times.length - 1] - render_times[0]) / 1000;
      world_seconds_per_real_second[String(refresh_rate)] = Number((world_seconds / elapsed_seconds).toFixed(6));
    }
    expect({ world_seconds_per_real_second, distinct_step_sizes: distinct_steps.size }).toEqual({
      world_seconds_per_real_second: { "30": 1, "15": 0.5, "10": 0.333333 },
      distinct_step_sizes: 1,
    });
  });
});

describe("The panels", () => {
  test("In each world, `M` toggles the Meadow panel.", () => {
    const worlds = world_kinds.map((kind) => create_tracked_world(kind));
    press_key("m");
    const after_first_press = worlds.map((world) => world.read_open_panels());
    press_key("m");
    const after_second_press = worlds.map((world) => world.read_open_panels());
    expect({ after_first_press, after_second_press }).toEqual({
      after_first_press: [["meadow"], ["meadow"], ["meadow"]],
      after_second_press: [[], [], []],
    });
  });

  test("In each world, `C` toggles the Clouds panel.", () => {
    const worlds = world_kinds.map((kind) => create_tracked_world(kind));
    press_key("c");
    const after_first_press = worlds.map((world) => world.read_open_panels());
    press_key("c");
    const after_second_press = worlds.map((world) => world.read_open_panels());
    expect({ after_first_press, after_second_press }).toEqual({
      after_first_press: [["clouds"], ["clouds"], ["clouds"]],
      after_second_press: [[], [], []],
    });
  });

  test("The actions panel shows while a settings panel is open.", () => {
    const worlds = world_kinds.map((kind) => create_tracked_world(kind));
    const actions_panels = worlds.map((world) => query_required<HTMLElement>(shadow_root_of(world), ".world-panel--actions"));
    const hidden_states = (): boolean[] => actions_panels.map((panel) => panel.hidden === true);
    const timeline: boolean[][] = [hidden_states()];
    press_key("m");
    timeline.push(hidden_states());
    press_key("c");
    timeline.push(hidden_states());
    press_key("m");
    timeline.push(hidden_states());
    press_key("c");
    timeline.push(hidden_states());
    expect(timeline).toEqual([
      [true, true, true],
      [false, false, false],
      [false, false, false],
      [false, false, false],
      [true, true, true],
    ]);
  });

  test("While a panel is open, the scene completes and freezes.", () => {
    const paint = install_paint_worker_fake();
    const world = create_tracked_world(world_kinds[0]);
    const settings = default_clouds_in_the_sky_settings();
    deliver_size_to_all_observers(800, 600);
    world.start();
    frame_driver.advance_frames(15, 1000 / 30);
    press_key("m");
    const sky = query_required(shadow_root_of(world), ".clouds-scene__sky-clouds");
    const cloud_positions = (): string[] =>
      Array.from(sky.querySelectorAll<HTMLElement>(".clouds-scene__cloud"), (cloud) => cloud.style.transform);
    const completed_positions = cloud_positions();
    const messages_when_opened = paint.workers[0].messages.length;
    frame_driver.advance_frames(30, 1000 / 30);
    expect({
      sky_phase: world.element.dataset.phase,
      clouds: completed_positions.length,
      meadow: latest_growth(paint.workers[0]),
      positions_unchanged_while_open: JSON.stringify(cloud_positions()) === JSON.stringify(completed_positions),
      meadow_messages_while_open: paint.workers[0].messages.length - messages_when_opened,
    }).toEqual({
      sky_phase: "running",
      clouds: settings.target_cloud_count,
      meadow: { grass_scale: settings.grass_height_scale, flower_scale: settings.flowers_size_scale },
      positions_unchanged_while_open: true,
      meadow_messages_while_open: 0,
    });
  });

  test("While a panel is open, every control applies live to the frozen scene.", () => {
    const paint = install_paint_worker_fake();
    const world = create_tracked_world(world_kinds[0]);
    deliver_size_to_all_observers(800, 600);
    world.start();
    press_key("m");
    press_key("c");
    const shadow_root = shadow_root_of(world);
    const roster = roster_of("clouds_in_the_sky");
    const sky = query_required<HTMLElement>(shadow_root, ".clouds-scene__sky-clouds");
    const cloud_positions = (): string =>
      JSON.stringify(Array.from(sky.querySelectorAll<HTMLElement>(".clouds-scene__cloud"), (cloud) => cloud.style.transform));
    const positions_before_the_changes = cloud_positions();
    set_range_value(find_control_row(shadow_root, label_of(roster, "layer_opacity")), 0.5);
    set_range_value(find_control_row(shadow_root, label_of(roster, "grass_height_scale")), 1.5);
    const messages_after_the_changes = paint.workers[0].messages.length;
    frame_driver.advance_frames(30, 1000 / 30);
    expect({
      cloud_layer_opacity: sky.style.opacity,
      grass_scale: latest_growth(paint.workers[0]).grass_scale,
      clouds_stay_frozen: cloud_positions() === positions_before_the_changes,
      meadow_messages_after_the_changes: paint.workers[0].messages.length - messages_after_the_changes,
    }).toEqual({ cloud_layer_opacity: "0.5", grass_scale: 1.5, clouds_stay_frozen: true, meadow_messages_after_the_changes: 0 });
  });

  test("While a panel is open, the meadow stands full-grown.", () => {
    const paint = install_paint_worker_fake();
    const world = create_tracked_world(world_kinds[0]);
    const settings = default_clouds_in_the_sky_settings();
    world.start();
    frame_driver.advance_frames(15, 1000 / 30);
    const growth_before_opening = latest_growth(paint.workers[0]);
    press_key("c");
    expect({
      grass_before_opening_below_full: growth_before_opening.grass_scale < settings.grass_height_scale,
      growth_while_open: latest_growth(paint.workers[0]),
    }).toEqual({
      grass_before_opening_below_full: true,
      growth_while_open: { grass_scale: settings.grass_height_scale, flower_scale: settings.flowers_size_scale },
    });
  });

  test("When the last panel closes, the meadow returns to its growth.", () => {
    const paint = install_paint_worker_fake();
    const world = create_tracked_world(world_kinds[0]);
    world.set_time_scale(10);
    world.start();
    frame_driver.advance_frames(90, 1000 / 30);
    press_key("m");
    press_key("c");
    const growth_while_open = latest_growth(paint.workers[0]);
    press_key("m");
    const growth_with_one_panel_left = latest_growth(paint.workers[0]);
    press_key("c");
    const growth_after_closing = latest_growth(paint.workers[0]);
    frame_driver.advance_frames(30, 1000 / 30);
    const growth_later = latest_growth(paint.workers[0]);
    expect({
      stays_full_while_a_panel_remains: growth_with_one_panel_left,
      resumes_below_full: growth_after_closing.grass_scale < growth_while_open.grass_scale,
      resumes_above_bare: growth_after_closing.grass_scale > 0,
      keeps_growing: growth_later.grass_scale > growth_after_closing.grass_scale,
    }).toEqual({
      stays_full_while_a_panel_remains: growth_while_open,
      resumes_below_full: true,
      resumes_above_bare: true,
      keeps_growing: true,
    });
  });

  test("A control is a number, a checkbox, a select or a dual-range.", () => {
    const panels = track(create_world_panels(document.body, synthetic_panels_config()));
    panels.open_panels(["meadow", "clouds"]);
    const kinds_by_label = Object.fromEntries(
      control_rows_of(document.body).map((row) => [row.querySelector(".world-panel__label")?.textContent, classify_control_row(row)]),
    );
    expect({
      kinds_by_label,
      kinds_used_by_the_worlds: [...new Set(world_kinds.flatMap((kind) => roster_of(kind.world_id).map((control) => control.kind)))].sort(),
    }).toEqual({
      kinds_by_label: { Count: "number", Enabled: "checkbox", Mode: "select", Range: "dual_range" },
      kinds_used_by_the_worlds: ["checkbox", "dual_range", "number", "select"],
    });
  });

  test("Each control is tagged with its panel and whether it is friendly.", () => {
    const panels = track(create_world_panels(document.body, synthetic_panels_config()));
    panels.open_panels(["meadow", "clouds"]);
    const labels_in = (panel_class: string): (string | null | undefined)[] =>
      control_rows_of(query_required(document.body, panel_class)).map((row) => row.querySelector(".world-panel__label")?.textContent);
    expect({
      meadow_panel: labels_in(".world-panel--meadow"),
      clouds_panel: labels_in(".world-panel--clouds"),
      hidden_in_friendly_mode: Object.fromEntries(
        control_rows_of(document.body).map((row) => [row.querySelector(".world-panel__label")?.textContent, row.hidden]),
      ),
      every_control_of_the_worlds_is_tagged: world_kinds.every((kind) =>
        roster_of(kind.world_id).every(
          (control) => (control.panel === "meadow" || control.panel === "clouds") && typeof control.friendly === "boolean",
        ),
      ),
    }).toEqual({
      meadow_panel: ["Count", "Enabled"],
      clouds_panel: ["Mode", "Range"],
      hidden_in_friendly_mode: { Count: false, Enabled: true, Mode: false, Range: true },
      every_control_of_the_worlds_is_tagged: true,
    });
  });

  test("`E` toggles the world's expert flag.", () => {
    const worlds = world_kinds.map((kind) => create_tracked_world(kind));
    for (const world of worlds) world.open_panels(["meadow", "clouds"]);
    const hidden_row_counts = (): number[] =>
      worlds.map((world) => control_rows_of(shadow_root_of(world)).filter((row) => row.hidden).length);
    const friendly = hidden_row_counts();
    press_key("e");
    const expert = hidden_row_counts();
    const flagged_while_expert = read_expert_world_ids();
    press_key("e");
    const friendly_again = hidden_row_counts();
    expect({
      friendly_hides_expert_controls: friendly.every((count) => count > 0),
      expert_hides_nothing: expert,
      flagged_while_expert,
      friendly_again_matches_friendly: friendly_again,
      flagged_after_toggling_back: read_expert_world_ids(),
    }).toEqual({
      friendly_hides_expert_controls: true,
      expert_hides_nothing: [0, 0, 0],
      flagged_while_expert: world_kinds.map((kind) => kind.world_id),
      friendly_again_matches_friendly: friendly,
      flagged_after_toggling_back: [],
    });
  });

  test("Friendly shows a hand-picked subset of the controls.", () => {
    const summary: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const world = create_tracked_world(kind);
      world.open_panels(["meadow", "clouds"]);
      const roster = roster_of(kind.world_id);
      const shown_labels = control_rows_of(shadow_root_of(world))
        .filter((row) => !row.hidden)
        .map((row) => row.querySelector(".world-panel__label")?.textContent);
      const friendly_labels = roster.filter((control) => control.friendly).map((control) => control.label);
      summary[kind.world_id] = {
        shows_exactly_the_friendly_controls: JSON.stringify([...shown_labels].sort()) === JSON.stringify([...friendly_labels].sort()),
        shows_some_but_not_all: friendly_labels.length > 0 && friendly_labels.length < roster.length,
      };
    }
    const subset_only = { shows_exactly_the_friendly_controls: true, shows_some_but_not_all: true };
    expect(summary).toEqual({
      clouds_in_the_sky: subset_only,
      fractal_clouds: subset_only,
      fractal_clouds_WebGL: subset_only,
    });
  });

  test("Expert shows the full set.", () => {
    const worlds = world_kinds.map((kind) => create_tracked_world(kind));
    for (const world of worlds) world.open_panels(["meadow", "clouds"]);
    press_key("e");
    expect(worlds.map((world) => control_rows_of(shadow_root_of(world)).filter((row) => !row.hidden).length)).toEqual(
      world_kinds.map((kind) => roster_of(kind.world_id).length),
    );
  });

  test("The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.", () => {
    const clouds_world = create_tracked_world(world_kinds[0]);
    press_key("e");
    const stored_entry = localStorage.getItem(expert_world_ids_storage_key);
    const other_world = create_tracked_world(world_kinds[1]);
    other_world.open_panels(["meadow", "clouds"]);
    const restarted_world = create_tracked_world(world_kinds[0]);
    restarted_world.open_panels(["meadow", "clouds"]);
    expect({
      stored_entry,
      key: expert_world_ids_storage_key,
      other_world_hides_expert_controls: control_rows_of(shadow_root_of(other_world)).some((row) => row.hidden),
      same_world_starts_in_expert: control_rows_of(shadow_root_of(restarted_world)).every((row) => !row.hidden),
      first_world_unchanged: clouds_world.read_open_panels(),
    }).toEqual({
      stored_entry: JSON.stringify(["clouds_in_the_sky"]),
      key: "otis_dio_expert_world_ids",
      other_world_hides_expert_controls: true,
      same_world_starts_in_expert: true,
      first_world_unchanged: [],
    });
  });

  test("The Clouds panel carries Animate, which lets the clouds move.", () => {
    const paint = install_paint_worker_fake();
    const world = create_tracked_world(world_kinds[0]);
    deliver_size_to_all_observers(800, 600);
    world.start();
    press_key("c");
    const shadow_root = shadow_root_of(world);
    const animate_button = find_button(query_required(shadow_root, ".world-panel--clouds"), "Animate");
    const sky = query_required(shadow_root, ".clouds-scene__sky-clouds");
    const cloud_positions = (): string => JSON.stringify(Array.from(sky.querySelectorAll<HTMLElement>(".clouds-scene__cloud"), (cloud) => cloud.style.transform));
    const frozen_positions = cloud_positions();
    const messages_when_opened = paint.workers[0].messages.length;
    frame_driver.advance_frames(30, 1000 / 30);
    const positions_without_animate = cloud_positions();
    animate_button.click();
    frame_driver.advance_frames(30, 1000 / 30);
    expect({
      frozen_without_animate: positions_without_animate === frozen_positions,
      moving_with_animate: cloud_positions() !== frozen_positions,
      meadow_stays_held: paint.workers[0].messages.length === messages_when_opened,
    }).toEqual({ frozen_without_animate: true, moving_with_animate: true, meadow_stays_held: true });
  });

  test("The Clouds panel carries Respawn, which replaces the sky's clouds from the current settings.", () => {
    const world = track(create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1));
    deliver_size_to_all_observers(800, 600);
    press_key("c");
    const shadow_root = shadow_root_of(world);
    const sky = query_required(shadow_root, ".clouds-scene__sky-clouds");
    const clouds_before = Array.from(sky.querySelectorAll<HTMLElement>(".clouds-scene__cloud"));
    world.set_settings({ ...world.read_settings(), scale_min: 2.5, scale_max: 3 });
    find_button(query_required(shadow_root, ".world-panel--clouds"), "Respawn").click();
    const clouds_after = Array.from(sky.querySelectorAll<HTMLElement>(".clouds-scene__cloud"));
    expect({
      old_clouds_removed: clouds_before.every((cloud) => !cloud.isConnected),
      replacement_count: clouds_after.length,
      replacements_follow_the_current_settings: clouds_after.every(
        (cloud) => Number(cloud.style.getPropertyValue("--cloud-scale")) >= 2.5 * 0.9,
      ),
    }).toEqual({
      old_clouds_removed: true,
      replacement_count: default_clouds_in_the_sky_settings().target_cloud_count,
      replacements_follow_the_current_settings: true,
    });
  });

  test("A change of the cloud count reconciles the population at once.", () => {
    const clouds_world = track(create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1));
    const fractal_world = track(create_fractal_clouds(default_fractal_clouds_settings(), 1));
    const webgl_world = track(create_fractal_clouds_WebGL(default_fractal_clouds_WebGL_settings(), 1));
    const engines = vi.mocked(create_fractal_cloud_population_engine).mock.results.map((result) => result.value);
    deliver_size_to_all_observers(800, 600);
    press_key("c");
    const populations = (): Record<string, number> => ({
      clouds_in_the_sky: shadow_root_of(clouds_world).querySelectorAll(".clouds-scene__cloud").length,
      fractal_clouds: query_required(shadow_root_of(fractal_world), ".fractal-clouds__noise-frame").children.length,
      fractal_clouds_WebGL: engines[1].read_clouds().length,
    });
    const set_cloud_count = (count: number): void => {
      for (const [world_id, world] of [
        ["clouds_in_the_sky", clouds_world],
        ["fractal_clouds", fractal_world],
        ["fractal_clouds_WebGL", webgl_world],
      ] as const) {
        set_range_value(find_control_row(shadow_root_of(world), label_of(roster_of(world_id), "target_cloud_count")), count);
      }
    };
    const initial = populations();
    set_cloud_count(5);
    const raised = populations();
    set_cloud_count(1);
    const lowered = populations();
    expect({ initial, raised, lowered }).toEqual({
      initial: {
        clouds_in_the_sky: default_clouds_in_the_sky_settings().target_cloud_count,
        fractal_clouds: default_fractal_clouds_settings().target_cloud_count,
        fractal_clouds_WebGL: default_fractal_clouds_WebGL_settings().target_cloud_count,
      },
      raised: { clouds_in_the_sky: 5, fractal_clouds: 5, fractal_clouds_WebGL: 5 },
      lowered: { clouds_in_the_sky: 1, fractal_clouds: 1, fractal_clouds_WebGL: 1 },
    });
  });

  test("The actions panel carries New and Update.", () => {
    const summary: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const actions_panel = query_required(shadow_root_of(create_tracked_world(kind)), ".world-panel--actions");
      const buttons = Array.from(actions_panel.querySelectorAll("button"));
      summary[kind.world_id] = {
        labels: buttons.map((button) => (button.textContent ?? "").split(" ")[0]),
        update_hidden_for_a_shipped_style: buttons[1].hidden,
      };
    }
    const new_and_update = { labels: ["New", "Update"], update_hidden_for_a_shipped_style: true };
    expect(summary).toEqual({
      clouds_in_the_sky: new_and_update,
      fractal_clouds: new_and_update,
      fractal_clouds_WebGL: new_and_update,
    });
  });
});

describe("Custom styles", () => {
  test("A custom style is one record in the IndexedDB store `custom_styles`.", async () => {
    const first = await save_plain_style("Dawn");
    const count_after_first = await count_records({ store_name: custom_styles_store_name });
    await save_plain_style("Dusk");
    const count_after_second = await count_records({ store_name: custom_styles_store_name });
    const database = await open_personal_data_database();
    const store = database.transaction(custom_styles_store_name, "readonly").objectStore(custom_styles_store_name);
    const key_path = store.keyPath;
    const stored_by_style_id = (await await_request(store.get(first.style_id))) as { style_id: string };
    database.close();
    expect({
      store_name: custom_styles_store_name,
      key_path,
      count_after_first,
      count_after_second,
      found_by_style_id: stored_by_style_id.style_id,
    }).toEqual({
      store_name: "custom_styles",
      key_path: "style_id",
      count_after_first: 1,
      count_after_second: 2,
      found_by_style_id: first.style_id,
    });
  });

  test("The record holds `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`.", async () => {
    const emblem = make_emblem_blob();
    const parts = {
      style_id: "style-1",
      world_id: "clouds_in_the_sky",
      display_name: "Dawn",
      created_at: "2026-01-01T00:00:00.000Z",
      image_blob: emblem,
      settings: default_clouds_in_the_sky_settings(),
    };
    const with_hotkey = build_custom_style_record({ ...parts, hotkey: "q" });
    const without_hotkey = build_custom_style_record({ ...parts, hotkey: undefined });
    await save_plain_style("Stored", "q");
    const [stored_record] = await read_raw_custom_style_records();
    const all_fields = ["created_at", "display_name", "hotkey", "image_blob", "settings", "style_id", "world_id"];
    expect({
      fields_with_hotkey: Object.keys(with_hotkey).sort(),
      fields_without_hotkey: Object.keys(without_hotkey).sort(),
      emblem_is_embedded: with_hotkey.image_blob === emblem,
      validator_refuses_the_record: throws(() => validate_stored_custom_style(with_hotkey)),
      validator_refuses_a_record_without_an_emblem: throws(() => validate_stored_custom_style({ ...with_hotkey, image_blob: undefined })),
      fields_in_the_store: Object.keys(stored_record).sort(),
    }).toEqual({
      fields_with_hotkey: all_fields,
      fields_without_hotkey: all_fields.filter((field) => field !== "hotkey"),
      emblem_is_embedded: true,
      validator_refuses_the_record: false,
      validator_refuses_a_record_without_an_emblem: true,
      fields_in_the_store: all_fields,
    });
  });

  test("`settings` is the world's flat settings object, stored opaque.", async () => {
    const settings = { ...default_clouds_in_the_sky_settings(), unknown_future_field: 42 };
    const entry = await save_new_custom_style({
      world_id: "clouds_in_the_sky",
      display_name: "Opaque",
      hotkey: undefined,
      settings,
      image_blob: make_emblem_blob(),
    });
    const [stored_record] = await read_raw_custom_style_records();
    expect({ stored_settings: stored_record.settings, cache_holds_the_same_object: entry.settings === settings }).toEqual({
      stored_settings: settings,
      cache_holds_the_same_object: true,
    });
  });

  test("Shipped styles are not stored.", async () => {
    for (const world of thinking_visuals) {
      for (const button of shipped_buttons_for_world(world)) {
        const active_visual = track(button.visual.create(stub_visual_context));
        active_visual.start();
      }
    }
    expect({
      stored_records: await count_records({ store_name: custom_styles_store_name }),
      cached_styles: all_custom_styles().length,
    }).toEqual({ stored_records: 0, cached_styles: 0 });
  });

  test("The cache marks every saved style as custom.", async () => {
    const first = await save_plain_style("Dawn", undefined, "clouds_in_the_sky");
    const second = await save_plain_style("Dusk", undefined, "fractal_clouds");
    const origins = [
      first.origin,
      second.origin,
      ...custom_styles_for_world("clouds_in_the_sky").map((entry) => entry.origin),
      ...all_custom_styles().map((entry) => entry.origin),
    ];
    expect({ entries_checked: origins.length, distinct_origins: [...new Set(origins)] }).toEqual({
      entries_checked: 5,
      distinct_origins: ["custom"],
    });
  });

  test("`load_custom_styles` reads every record at boot and replaces the held set.", async () => {
    const held = await save_plain_style("Held");
    const held_before_loading = all_custom_styles().length;
    await delete_custom_style_record(held.style_id);
    const revoke_object_url = vi.spyOn(URL, "revokeObjectURL");
    await load_custom_styles();
    expect({
      held_before_loading,
      held_after_loading: all_custom_styles().length,
      released_image_urls: revoke_object_url.mock.calls.map((call) => call[0]),
    }).toEqual({ held_before_loading: 1, held_after_loading: 0, released_image_urls: [held.image_url] });
  });

  test("After `load_custom_styles`, every reader is synchronous.", async () => {
    await load_custom_styles();
    const readers = [all_custom_styles(), custom_styles_for_world("clouds_in_the_sky"), custom_style_buttons()];
    const saved = await save_plain_style("Immediate");
    expect({
      readers_return_values_not_promises: readers.every((result) => Array.isArray(result)),
      reader_sees_the_save_at_once: custom_styles_for_world("clouds_in_the_sky").map((entry) => entry.style_id),
    }).toEqual({ readers_return_values_not_promises: true, reader_sees_the_save_at_once: [saved.style_id] });
  });

  test("The shelf re-renders when the set changes.", async () => {
    const shelf = build_thinking_visual_shelf(() => {});
    document.body.append(shelf);
    const custom_captions = (): string[] =>
      Array.from(shelf.querySelectorAll(".thinking-visual-shelf__band--custom .thinking-visual-shelf__caption"), (caption) => caption.textContent ?? "");
    const initial = custom_captions();
    const saved = await save_plain_style("Mine");
    const after_save = custom_captions();
    await update_custom_style(saved.style_id, { display_name: "Renamed", hotkey: undefined, image_blob: make_emblem_blob("second") });
    const after_update = custom_captions();
    await delete_custom_style(saved.style_id);
    expect({ initial, after_save, after_update, after_delete: custom_captions() }).toEqual({
      initial: [],
      after_save: ["Mine"],
      after_update: ["Renamed"],
      after_delete: [],
    });
  });

  test("A style saved in the dev gallery goes to the same store.", { timeout: 20_000 }, async () => {
    install_to_blob_stub();
    await open_gallery_page();
    const shadow_root = shadow_root_of({ element: gallery_scene_element() });
    find_button(shadow_root, "New").click();
    const parts = dialog_parts_in(shadow_root);
    type_name(parts, "From the gallery");
    parts.save_button.click();
    await vi.waitFor(async () => expect(await count_records({ store_name: custom_styles_store_name })).toBe(1), { timeout: 3000 });
    const [stored_record] = await read_raw_custom_style_records();
    expect({ world_id: stored_record.world_id, display_name: stored_record.display_name }).toEqual({
      world_id: "clouds_in_the_sky",
      display_name: "From the gallery",
    });
  });

  test("The emblem is painted offline from the settings and a seed", () => {
    const settings = default_clouds_in_the_sky_settings();
    const emblem_drawing = (emblem_settings: object, seed: number): string => {
      const calls: Recorded_call[] = [];
      paint_thumbnail(create_recording_context(calls) as CanvasRenderingContext2D, "clouds_in_the_sky", emblem_settings, seed);
      return JSON.stringify(calls);
    };
    const before_any_scene = emblem_drawing(settings, 42);
    const live_world = create_tracked_world(world_kinds[0]);
    deliver_size_to_all_observers(800, 600);
    live_world.start();
    frame_driver.advance_frames(30, 1000 / 30);
    expect({
      drawn_something: before_any_scene.length > 2,
      unchanged_by_a_live_scene: emblem_drawing(settings, 42) === before_any_scene,
      another_seed_draws_another_emblem: emblem_drawing(settings, 43) !== before_any_scene,
      other_settings_draw_another_emblem:
        emblem_drawing({ ...settings, flowers_count: 300, target_cloud_count: 20 }, 42) !== before_any_scene,
    }).toEqual({
      drawn_something: true,
      unchanged_by_a_live_scene: true,
      another_seed_draws_another_emblem: true,
      other_settings_draw_another_emblem: true,
    });
  });

  test("The emblem is 128 pixels square.", async () => {
    const to_blob = install_to_blob_stub();
    const dialog_flow = open_custom_style_dialog(dialog_options());
    const parts = dialog_parts_in(document.body);
    type_name(parts, "Square");
    parts.save_button.click();
    await dialog_flow;
    const captured_canvas = to_blob.requests[0].canvas;
    expect({
      emblem_size: thumbnail_size,
      captured: [captured_canvas.width, captured_canvas.height],
      preview: [parts.preview.width, parts.preview.height],
    }).toEqual({ emblem_size: 128, captured: [128, 128], preview: [128, 128] });
  });

  test("The emblem is stored as a WebP Blob.", async () => {
    const to_blob = install_to_blob_stub();
    const create_object_url = vi.spyOn(URL, "createObjectURL");
    const converted = await canvas_to_blob(document.createElement("canvas"));
    const outcome_flow = begin_save_new(document.body, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const parts = dialog_parts_in(document.body);
    type_name(parts, "WebP");
    parts.save_button.click();
    const outcome = await outcome_flow;
    expect({
      outcome: outcome.kind,
      requested_types: to_blob.requests.map((request) => request.type),
      converter_returns_the_captured_blob: converted === to_blob.blobs[0],
      cache_holds_the_captured_blob: create_object_url.mock.calls[0][0] === to_blob.blobs[1],
    }).toEqual({
      outcome: "saved",
      requested_types: ["image/webp", "image/webp"],
      converter_returns_the_captured_blob: true,
      cache_holds_the_captured_blob: true,
    });
  });

  test("Save and edit run through one modal dialog.", async () => {
    const settings = default_clouds_in_the_sky_settings();
    const show_modal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const existing = await save_plain_style("Existing");
    const class_names_of = (dialog: HTMLElement): string[] =>
      [...new Set([dialog, ...Array.from(dialog.querySelectorAll("*"))].flatMap((element) => Array.from(element.classList)))].sort();

    const save_flow = begin_save_new(document.body, "clouds_in_the_sky", settings);
    const save_dialog = dialog_parts_in(document.body);
    const save_classes = class_names_of(save_dialog.dialog);
    save_dialog.cancel_button.click();
    await save_flow;

    const edit_flow = begin_edit(document.body, existing.style_id, "clouds_in_the_sky", settings);
    const edit_dialog = dialog_parts_in(document.body);
    const edit_classes = class_names_of(edit_dialog.dialog);
    edit_dialog.cancel_button.click();
    await edit_flow;

    expect({
      modal_openings: show_modal.mock.calls.length,
      only_in_edit: edit_classes.filter((name) => !save_classes.includes(name)),
      only_in_save: save_classes.filter((name) => !edit_classes.includes(name)),
    }).toEqual({ modal_openings: 2, only_in_edit: ["custom-style-dialog__delete"], only_in_save: [] });
  });

  test("The dialog is mounted in the world's shadow root", () => {
    const world = create_tracked_world(world_kinds[0]);
    world.open_panels(["meadow"]);
    const shadow_root = shadow_root_of(world);
    find_button(shadow_root, "New").click();
    const parts = dialog_parts_in(shadow_root);
    expect({
      parent_is_the_shadow_root: parts.dialog.parentNode === shadow_root,
      reachable_from_the_document: document.querySelector("dialog.custom-style-dialog") !== null,
      world_carries_the_dialog_stylesheet: style_sheet_names_of(shadow_root).includes("custom_style_dialog.css"),
    }).toEqual({ parent_is_the_shadow_root: true, reachable_from_the_document: false, world_carries_the_dialog_stylesheet: true });
    parts.cancel_button.click();
  });

  test("The dialog previews the emblem.", async () => {
    const canvas_log = install_canvas_contexts("unavailable");
    const dialog_flow = open_custom_style_dialog(dialog_options());
    const parts = dialog_parts_in(document.body);
    const scratch_canvas = Array.from(document.body.children).find((child) => child instanceof HTMLCanvasElement);
    const scratch_calls = canvas_log.calls_by_canvas.get(scratch_canvas as HTMLCanvasElement) ?? [];
    const preview_calls = canvas_log.calls_by_canvas.get(parts.preview) ?? [];
    parts.cancel_button.click();
    await dialog_flow;
    expect({
      emblem_painted_on_the_scratch_canvas: scratch_calls.length > 0,
      preview_shows_the_scratch_canvas: preview_calls.some(
        (call) => call.name === "drawImage" && call.call_arguments[0] === scratch_canvas,
      ),
    }).toEqual({ emblem_painted_on_the_scratch_canvas: true, preview_shows_the_scratch_canvas: true });
  });

  test("The dialog offers Reroll with a new seed.", async () => {
    const canvas_log = install_canvas_contexts("unavailable");
    const random = vi.spyOn(Math, "random");
    const open_dialog_with_seed = (random_value: number): { parts: Dialog_parts; flow: Promise<unknown>; calls: Recorded_call[] } => {
      random.mockReturnValueOnce(random_value);
      const flow = open_custom_style_dialog(dialog_options());
      const scratch_canvas = Array.from(document.body.children).find((child) => child instanceof HTMLCanvasElement);
      return {
        parts: dialog_parts_in(document.body),
        flow,
        calls: canvas_log.calls_by_canvas.get(scratch_canvas as HTMLCanvasElement) ?? [],
      };
    };

    const first = open_dialog_with_seed(0.25);
    const first_painting = JSON.stringify(first.calls);
    const calls_before_reroll = first.calls.length;
    random.mockReturnValueOnce(0.75);
    first.parts.reroll_button.click();
    const rerolled_painting = JSON.stringify(first.calls.slice(calls_before_reroll));
    first.parts.cancel_button.click();
    await first.flow;

    const second = open_dialog_with_seed(0.25);
    const second_painting = JSON.stringify(second.calls);
    second.parts.cancel_button.click();
    await second.flow;

    expect({
      reroll_repaints: rerolled_painting.length > 2,
      new_seed_paints_another_emblem: rerolled_painting !== first_painting,
      same_seed_paints_the_same_emblem: second_painting === first_painting,
    }).toEqual({ reroll_repaints: true, new_seed_paints_another_emblem: true, same_seed_paints_the_same_emblem: true });
  });

  test("The dialog takes the name.", async () => {
    install_to_blob_stub();
    const dialog_flow = open_custom_style_dialog(dialog_options());
    const parts = dialog_parts_in(document.body);
    type_name(parts, "  Gentle morning  ");
    parts.save_button.click();
    const result = await dialog_flow;
    expect({ action: result.action, display_name: result.action === "save" ? result.display_name : null }).toEqual({
      action: "save",
      display_name: "Gentle morning",
    });
  });

  test("Save requires the name.", async () => {
    const dialog_flow = open_custom_style_dialog(dialog_options());
    const parts = dialog_parts_in(document.body);
    let settled = false;
    void dialog_flow.then(() => {
      settled = true;
    });
    const save_disabled_states = [parts.save_button.disabled];
    type_name(parts, "   ");
    save_disabled_states.push(parts.save_button.disabled);
    type_name(parts, "Named");
    save_disabled_states.push(parts.save_button.disabled);
    type_name(parts, "");
    save_disabled_states.push(parts.save_button.disabled);
    parts.save_button.click();
    await flush_microtasks();
    expect({ save_disabled_states, settled_by_clicking_a_disabled_save: settled }).toEqual({
      save_disabled_states: [true, true, false, true],
      settled_by_clicking_a_disabled_save: false,
    });
    parts.cancel_button.click();
    await dialog_flow;
  });

  test("The dialog takes the shelf hotkey as a key press.", async () => {
    install_to_blob_stub();
    const dialog_flow = open_custom_style_dialog(dialog_options());
    const parts = dialog_parts_in(document.body);
    const values: string[] = [];
    const first_press = press_hotkey(parts, "x");
    values.push(parts.hotkey_input.value);
    press_hotkey(parts, "y");
    values.push(parts.hotkey_input.value);
    const tab_press = press_hotkey(parts, "Tab");
    values.push(parts.hotkey_input.value);
    press_hotkey(parts, "k", { ctrlKey: true });
    values.push(parts.hotkey_input.value);
    press_hotkey(parts, "Backspace");
    values.push(parts.hotkey_input.value);
    press_hotkey(parts, "Q");
    type_name(parts, "Keyed");
    parts.save_button.click();
    const result = await dialog_flow;
    expect({
      values_after_each_press: values,
      key_press_is_taken_over: first_press.defaultPrevented,
      named_key_keeps_its_behaviour: !tab_press.defaultPrevented,
      saved_hotkey: result.action === "save" ? result.hotkey : null,
    }).toEqual({
      values_after_each_press: ["x", "y", "y", "y", ""],
      key_press_is_taken_over: true,
      named_key_keeps_its_behaviour: true,
      saved_hotkey: "q",
    });
  });

  test("In edit mode, the dialog adds a two-step delete.", async () => {
    const dialog_flow = open_custom_style_dialog(dialog_options({ mode: "edit", initial_display_name: "Existing" }));
    let outcome: string | undefined;
    void dialog_flow.then((result) => {
      outcome = result.action;
    });
    const parts = dialog_parts_in(document.body);
    const delete_button = parts.delete_button;
    if (delete_button === null) throw new Error("The edit dialog has no Delete.");
    const caption_before = delete_button.textContent;
    const confirming_before = delete_button.dataset.confirming;
    delete_button.click();
    await flush_microtasks();
    const confirming_after_first_click = delete_button.dataset.confirming;
    const caption_after_first_click = delete_button.textContent;
    const outcome_after_first_click = outcome;
    delete_button.click();
    const result = await dialog_flow;
    expect({
      confirming: [confirming_before, confirming_after_first_click],
      caption_changes_to_ask_again: caption_after_first_click !== caption_before,
      outcome_after_first_click,
      outcome_after_second_click: result.action,
    }).toEqual({
      confirming: ["false", "true"],
      caption_changes_to_ask_again: true,
      outcome_after_first_click: undefined,
      outcome_after_second_click: "delete",
    });
  });

  test("A hotkey is judged against every hotkey the style cannot take", async () => {
    const own_style = await save_plain_style("Mine", "q");
    const owners = new Map<string, string>();
    for (const world of thinking_visuals) {
      for (const button of shipped_buttons_for_world(world)) {
        if (button.hotkey !== undefined && !owners.has(button.hotkey)) owners.set(button.hotkey, button.caption);
      }
    }
    owners.set(own_style.hotkey ?? "", own_style.display_name);

    const message_after_pressing = (parts: Dialog_parts, key: string): string => {
      press_hotkey(parts, key);
      return parts.hotkey_message.textContent ?? "";
    };

    const create_flow = begin_save_new(document.body, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const create_parts = dialog_parts_in(document.body);
    type_name(create_parts, "Probe");
    const names_its_carrier: Record<string, boolean> = {};
    for (const [hotkey, caption] of owners) names_its_carrier[hotkey] = message_after_pressing(create_parts, hotkey).includes(caption);
    const message_for_a_free_key = message_after_pressing(create_parts, "z");
    create_parts.cancel_button.click();
    await create_flow;

    const edit_flow = begin_edit(document.body, own_style.style_id, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const edit_parts = dialog_parts_in(document.body);
    const message_for_the_own_key = message_after_pressing(edit_parts, "q");
    const other_key = [...owners.keys()].find((hotkey) => hotkey !== "q") ?? "";
    const other_key_names_its_carrier = message_after_pressing(edit_parts, other_key).includes(owners.get(other_key) ?? "");
    edit_parts.cancel_button.click();
    await edit_flow;

    expect({
      names_its_carrier,
      message_for_a_free_key,
      message_for_the_own_key,
      other_key_names_its_carrier,
    }).toEqual({
      names_its_carrier: Object.fromEntries([...owners.keys()].map((hotkey) => [hotkey, true])),
      message_for_a_free_key: "",
      message_for_the_own_key: "",
      other_key_names_its_carrier: true,
    });
  });

  test("A taken key disables Save and shows the reason under the row.", async () => {
    const dialog_flow = open_custom_style_dialog(dialog_options({ hotkey_owners: new Map([["c", "Cartoon"]]) }));
    const parts = dialog_parts_in(document.body);
    type_name(parts, "Named");
    const save_disabled_before = parts.save_button.disabled;
    press_hotkey(parts, "c");
    expect({
      save_disabled_before,
      save_disabled_after: parts.save_button.disabled,
      reason_names_the_carrier: (parts.hotkey_message.textContent ?? "").includes("Cartoon"),
      reason_is_under_the_row: parts.hotkey_row.nextElementSibling === parts.hotkey_message,
      reason_is_the_tooltip: parts.hotkey_message.title === parts.hotkey_message.textContent,
      field_marked_rejected: parts.hotkey_input.dataset.rejected,
    }).toEqual({
      save_disabled_before: false,
      save_disabled_after: true,
      reason_names_the_carrier: true,
      reason_is_under_the_row: true,
      reason_is_the_tooltip: true,
      field_marked_rejected: "true",
    });
    parts.cancel_button.click();
    await dialog_flow;
  });

  test("A character that is not a letter or a digit disables Save and shows the reason under the row.", async () => {
    const dialog_flow = open_custom_style_dialog(dialog_options({ hotkey_owners: new Map([["c", "Cartoon"]]) }));
    const parts = dialog_parts_in(document.body);
    type_name(parts, "Named");
    const save_disabled_by_key: Record<string, boolean> = {};
    const reason_by_key: Record<string, string> = {};
    for (const key of ["!", " ", "7", "ß", "c"]) {
      press_hotkey(parts, key);
      save_disabled_by_key[key] = parts.save_button.disabled;
      reason_by_key[key] = parts.hotkey_message.textContent ?? "";
    }
    expect({
      save_disabled_by_key,
      symbol_has_a_reason: reason_by_key["!"] !== "",
      space_has_a_reason: reason_by_key[" "] !== "",
      reason_differs_from_a_taken_key: reason_by_key["!"] !== reason_by_key.c,
      accepted_keys_have_no_reason: [reason_by_key["7"], reason_by_key["ß"]],
      reason_is_under_the_row: parts.hotkey_row.nextElementSibling === parts.hotkey_message,
    }).toEqual({
      save_disabled_by_key: { "!": true, " ": true, "7": false, "ß": false, c: true },
      symbol_has_a_reason: true,
      space_has_a_reason: true,
      reason_differs_from_a_taken_key: true,
      accepted_keys_have_no_reason: ["", ""],
      reason_is_under_the_row: true,
    });
    parts.cancel_button.click();
    await dialog_flow;
  });

  test("The dialog owns the keyboard while open", async () => {
    const world = create_tracked_world(world_kinds[0]);
    world.open_panels(["clouds"]);
    const shadow_root = shadow_root_of(world);
    find_button(shadow_root, "New").click();
    const parts = dialog_parts_in(shadow_root);
    parts.reroll_button.dispatchEvent(new KeyboardEvent("keydown", { key: "m", bubbles: true, cancelable: true, composed: true }));
    const panels_while_the_dialog_is_open = world.read_open_panels();
    parts.cancel_button.click();
    press_key("m");
    expect({ panels_while_the_dialog_is_open, panels_after_it_closed: world.read_open_panels() }).toEqual({
      panels_while_the_dialog_is_open: ["clouds"],
      panels_after_it_closed: ["meadow", "clouds"],
    });
  });

  test("Escape cancels the dialog.", async () => {
    const dialog_flow = open_custom_style_dialog(dialog_options());
    const parts = dialog_parts_in(document.body);
    // jsdom does not turn the Escape key into the dialog's cancel event, so the test fires the event the browser would.
    const cancel_event = new Event("cancel", { cancelable: true });
    parts.dialog.dispatchEvent(cancel_event);
    const result = await dialog_flow;
    expect({
      outcome: result.action,
      browser_closing_left_to_the_dialog: cancel_event.defaultPrevented,
      dialog_removed: document.querySelector("dialog") === null,
    }).toEqual({ outcome: "cancel", browser_closing_left_to_the_dialog: true, dialog_removed: true });
  });

  test("A backdrop click cancels the dialog.", async () => {
    const dialog_flow = open_custom_style_dialog(dialog_options());
    let outcome: string | undefined;
    void dialog_flow.then((result) => {
      outcome = result.action;
    });
    const parts = dialog_parts_in(document.body);
    parts.card.click();
    await flush_microtasks();
    const outcome_after_clicking_the_card = outcome;
    parts.dialog.click();
    const result = await dialog_flow;
    expect({ outcome_after_clicking_the_card, outcome_after_clicking_the_backdrop: result.action }).toEqual({
      outcome_after_clicking_the_card: undefined,
      outcome_after_clicking_the_backdrop: "cancel",
    });
  });

  test("The dialog reports its outcome, and persistence is the caller's.", async () => {
    install_to_blob_stub();
    const save_flow = open_custom_style_dialog(dialog_options());
    const save_parts = dialog_parts_in(document.body);
    type_name(save_parts, "Reported");
    press_hotkey(save_parts, "x");
    save_parts.save_button.click();
    const saved = await save_flow;
    const cancel_flow = open_custom_style_dialog(dialog_options());
    dialog_parts_in(document.body).cancel_button.click();
    const cancelled = await cancel_flow;
    expect({
      saved:
        saved.action === "save"
          ? { display_name: saved.display_name, hotkey: saved.hotkey, carries_an_emblem: saved.image_blob instanceof Blob }
          : null,
      cancelled: cancelled.action,
      stored_records: await count_records({ store_name: custom_styles_store_name }),
    }).toEqual({
      saved: { display_name: "Reported", hotkey: "x", carries_an_emblem: true },
      cancelled: "cancel",
      stored_records: 0,
    });
  });

  test("A world runs under a style context, shipped or a custom style's id.", async () => {
    const saved = await save_plain_style("Context", "q");
    const shipped_world = create_tracked_world(world_kinds[0]);
    const custom_world = track(create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1, { origin: "custom", style_id: saved.style_id }));
    const update_button_of = (world: Cloud_world): HTMLButtonElement => find_button(shadow_root_of(world), "Update");
    update_button_of(custom_world).click();
    const edit_parts = dialog_parts_in(shadow_root_of(custom_world));
    expect({
      shipped_update_hidden: update_button_of(shipped_world).hidden,
      custom_update_hidden: update_button_of(custom_world).hidden,
      edit_dialog_name: edit_parts.name_input.value,
      edit_dialog_hotkey: edit_parts.hotkey_input.value,
    }).toEqual({ shipped_update_hidden: true, custom_update_hidden: false, edit_dialog_name: "Context", edit_dialog_hotkey: "q" });
    edit_parts.cancel_button.click();
  });

  test("New saves the current settings as a new style.", async () => {
    install_to_blob_stub();
    const world = track(create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1));
    world.open_panels(["clouds"]);
    const shadow_root = shadow_root_of(world);
    set_range_value(find_control_row(shadow_root, label_of(roster_of("clouds_in_the_sky"), "target_cloud_count")), 6);
    await save_style_through_world(world, "Six clouds");
    const [saved] = all_custom_styles();
    expect({
      styles: all_custom_styles().length,
      world_id: saved.world_id,
      display_name: saved.display_name,
      settings: saved.settings,
      cloud_count: (saved.settings as Clouds_in_the_sky_settings).target_cloud_count,
      stored_records: await count_records({ store_name: custom_styles_store_name }),
    }).toEqual({
      styles: 1,
      world_id: "clouds_in_the_sky",
      display_name: "Six clouds",
      settings: world.read_settings(),
      cloud_count: 6,
      stored_records: 1,
    });
  });

  test("The world adopts the new style", async () => {
    install_to_blob_stub();
    const world = create_tracked_world(world_kinds[0]);
    world.open_panels(["meadow"]);
    const shadow_root = shadow_root_of(world);
    const update_button = find_button(shadow_root, "Update");
    const update_hidden_before = update_button.hidden;
    await save_style_through_world(world, "Adopted");
    const update_hidden_after = update_button.hidden;
    update_button.click();
    const edit_parts = dialog_parts_in(shadow_root);
    expect({
      update_hidden_before,
      update_hidden_after,
      update_edits_the_saved_style: edit_parts.name_input.value,
    }).toEqual({ update_hidden_before: true, update_hidden_after: false, update_edits_the_saved_style: "Adopted" });
    edit_parts.cancel_button.click();
  });

  test("Update is shown while a custom style is loaded.", () => {
    const summary: Record<string, unknown> = {};
    const creators = [
      (context: Parameters<typeof create_clouds_in_the_sky>[2]) => create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1, context),
      (context: Parameters<typeof create_fractal_clouds>[2]) => create_fractal_clouds(default_fractal_clouds_settings(), 1, context),
      (context: Parameters<typeof create_fractal_clouds_WebGL>[2]) =>
        create_fractal_clouds_WebGL(default_fractal_clouds_WebGL_settings(), 1, context),
    ];
    world_kinds.forEach((kind, index) => {
      const shipped = track(creators[index]({ origin: "shipped" }));
      const custom = track(creators[index]({ origin: "custom", style_id: "loaded" }));
      summary[kind.world_id] = {
        shipped_update_hidden: find_button(shadow_root_of(shipped), "Update").hidden,
        custom_update_hidden: find_button(shadow_root_of(custom), "Update").hidden,
      };
    });
    const shown_only_for_custom = { shipped_update_hidden: true, custom_update_hidden: false };
    expect(summary).toEqual({
      clouds_in_the_sky: shown_only_for_custom,
      fractal_clouds: shown_only_for_custom,
      fractal_clouds_WebGL: shown_only_for_custom,
    });
  });

  test("Update saves the name, the hotkey, the current settings and a fresh emblem.", async () => {
    const to_blob = install_to_blob_stub();
    const create_object_url = vi.spyOn(URL, "createObjectURL");
    const world = track(create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), 1));
    await save_style_through_world(world, "Before", "q");
    const [before] = all_custom_styles();
    const shadow_root = shadow_root_of(world);
    set_range_value(find_control_row(shadow_root, label_of(roster_of("clouds_in_the_sky"), "layer_opacity")), 0.5);
    find_button(shadow_root, "Update").click();
    const parts = dialog_parts_in(shadow_root);
    type_name(parts, "After");
    press_hotkey(parts, "x");
    parts.save_button.click();
    await vi.waitFor(() => expect(all_custom_styles()[0].display_name).toBe("After"), { timeout: 3000 });
    const [after] = all_custom_styles();
    expect({
      updated_style: after.style_id === before.style_id,
      display_name: after.display_name,
      hotkey: after.hotkey,
      settings: after.settings,
      emblems_captured: to_blob.blobs.length,
      cache_holds_the_fresh_emblem: create_object_url.mock.calls[create_object_url.mock.calls.length - 1][0] === to_blob.blobs[1],
      stored_records: await count_records({ store_name: custom_styles_store_name }),
    }).toEqual({
      updated_style: true,
      display_name: "After",
      hotkey: "x",
      settings: world.read_settings(),
      emblems_captured: 2,
      cache_holds_the_fresh_emblem: true,
      stored_records: 1,
    });
  });

  test("Update deletes the style", async () => {
    install_to_blob_stub();
    const world = create_tracked_world(world_kinds[0]);
    await save_style_through_world(world, "Doomed", "q");
    const shadow_root = shadow_root_of(world);
    find_button(shadow_root, "Update").click();
    const edit_parts = dialog_parts_in(shadow_root);
    edit_parts.delete_button?.click();
    edit_parts.delete_button?.click();
    await vi.waitFor(() => expect(find_button(shadow_root, "Update").hidden).toBe(true), { timeout: 3000 });
    find_button(shadow_root, "New").click();
    const next_parts = dialog_parts_in(shadow_root);
    type_name(next_parts, "Successor");
    press_hotkey(next_parts, "q");
    expect({
      stored_records: await count_records({ store_name: custom_styles_store_name }),
      cached_styles: all_custom_styles().length,
      message_for_the_freed_key: next_parts.hotkey_message.textContent,
      save_enabled: !next_parts.save_button.disabled,
    }).toEqual({ stored_records: 0, cached_styles: 0, message_for_the_freed_key: "", save_enabled: true });
    next_parts.cancel_button.click();
  });
});

describe("The shadow boundary", () => {
  test("Each cloud world encapsulates its scene in an open shadow root", () => {
    const document_styles_before = document.querySelectorAll("style").length;
    const summary: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const world = create_tracked_world(kind);
      document.body.append(world.element);
      summary[kind.world_id] = {
        shadow_root_mode: world.element.shadowRoot?.mode,
        light_tree_children: world.element.children.length,
        found_by_the_document: document.querySelector(".meadow") !== null,
        found_inside_the_shadow_root: world.element.shadowRoot?.querySelector(".meadow") !== null,
      };
    }
    const sealed_world = {
      shadow_root_mode: "open",
      light_tree_children: 0,
      found_by_the_document: false,
      found_inside_the_shadow_root: true,
    };
    expect({ worlds: summary, styles_added_to_the_document: document.querySelectorAll("style").length - document_styles_before }).toEqual({
      worlds: { clouds_in_the_sky: sealed_world, fractal_clouds: sealed_world, fractal_clouds_WebGL: sealed_world },
      styles_added_to_the_document: 0,
    });
  });

  test("The world renders the same in the app, the gallery and the probe.", { timeout: 20_000 }, async () => {
    const fractal_visual = thinking_visuals.find((world) => world.world_id === "fractal_clouds");
    if (fractal_visual === undefined) throw new Error("The catalog has no fractal_clouds world.");
    const overlay = create_thinking_visual_overlay({
      reveal_label: "Reveal",
      on_reveal: () => {},
      visual_context: stub_visual_context,
    });
    track({ dispose: () => overlay.deactivate() });
    document.body.append(overlay.element);
    overlay.activate(fractal_visual);
    const app_world = query_required<HTMLElement>(overlay.element, ".thinking-visual-overlay-host > .thinking-visual");
    const app_signature = structure_signature(shadow_root_of({ element: app_world }));

    const gallery_controls = await open_gallery_page();
    gallery_buttons_in_group(gallery_controls, "Worlds")[1].click();
    gallery_buttons_in_group(gallery_controls, "Settings")[0].click();
    const gallery_signature = structure_signature(shadow_root_of({ element: gallery_scene_element() }));

    const probe_host = await open_probe_page();
    const probe_signature = structure_signature(shadow_root_of({ element: query_required<HTMLElement>(probe_host, ".thinking-visual") }));

    expect({ app_is_not_empty: app_signature.length > 0, gallery: gallery_signature, probe: probe_signature }).toEqual({
      app_is_not_empty: true,
      gallery: app_signature,
      probe: app_signature,
    });
  });

  test("The world's stylesheets are injected into the shadow root as inline imports.", () => {
    const summary: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const shadow_root = shadow_root_of(create_tracked_world(kind));
      summary[kind.world_id] = {
        inline_style_elements: style_sheet_names_of(shadow_root).sort(),
        linked_stylesheets: shadow_root.querySelectorAll("link").length,
      };
    }
    const shared_sheets = ["custom_style_dialog.css", "fps_counter.css", "meadow.css", "performance_hint.css", "world_panels.css"];
    expect(summary).toEqual(
      Object.fromEntries(
        world_kinds.map((kind) => [
          kind.world_id,
          { inline_style_elements: [`${kind.world_id}.css`, ...shared_sheets].sort(), linked_stylesheets: 0 },
        ]),
      ),
    );
  });

  test("The world's stylesheets reference no theme tokens.", () => {
    const theme_tokens = new Set(
      Array.from(read_source_file("src/styles/theme_tokens.css").matchAll(/(--[a-z0-9-]+)\s*:/g), (match) => match[1]),
    );
    const summary: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const sheet_names = style_sheet_names_of(shadow_root_of(create_tracked_world(kind)));
      const referenced_theme_tokens = sheet_names.flatMap((sheet_name) =>
        Array.from(read_source_file(`src/styles/${sheet_name}`).matchAll(/var\(\s*(--[a-z0-9-]+)/g), (match) => match[1]).filter((token) =>
          theme_tokens.has(token),
        ),
      );
      summary[kind.world_id] = { sheets_checked: sheet_names.length, referenced_theme_tokens };
    }
    expect({ theme_tokens_exist: theme_tokens.size > 0, worlds: summary }).toEqual({
      theme_tokens_exist: true,
      worlds: Object.fromEntries(world_kinds.map((kind) => [kind.world_id, { sheets_checked: 6, referenced_theme_tokens: [] }])),
    });
  });

  test("The world's stylesheets pin the inherited properties on the host.", () => {
    const inherited_properties = ["color", "color-scheme", "text-rendering", "-webkit-font-smoothing"];
    const summary: Record<string, string[]> = {};
    for (const kind of world_kinds) {
      const own_sheet = style_sheet_names_of(shadow_root_of(create_tracked_world(kind)))[0];
      const host_rule = read_rule_declarations(read_source_file(`src/styles/${own_sheet}`), ":host");
      summary[kind.world_id] = inherited_properties.filter((property) => property in host_rule);
    }
    expect(summary).toEqual({
      clouds_in_the_sky: inherited_properties,
      fractal_clouds: inherited_properties,
      fractal_clouds_WebGL: inherited_properties,
    });
  });

  test("Themes are app-only and reach no world.", { timeout: 20_000 }, async () => {
    write_theme("dark");
    apply_theme();
    const theme_of_the_app = document.documentElement.dataset.theme;
    const world_sheets_with_theme_selectors: string[] = [];
    let elements_carrying_a_theme = 0;
    for (const kind of world_kinds) {
      const world = create_tracked_world(kind);
      document.body.append(world.element);
      const shadow_root = shadow_root_of(world);
      for (const sheet_name of style_sheet_names_of(shadow_root)) {
        if (/data-theme|:root/.test(read_source_file(`src/styles/${sheet_name}`))) world_sheets_with_theme_selectors.push(sheet_name);
      }
      elements_carrying_a_theme += shadow_root.querySelectorAll("[data-theme]").length + (world.element.hasAttribute("data-theme") ? 1 : 0);
    }
    delete document.documentElement.dataset.theme;
    await open_gallery_page();
    const theme_after_the_gallery = document.documentElement.dataset.theme;
    await open_probe_page();
    const theme_after_the_probe = document.documentElement.dataset.theme;
    expect({
      theme_of_the_app,
      world_sheets_with_theme_selectors,
      elements_carrying_a_theme,
      theme_after_the_gallery,
      theme_after_the_probe,
    }).toEqual({
      theme_of_the_app: "dark",
      world_sheets_with_theme_selectors: [],
      elements_carrying_a_theme: 0,
      theme_after_the_gallery: undefined,
      theme_after_the_probe: undefined,
    });
  });
});

describe("The performance hint and the WebGL notice", () => {
  test("Every cloud world carries an in-scene performance hint, a 🥵 badge in the top-right corner.", () => {
    const hint_rule = read_rule_declarations(read_source_file("src/styles/performance_hint.css"), ".performance-hint");
    const summary: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const shadow_root = shadow_root_of(create_tracked_world(kind));
      summary[kind.world_id] = {
        badge: query_required(shadow_root, ".performance-hint .performance-hint__badge").textContent,
        shown_by_default: query_required<HTMLElement>(shadow_root, ".performance-hint").dataset.active,
      };
    }
    const hint_in_the_scene = { badge: "🥵", shown_by_default: "false" };
    expect({
      corner: {
        top: hint_rule.top !== undefined,
        right: hint_rule.right !== undefined,
        bottom: hint_rule.bottom !== undefined,
        left: hint_rule.left !== undefined,
      },
      worlds: summary,
    }).toEqual({
      corner: { top: true, right: true, bottom: false, left: false },
      worlds: { clouds_in_the_sky: hint_in_the_scene, fractal_clouds: hint_in_the_scene, fractal_clouds_WebGL: hint_in_the_scene },
    });
  });

  test("The performance hint is driven by frame-rate sampling with hysteresis.", () => {
    const hint = track(create_performance_hint({ read_step_milliseconds: () => 5 }));
    const run_at = (frames_per_second: number, seconds: number): void => {
      frame_driver.advance_frames(Math.round(frames_per_second * seconds), 1000 / frames_per_second);
    };
    run_at(30, 6);
    frame_driver.advance_frames(1, 500);
    run_at(30, 6);
    const after_healthy_frames_with_one_hitch = hint.element.dataset.active;
    run_at(24, 7);
    const after_marginal_frames = hint.element.dataset.active;
    run_at(10, 7);
    const after_struggling_frames = hint.element.dataset.active;
    run_at(24, 7);
    const after_marginal_frames_again = hint.element.dataset.active;
    run_at(60, 7);
    const after_recovered_frames = hint.element.dataset.active;
    expect({
      after_healthy_frames_with_one_hitch,
      after_marginal_frames,
      after_struggling_frames,
      after_marginal_frames_again,
      after_recovered_frames,
    }).toEqual({
      after_healthy_frames_with_one_hitch: "false",
      after_marginal_frames: "false",
      after_struggling_frames: "true",
      after_marginal_frames_again: "true",
      after_recovered_frames: "false",
    });
  });

  test("The performance hint opens its explanation on click.", () => {
    const hint = track(create_performance_hint({ read_step_milliseconds: () => 0 }));
    document.body.append(hint.element);
    const badge = query_required<HTMLElement>(hint.element, ".performance-hint__badge");
    const dialog = query_required<HTMLDialogElement>(hint.element, "dialog");
    const open_before_the_click = dialog.open;
    badge.click();
    expect({
      open_before_the_click,
      open_after_the_click: dialog.open,
      explanation_matches_the_tooltip: badge.title !== "" && query_required(dialog, "p").textContent === badge.title,
    }).toEqual({ open_before_the_click: false, open_after_the_click: true, explanation_matches_the_tooltip: true });
  });

  test("Every cloud world carries a frame-rate readout while a settings panel is open.", () => {
    const summary: Record<string, unknown> = {};
    for (const kind of world_kinds) {
      const world = create_tracked_world(kind);
      const readout = query_required<HTMLElement>(shadow_root_of(world), ".fps-counter");
      const shown_before_opening = readout.dataset.active;
      world.open_panels(["clouds"]);
      const shown_while_open = readout.dataset.active;
      frame_driver.advance_frames(15, 1000 / 30);
      const reading_at_thirty_frames_per_second = query_required(readout, ".fps-counter__value").textContent?.trim();
      world.open_panels([]);
      summary[kind.world_id] = {
        shown_before_opening,
        shown_while_open,
        reading_at_thirty_frames_per_second,
        shown_after_closing: readout.dataset.active,
      };
    }
    const readout_follows_the_panels = {
      shown_before_opening: "false",
      shown_while_open: "true",
      reading_at_thirty_frames_per_second: "30",
      shown_after_closing: "false",
    };
    expect(summary).toEqual({
      clouds_in_the_sky: readout_follows_the_panels,
      fractal_clouds: readout_follows_the_panels,
      fractal_clouds_WebGL: readout_follows_the_panels,
    });
  });

  test("The WebGL world reports its one dependency instead of probing for it", () => {
    const unavailable_states: Gl_context_state[] = [];
    const unavailable_log = install_canvas_contexts("unavailable");
    create_fractal_cloud_gl_renderer(document.createElement("canvas"), (state) => unavailable_states.push(state));

    const ready_states: Gl_context_state[] = [];
    const ready_log = install_canvas_contexts("ready");
    const canvas = document.createElement("canvas");
    create_fractal_cloud_gl_renderer(canvas, (state) => ready_states.push(state));
    canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));

    expect({
      without_webgl: unavailable_states,
      with_webgl_until_the_browser_withdraws_it: ready_states,
      context_requests: [unavailable_log, ready_log].map((log) => log.requests.filter((kind) => kind === "webgl").length),
    }).toEqual({
      without_webgl: ["unavailable"],
      with_webgl_until_the_browser_withdraws_it: ["ready", "lost"],
      context_requests: [1, 1],
    });
  });

  test("When the renderer fires the context state, the world answers with a quiet notice card at the top of the sky", () => {
    const paint = install_paint_worker_fake();
    const notice_of = (world: Cloud_world): HTMLElement => query_required(shadow_root_of(world), ".fractal-clouds__context-notice");
    const log_entries = vi.mocked(log_thinking_visual_notice);

    install_canvas_contexts("unavailable");
    const unavailable_world = create_tracked_world(world_kinds[2]);
    deliver_size_to_all_observers(800, 600);
    unavailable_world.start();
    frame_driver.advance_frames(90, 1000 / 30);
    const unavailable_notice = notice_of(unavailable_world);
    const unavailable_entry = log_entries.mock.calls[0]?.[0];
    const unavailable = {
      context_state: unavailable_world.element.dataset.contextState,
      notice_shown: !unavailable_notice.hidden,
      notice_has_text: (unavailable_notice.textContent ?? "") !== "",
      log_entries: log_entries.mock.calls.length,
      logged_world: unavailable_entry?.world_id,
      logged_detail_is_the_notice: unavailable_entry?.detail === unavailable_notice.textContent,
      sky_keeps_running: unavailable_world.element.dataset.phase,
      meadow_keeps_growing: latest_growth(paint.workers[0]).grass_scale > 0,
    };

    log_entries.mockClear();
    install_canvas_contexts("ready");
    const lost_world = create_tracked_world(world_kinds[2]);
    const ready = {
      context_state: lost_world.element.dataset.contextState,
      notice_shown: !notice_of(lost_world).hidden,
      log_entries: log_entries.mock.calls.length,
    };
    query_required(shadow_root_of(lost_world), ".fractal-clouds__canvas").dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    const lost_entry = log_entries.mock.calls[0]?.[0];
    const lost = {
      context_state: lost_world.element.dataset.contextState,
      notice_shown: !notice_of(lost_world).hidden,
      log_entries: log_entries.mock.calls.length,
      logged_detail_is_the_notice: lost_entry?.detail === notice_of(lost_world).textContent,
      text_differs_from_the_unavailable_notice: notice_of(lost_world).textContent !== unavailable_notice.textContent,
    };

    const notice_rule = read_rule_declarations(read_source_file("src/styles/fractal_clouds_WebGL.css"), ".fractal-clouds__context-notice");
    expect({ unavailable, ready, lost, notice_anchored_at_the_top: notice_rule.top !== undefined && notice_rule.bottom === undefined }).toEqual({
      unavailable: {
        context_state: "unavailable",
        notice_shown: true,
        notice_has_text: true,
        log_entries: 1,
        logged_world: "fractal_clouds_WebGL",
        logged_detail_is_the_notice: true,
        sky_keeps_running: "running",
        meadow_keeps_growing: true,
      },
      ready: { context_state: "ready", notice_shown: false, log_entries: 0 },
      lost: {
        context_state: "lost",
        notice_shown: true,
        log_entries: 1,
        logged_detail_is_the_notice: true,
        text_differs_from_the_unavailable_notice: true,
      },
      notice_anchored_at_the_top: true,
    });
  });

  test("A machine without WebGL sees the scene minus the clouds and a sentence saying why.", () => {
    const canvas_log = install_canvas_contexts("unavailable");
    const paint = install_paint_worker_fake();
    const world = create_tracked_world(world_kinds[2]);
    const shadow_root = shadow_root_of(world);
    deliver_size_to_all_observers(800, 600);
    world.start();
    world.respawn_clouds();
    frame_driver.advance_frames(60, 1000 / 30);
    const engine = vi.mocked(create_fractal_cloud_population_engine).mock.results[0].value;
    const notice = query_required<HTMLElement>(shadow_root, ".fractal-clouds__context-notice");
    let circles_drawn = 0;
    for (const calls of canvas_log.calls_by_canvas.values()) circles_drawn += calls.filter((call) => call.name === "arc").length;
    expect({
      sky_stages: shadow_root.querySelectorAll(".fractal-clouds__sky").length,
      meadows: shadow_root.querySelectorAll(".meadow").length,
      notice_with_a_sentence: !notice.hidden && (notice.textContent ?? "").length > 0,
      clouds_simulated: engine.read_clouds().length,
      cloud_circles_drawn: circles_drawn,
      meadow_grows: latest_growth(paint.workers[0]).grass_scale > 0,
    }).toEqual({
      sky_stages: 1,
      meadows: 1,
      notice_with_a_sentence: true,
      clouds_simulated: default_fractal_clouds_WebGL_settings().target_cloud_count,
      cloud_circles_drawn: 0,
      meadow_grows: true,
    });
  });

  test("The shelf button stays unconditional.", () => {
    const chosen_visuals: Thinking_visual[] = [];
    const buttons_on_the_shelf = (): HTMLButtonElement[] =>
      Array.from(
        build_thinking_visual_shelf((visual) => chosen_visuals.push(visual)).querySelectorAll<HTMLButtonElement>(".thinking-visual-shelf__button"),
      );
    const caption_of = (button: HTMLButtonElement): string =>
      button.querySelector(".thinking-visual-shelf__caption")?.textContent ?? "";
    const webgl_requests_in = (log: Canvas_context_log): number => log.requests.filter((kind) => kind === "webgl").length;
    const webgl_caption = shipped_fractal_WebGL_styles()[0].display_name;

    const without_webgl = install_canvas_contexts("unavailable");
    const buttons_without_webgl = buttons_on_the_shelf();
    const captions_without_webgl = buttons_without_webgl.map(caption_of);
    const requests_by_the_shelf_without_webgl = webgl_requests_in(without_webgl);
    buttons_without_webgl[captions_without_webgl.indexOf(webgl_caption)].click();
    const started_world = track(chosen_visuals[0].create(stub_visual_context));
    started_world.start();
    const requests_by_the_chosen_world = webgl_requests_in(without_webgl) - requests_by_the_shelf_without_webgl;

    const with_webgl = install_canvas_contexts("ready");
    const captions_with_webgl = buttons_on_the_shelf().map(caption_of);
    expect({
      same_shelf_either_way: JSON.stringify(captions_without_webgl) === JSON.stringify(captions_with_webgl),
      offers_the_webgl_style: captions_without_webgl.includes(webgl_caption),
      choosing_it_without_webgl_starts_a_world: started_world.element.dataset.contextState,
      webgl_requests_by_the_shelf: [requests_by_the_shelf_without_webgl, webgl_requests_in(with_webgl)],
      webgl_requests_by_the_chosen_world: requests_by_the_chosen_world,
    }).toEqual({
      same_shelf_either_way: true,
      offers_the_webgl_style: true,
      choosing_it_without_webgl_starts_a_world: "unavailable",
      webgl_requests_by_the_shelf: [0, 0],
      webgl_requests_by_the_chosen_world: 1,
    });
  });
});

describe("The dev gallery and the probe", () => {
  test("In the gallery, worlds are categories.", { timeout: 20_000 }, async () => {
    const controls = await open_gallery_page();
    const world_buttons = gallery_buttons_in_group(controls, "Worlds");
    const scene_before = gallery_scene_element();
    const styles_of_the_first_world = gallery_buttons_in_group(controls, "Settings").map((button) => button.textContent);
    world_buttons[1].click();
    expect({
      worlds: world_buttons.length,
      styles_of_the_first_world,
      styles_after_choosing_the_second_world: gallery_buttons_in_group(controls, "Settings").map((button) => button.textContent),
      scene_replaced_by_choosing_a_world: gallery_scene_element() !== scene_before,
    }).toEqual({
      worlds: world_kinds.length,
      styles_of_the_first_world: shipped_cloud_modes().map((mode) => mode.display_name),
      styles_after_choosing_the_second_world: shipped_fractal_styles().map((style) => style.display_name),
      scene_replaced_by_choosing_a_world: false,
    });
  });

  test("In the gallery, a world's shipped styles start scenes.", { timeout: 20_000 }, async () => {
    const controls = await open_gallery_page();
    const roster = roster_of("clouds_in_the_sky");
    const scene_classes: string[] = [];
    const cloud_looks: object[] = [];
    const world_buttons = gallery_buttons_in_group(controls, "Worlds");
    for (const [world_index, world_button] of world_buttons.entries()) {
      world_button.click();
      for (const style_button of gallery_buttons_in_group(controls, "Settings")) {
        style_button.click();
        const scene = gallery_scene_element();
        scene_classes.push(scene.className);
        if (world_index === 0) {
          const shadow_root = shadow_root_of({ element: scene });
          const read_input = (field: string): HTMLInputElement =>
            query_required(find_control_row(shadow_root, label_of(roster, field)), "input");
          cloud_looks.push({
            blur_pixels: Number(read_input("blur_pixels").value),
            turbulence: read_input("turbulence").checked,
            goo: read_input("goo").checked,
          });
        }
      }
    }
    const shipped_style_counts = [shipped_cloud_modes().length, shipped_fractal_styles().length, shipped_fractal_WebGL_styles().length];
    const scene_class_of_each_world = world_kinds.map((kind) => create_tracked_world(kind).element.className);
    expect({ scene_classes, cloud_looks }).toEqual({
      scene_classes: scene_class_of_each_world.flatMap((scene_class, index) =>
        new Array<string>(shipped_style_counts[index]).fill(scene_class),
      ),
      cloud_looks: shipped_cloud_modes().map((mode) => ({
        blur_pixels: mode.settings.blur_pixels,
        turbulence: mode.settings.turbulence,
        goo: mode.settings.goo,
      })),
    });
  });

  test("In the gallery, tuning persists per style across resets and reloads.", { timeout: 20_000 }, async () => {
    const [cartoon, fluffy] = shipped_cloud_modes();
    const storage_key_of = (style_id: string): string => `${gallery_settings_storage_prefix}clouds_in_the_sky/${style_id}`;
    const stored_cloud_count = (style_id: string): number | undefined =>
      (JSON.parse(localStorage.getItem(storage_key_of(style_id)) ?? "{}") as Partial<Clouds_in_the_sky_settings>).target_cloud_count;
    const count_label = label_of(roster_of("clouds_in_the_sky"), "target_cloud_count");
    const shown_cloud_count = (): number =>
      Number(query_required<HTMLInputElement>(find_control_row(shadow_root_of({ element: gallery_scene_element() }), count_label), "input").value);

    const controls = await open_gallery_page();
    set_range_value(find_control_row(shadow_root_of({ element: gallery_scene_element() }), count_label), 5);
    frame_driver.advance_frames(10, 1000 / 30);
    const stored_after_tuning = stored_cloud_count(cartoon.style_id);
    find_button(controls, "Reset Scene").click();
    frame_driver.advance_frames(10, 1000 / 30);
    const stored_after_reset = stored_cloud_count(cartoon.style_id);
    gallery_buttons_in_group(controls, "Settings")[1].click();
    const other_style_shows = shown_cloud_count();
    frame_driver.advance_frames(10, 1000 / 30);
    const other_style_stored = stored_cloud_count(fluffy.style_id);

    await open_gallery_page();
    expect({
      stored_after_tuning,
      stored_after_reset,
      other_style_shows,
      other_style_stored,
      first_style_after_the_reload: shown_cloud_count(),
    }).toEqual({
      stored_after_tuning: 5,
      stored_after_reset: 5,
      other_style_shows: fluffy.settings.target_cloud_count,
      other_style_stored: fluffy.settings.target_cloud_count,
      first_style_after_the_reload: 5,
    });
  });

  test("In the gallery, Copy JSON exports the full settings registry.", { timeout: 20_000 }, async () => {
    const tuned_style = shipped_cloud_modes()[1];
    const count_label = label_of(roster_of("clouds_in_the_sky"), "target_cloud_count");
    const first_visit = await open_gallery_page();
    gallery_buttons_in_group(first_visit, "Settings")[1].click();
    set_range_value(find_control_row(shadow_root_of({ element: gallery_scene_element() }), count_label), 6);
    frame_driver.advance_frames(10, 1000 / 30);

    const write_text = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    const controls = await open_gallery_page();
    find_button(controls, "Copy JSON").click();
    await vi.waitFor(() => expect(write_text).toHaveBeenCalledTimes(1), { timeout: 3000 });
    const exported_registry: unknown = JSON.parse(write_text.mock.calls[0][0]);
    const registry_of = (styles: readonly { style_id: string; settings: object }[]): Record<string, object> =>
      Object.fromEntries(styles.map((style) => [style.style_id, style.settings]));
    const cloud_modes_with_the_tuning = shipped_cloud_modes().map((mode) =>
      mode.style_id === tuned_style.style_id ? { ...mode, settings: { ...mode.settings, target_cloud_count: 6 } } : mode,
    );
    expect(exported_registry).toEqual(
      JSON.parse(
        JSON.stringify({
          clouds_in_the_sky: registry_of(cloud_modes_with_the_tuning),
          fractal_clouds: registry_of(shipped_fractal_styles()),
          fractal_clouds_WebGL: registry_of(shipped_fractal_WebGL_styles()),
        }),
      ),
    );
  });

  test("A bare probe page stays for isolated frame-rate measurement.", { timeout: 20_000 }, async () => {
    const probe_host = await open_probe_page();
    frame_driver.advance_frames(10, 1000 / 30);
    const readout = query_required(document.body, "#probe_readout");
    expect({
      worlds_in_the_host: probe_host.querySelectorAll(":scope > .thinking-visual").length,
      page_children: document.body.children.length,
      overlays_or_gallery_controls: document.querySelectorAll(".thinking-visual-overlay, #gallery_controls").length,
      readout_reports_the_frame_rate: (readout.textContent ?? "").includes("FPS"),
    }).toEqual({
      worlds_in_the_host: 1,
      page_children: 2,
      overlays_or_gallery_controls: 0,
      readout_reports_the_frame_rate: true,
    });
  });

  test("The gallery and the probe are dev-only.", () => {
    const dev_pages = ["src/dev/thinking_visuals_gallery.html", "src/dev/fractal_clouds_probe.html"];
    const importing_modules = list_files(resolve(repository_root, "src"), ".ts").filter((file) =>
      /(?:from\s+|import\s*\(?\s*)["'][^"']*(?:thinking_visuals_gallery|fractal_clouds_probe)["']/.test(readFileSync(file, "utf8")),
    );
    expect({
      modules_importing_a_dev_page: importing_modules,
      dev_page_titles: dev_pages.map((page) => new DOMParser().parseFromString(read_source_file(page), "text/html").title.startsWith("Dev")),
    }).toEqual({ modules_importing_a_dev_page: [], dev_page_titles: [true, true] });
  });

  test("The gallery and the probe carry their own styling.", () => {
    const styling_of = (page: string): { own_style_rules: boolean; linked_stylesheets: number } => {
      const parsed = new DOMParser().parseFromString(read_source_file(page), "text/html");
      return {
        own_style_rules: Array.from(parsed.querySelectorAll("style")).some((style) => (style.textContent ?? "").trim() !== ""),
        linked_stylesheets: parsed.querySelectorAll('link[rel="stylesheet"]').length,
      };
    };
    expect({
      gallery: styling_of("src/dev/thinking_visuals_gallery.html"),
      probe: styling_of("src/dev/fractal_clouds_probe.html"),
    }).toEqual({
      gallery: { own_style_rules: true, linked_stylesheets: 0 },
      probe: { own_style_rules: true, linked_stylesheets: 0 },
    });
  });
});
