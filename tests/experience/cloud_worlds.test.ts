import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { count_records } from "@src/storage/seam/database_seam";
import type { Style_context } from "@src/thinking_visuals/custom_style_controller";
import { load_custom_styles, save_new_custom_style } from "@src/thinking_visuals/custom_styles";
import { build_thinking_visual_shelf } from "@src/thinking_visuals/thinking_visual_shelf";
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
import type { Meadow_paint_message } from "@src/thinking_visuals/visuals/meadow_paint_protocol";

const visual_notice_log = vi.hoisted(() => ({ entries: [] as Array<{ world_id: string; detail: string }> }));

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

const frame_interval_milliseconds = 1000 / 30;
const fixed_seed = 4242;
const sky_width_pixels = 1200;
const sky_height_pixels = 700;
const frames_past_ramp_up = 70;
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

function flora_scales_of(mounted: Mounted_world): Flora_scales {
  if (mounted.paint_worker === undefined) throw new Error("The test installed no paint worker stub.");
  return latest_flora_scales(mounted.paint_worker);
}

function panel_of(mounted: Mounted_world, panel_name: Panel_name): HTMLElement {
  return must_find(mounted.shadow_root, `.world-panel--${panel_name}`);
}

function control_rows_of(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(".world-panel__row, .world-panel__check"));
}

function unmount_cloud_world(mounted: Mounted_world): void {
  mounted.world.dispose();
  mounted_worlds.splice(mounted_worlds.indexOf(mounted), 1);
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

let frame_clock: Frame_clock;

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  window.localStorage.clear();
  frame_clock = install_frame_clock();
  Controllable_resize_observer.registrations.length = 0;
  vi.stubGlobal("ResizeObserver", Controllable_resize_observer);
  Paint_worker_stub.instances.length = 0;
  visual_notice_log.entries.length = 0;
  await load_custom_styles();
});

afterEach(() => {
  for (const mounted of mounted_worlds.splice(0)) mounted.world.dispose();
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
  document.body.replaceChildren();
  Reflect.deleteProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("The frame loop", () => {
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
});

function hidden_control_count_of(mounted: Mounted_world): number {
  return (["meadow", "clouds"] as const).flatMap((panel_name) =>
    control_rows_of(panel_of(mounted, panel_name)).filter((row) => row.hidden),
  ).length;
}

describe("The panels", () => {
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
});

async function stored_custom_style_count(): Promise<number> {
  return count_records({ store_name: custom_styles_store_name });
}

function mount_world_for_saved_style(entry: Awaited<ReturnType<typeof save_style>>): Mounted_world {
  return mount_cloud_world("clouds_in_the_sky", {
    overrides: entry.settings as Record<string, unknown>,
    style_context: { origin: "custom", style_id: entry.style_id },
  });
}

function open_actions_button(mounted: Mounted_world, label_start: string): HTMLButtonElement {
  return find_button(panel_of(mounted, "actions"), label_start);
}

describe("Custom styles", () => {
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
});

describe("The performance hint and the WebGL notice", () => {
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
});
