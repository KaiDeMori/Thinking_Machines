import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { build_custom_style_record, put_custom_style } from "@src/storage/custom_style_store";
import { count_records } from "@src/storage/seam/database_seam";
import { begin_edit, begin_save_new, type Style_context } from "@src/thinking_visuals/custom_style_controller";
import { open_custom_style_dialog, type Custom_style_dialog_result } from "@src/thinking_visuals/custom_style_dialog";
import {
  delete_custom_style,
  load_custom_styles,
  save_new_custom_style,
  subscribe as subscribe_custom_styles,
  update_custom_style,
} from "@src/thinking_visuals/custom_styles";
import type { Thinking_visual } from "@src/thinking_visuals/thinking_visual";
import { build_thinking_visual_context } from "@src/thinking_visuals/thinking_visual_content";
import { build_thinking_visual_shelf } from "@src/thinking_visuals/thinking_visual_shelf";
import {
  capped_frames_per_second,
  create_capped_frame_loop,
  type Motion_timing,
} from "@src/thinking_visuals/visuals/capped_frame_loop";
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

type Cloud_world_id = "clouds_in_the_sky" | "fractal_clouds" | "fractal_clouds_WebGL";
type Cloud_world = Active_clouds_in_the_sky | Active_fractal_clouds | Active_fractal_clouds_WebGL;
type Panel_name = "meadow" | "clouds" | "actions";

interface Frame_clock {
  deliver_frame_at(timestamp_milliseconds: number): void;
  deliver_frames(frame_count: number, interval_milliseconds: number): void;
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

const cleanups: Array<() => void> = [];

interface Context_request {
  context_identifier: string;
}

function stub_canvas_get_context(answer: (request: Context_request) => unknown): Context_request[] {
  const requests: Context_request[] = [];
  const previous = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (context_identifier: string): unknown {
    const request = { context_identifier };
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

interface Mounted_world {
  world_id: Cloud_world_id;
  world: Cloud_world;
  shadow_root: ShadowRoot;
}

const mounted_worlds: Mounted_world[] = [];

function mount_cloud_world(world_id: Cloud_world_id, parts: World_parts = {}): Mounted_world {
  const world = create_cloud_world(world_id, parts);
  document.body.append(world.element);
  const shadow_root = world.element.shadowRoot;
  if (shadow_root === null) throw new Error(`${world_id} has no shadow root.`);
  const mounted: Mounted_world = { world_id, world, shadow_root };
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

let frame_clock: Frame_clock;

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  window.localStorage.clear();
  frame_clock = install_frame_clock();
  Controllable_resize_observer.registrations.length = 0;
  vi.stubGlobal("ResizeObserver", Controllable_resize_observer);
  visual_notice_log.entries.length = 0;
  await load_custom_styles();
});

afterEach(() => {
  for (const mounted of mounted_worlds.splice(0)) mounted.world.dispose();
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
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

// The quiet second and the five seconds of Delete, as `documentation/experience/cloud_worlds.md` states them: the dialog's module keeps its two constants to itself.
const delete_quiet_milliseconds = 1000;
const delete_arming_window_milliseconds = 5000;

// Only setTimeout and clearTimeout are faked, the calls Delete's timers run on: fake-indexeddb keeps scheduling on the real setImmediate, and vi.waitFor polls on real timers, moving the fake clock on by its interval at each check.
function fake_the_timeouts(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

// jsdom fires the select event of the display name field, selected as the dialog opens, through a timeout of its own, so the timers of Delete are the ones added after the dialog opens.
function count_timers_added_from_now(): () => number {
  const timers_pending_now = vi.getTimerCount();
  return () => vi.getTimerCount() - timers_pending_now;
}

// A click carries its count in `detail`: 1 for a single click, 2 for the second click of a double-click, 0 for a press of Enter or Space, which is also what jsdom's click() sends.
function click_with_count(target: HTMLElement, click_count: number): void {
  target.dispatchEvent(new MouseEvent("click", { detail: click_count, bubbles: true }));
}

function double_click(target: HTMLElement): void {
  click_with_count(target, 1);
  click_with_count(target, 2);
}

interface Update_dialog {
  mounted: Mounted_world;
  dialog: HTMLDialogElement;
  delete_button: HTMLButtonElement;
  save_button: HTMLButtonElement;
}

async function open_the_update_dialog(): Promise<Update_dialog> {
  const dusk = await save_style({ display_name: "Dusk" });
  const mounted = mount_world_for_saved_style(dusk);
  press_key("c");
  open_actions_button(mounted, "Update").click();
  const dialog = must_find<HTMLDialogElement>(mounted.shadow_root, "dialog.custom-style-dialog");
  return { mounted, dialog, delete_button: find_button(dialog, "Delete"), save_button: find_button(dialog, "Save") };
}

function dialog_is_open(mounted: Mounted_world): boolean {
  return mounted.shadow_root.querySelector("dialog.custom-style-dialog") !== null;
}

interface Delete_and_save_state {
  delete_caption: string | null;
  delete_confirming: string | undefined;
  save_glows: boolean;
}

// Save glows by the class `glowing`, and only while it is enabled, as `src/styles/custom_style_dialog.css` draws it.
function delete_and_save_state(update_dialog: Update_dialog): Delete_and_save_state {
  const { delete_button, save_button } = update_dialog;
  return {
    delete_caption: delete_button.textContent,
    delete_confirming: delete_button.dataset.confirming,
    save_glows: save_button.classList.contains("glowing") && !save_button.disabled,
  };
}

const ways_to_cancel: ReadonlyArray<{ way: string; cancel: (dialog: HTMLDialogElement) => void }> = [
  { way: "Cancel", cancel: (dialog) => find_button(dialog, "Cancel").click() },
  // jsdom does not turn the Escape key into the dialog's cancel event, as a browser does, so the test fires that event.
  { way: "Escape", cancel: (dialog) => dialog.dispatchEvent(new Event("cancel", { cancelable: true })) },
  { way: "a backdrop click", cancel: (dialog) => click_with_count(dialog, 1) },
];

const ways_to_turn_confirm_delete_back: ReadonlyArray<{ way: string; act: (dialog: HTMLDialogElement) => void }> = [
  { way: "Reroll", act: (dialog) => find_button(dialog, "Reroll").click() },
  {
    way: "a change of the display name",
    act: (dialog) => {
      const name_input = must_find<HTMLInputElement>(dialog, ".custom-style-dialog__name");
      name_input.value = "Dusk at sea";
      name_input.dispatchEvent(new Event("input", { bubbles: true }));
    },
  },
  // `d` belongs to no shipped button, so Save stays enabled.
  { way: "a change of the shelf hotkey", act: (dialog) => press_key("d", must_find(dialog, ".custom-style-dialog__hotkey")) },
];

const cloud_world_ids: readonly Cloud_world_id[] = ["clouds_in_the_sky", "fractal_clouds", "fractal_clouds_WebGL"];

function default_settings_of(world_id: Cloud_world_id): object {
  switch (world_id) {
    case "clouds_in_the_sky":
      return default_clouds_in_the_sky_settings();
    case "fractal_clouds":
      return default_fractal_clouds_settings();
    case "fractal_clouds_WebGL":
      return default_fractal_clouds_WebGL_settings();
  }
}

// jsdom does not implement toBlob, and the callback of the missing method would never run, so Save would wait for ever. Each capture is a Blob of its own, listed in the order of the captures.
function capture_emblems(): Blob[] {
  const emblems: Blob[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback: BlobCallback, type?: string) => {
    const emblem = new Blob([`emblem ${emblems.length + 1} captured by the dialog`], { type: type ?? "image/png" });
    emblems.push(emblem);
    callback(emblem);
  });
  return emblems;
}

// A creation time far in the past, so that a style whose `created_at` moved shows at once, however fast the test runs.
const created_long_ago = "2020-02-03T04:05:06.789Z";

// Only Date is faked, for the one save: the style takes its `created_at` from the clock.
async function save_style_long_ago(parts: { world_id: Cloud_world_id; display_name: string; hotkey?: string }): ReturnType<typeof save_style> {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(created_long_ago));
  try {
    return await save_style({ ...parts, settings: default_settings_of(parts.world_id) });
  } finally {
    vi.useRealTimers();
  }
}

// A Blob does not come back from the fake IndexedDB as a Blob: its structured clone is Node's, which turns the jsdom Blob into a plain object. So the store shows every field of a record but the content of its emblem.
async function read_stored_styles_without_emblems(): Promise<Array<Record<string, unknown>>> {
  return (await read_stored_custom_style_records()).map((record) =>
    Object.fromEntries(Object.entries(record).filter(([field]) => field !== "image_blob")),
  );
}

// What the app hands to the store is read at the call of `put`, which still calls through: there the emblem is a Blob, and in the store it no longer is one.
function watch_puts_into_custom_styles(): () => Array<Record<string, unknown>> {
  const put = vi.spyOn(IDBObjectStore.prototype, "put");
  return () =>
    put.mock.calls
      .filter((_call, call_index) => (put.mock.contexts[call_index] as IDBObjectStore).name === custom_styles_store_name)
      .map(([value]) => value as Record<string, unknown>);
}

// The cache tells its listeners after the store has taken a write, so a change is complete once a listener hears it.
async function await_the_cache_change_made_by(change: () => Promise<void>): Promise<void> {
  let heard_a_change = false;
  const unsubscribe = subscribe_custom_styles(() => {
    heard_a_change = true;
  });
  try {
    await change();
    await vi.waitFor(() => expect(heard_a_change, "The cache of custom styles did not change.").toBe(true));
  } finally {
    unsubscribe();
  }
}

function mount_world_for_style(entry: Awaited<ReturnType<typeof save_style>>): Mounted_world {
  return mount_cloud_world(entry.world_id as Cloud_world_id, {
    overrides: entry.settings as Record<string, unknown>,
    style_context: { origin: "custom", style_id: entry.style_id },
  });
}

// A world the shelf started: the test has to dispose of it, as it does of the worlds it mounts itself.
function mount_started_world(world_id: Cloud_world_id, world: Cloud_world): Mounted_world {
  document.body.append(world.element);
  const shadow_root = world.element.shadowRoot;
  if (shadow_root === null) throw new Error(`${world_id} has no shadow root.`);
  const mounted: Mounted_world = { world_id, world, shadow_root };
  mounted_worlds.push(mounted);
  return mounted;
}

// A panel edit: the cloud count goes to the top of its slider, the way the Clouds panel takes it. Returns the count set.
function raise_the_cloud_count_in_the_panel(mounted: Mounted_world): number {
  const row = control_rows_of(panel_of(mounted, "clouds")).find(
    (candidate) => candidate.querySelector(".world-panel__label")?.textContent === "Cloud count",
  );
  if (row === undefined) throw new Error(`The Clouds panel of ${mounted.world_id} has no Cloud count control.`);
  const slider = must_find<HTMLInputElement>(row, "input");
  const raised_count = Number(slider.max);
  slider.value = String(raised_count);
  slider.dispatchEvent(new Event("input", { bubbles: true }));
  return raised_count;
}

function the_open_dialog_of(mounted: Mounted_world): HTMLDialogElement {
  return must_find<HTMLDialogElement>(mounted.shadow_root, "dialog.custom-style-dialog");
}

function type_name(dialog: HTMLElement, name: string): void {
  const name_input = must_find<HTMLInputElement>(dialog, ".custom-style-dialog__name");
  name_input.value = name;
  name_input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_hotkey_key(dialog: HTMLElement, key: string): void {
  press_key(key, must_find(dialog, ".custom-style-dialog__hotkey"));
}

async function save_through_the_open_dialog(mounted: Mounted_world, parts: { name?: string; hotkey_key?: string } = {}): Promise<void> {
  const dialog = the_open_dialog_of(mounted);
  if (parts.name !== undefined) type_name(dialog, parts.name);
  if (parts.hotkey_key !== undefined) press_hotkey_key(dialog, parts.hotkey_key);
  find_button(dialog, "Save").click();
  await vi.waitFor(() => expect(dialog_is_open(mounted)).toBe(false));
}

// The world has adopted the style once Update shows, which is the last thing the world does after New.
async function save_new_style_through_the_world(mounted: Mounted_world, display_name: string): Promise<void> {
  open_actions_button(mounted, "New").click();
  await save_through_the_open_dialog(mounted, { name: display_name });
  await vi.waitFor(() => expect(open_actions_button(mounted, "Update").hidden).toBe(false));
}

function build_shelf_in_the_document(on_choose: (visual: Thinking_visual) => void): HTMLDivElement {
  const shelf = build_thinking_visual_shelf(on_choose);
  document.body.append(shelf);
  return shelf;
}

function custom_buttons_of(shelf: HTMLElement): HTMLButtonElement[] {
  return Array.from(shelf.querySelectorAll<HTMLButtonElement>(".thinking-visual-shelf__band--custom .thinking-visual-shelf__button"));
}

function captions_of_custom_buttons(shelf: HTMLElement): string[] {
  return custom_buttons_of(shelf).map((button) => must_find(button, ".thinking-visual-shelf__caption").textContent ?? "");
}

function click_custom_button(shelf: HTMLElement, caption: string): void {
  const index = captions_of_custom_buttons(shelf).indexOf(caption);
  if (index < 0) throw new Error(`No custom button is captioned ${caption}.`);
  custom_buttons_of(shelf)[index].click();
}

// The dialog is opened and answered in the same turn, so the promise it returns is the outcome of that answer.
function outcome_of_the_dialog(mode: "create" | "edit", answer: (dialog: HTMLDialogElement) => void): Promise<Custom_style_dialog_result> {
  const host = document.body.appendChild(document.createElement("div"));
  const outcome = open_custom_style_dialog({
    host,
    world_id: "clouds_in_the_sky",
    settings: default_clouds_in_the_sky_settings(),
    mode,
    initial_display_name: mode === "edit" ? "Dusk" : undefined,
    initial_hotkey: mode === "edit" ? "q" : undefined,
    hotkey_owners: new Map(),
  });
  answer(must_find<HTMLDialogElement>(host, "dialog"));
  return outcome;
}

// `begin_save_new` and `begin_edit` open their dialog before they first wait, so it is in the host when they return their promise.
async function begin_and_answer_the_dialog<Outcome>(
  begin: (host: HTMLElement) => Promise<Outcome>,
  answer: (dialog: HTMLDialogElement) => void,
): Promise<Outcome> {
  const host = document.body.appendChild(document.createElement("div"));
  const outcome = begin(host);
  answer(must_find<HTMLDialogElement>(host, "dialog"));
  return outcome;
}

describe("Custom styles", () => {
  test("A custom style record holds `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`.", async () => {
    const settings = { ...default_clouds_in_the_sky_settings(), target_cloud_count: 11 };
    const shared_parts = {
      world_id: "clouds_in_the_sky",
      created_at: created_long_ago,
      image_blob: new Blob(["the emblem of Dawn"], { type: "image/webp" }),
      settings,
    };
    await put_custom_style(build_custom_style_record({ ...shared_parts, style_id: "dawn_with_a_hotkey", display_name: "Dawn", hotkey: "q" }));
    await put_custom_style(build_custom_style_record({ ...shared_parts, style_id: "dusk_without_a_hotkey", display_name: "Dusk", hotkey: undefined }));
    const stored = await read_stored_custom_style_records();
    const fields_of_the_style_named = (display_name: string) =>
      Object.keys(stored.find((record) => record.display_name === display_name) ?? {}).sort();

    expect({
      fields_of_the_style_with_a_hotkey: fields_of_the_style_named("Dawn"),
      fields_of_the_style_without_one: fields_of_the_style_named("Dusk"),
      style_with_a_hotkey_but_for_its_emblem: (await read_stored_styles_without_emblems()).find((record) => record.display_name === "Dawn"),
    }).toEqual({
      fields_of_the_style_with_a_hotkey: ["created_at", "display_name", "hotkey", "image_blob", "settings", "style_id", "world_id"],
      fields_of_the_style_without_one: ["created_at", "display_name", "image_blob", "settings", "style_id", "world_id"],
      style_with_a_hotkey_but_for_its_emblem: {
        style_id: "dawn_with_a_hotkey",
        world_id: "clouds_in_the_sky",
        display_name: "Dawn",
        hotkey: "q",
        created_at: created_long_ago,
        settings,
      },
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
    await load_custom_styles();
    const stored_after_boot = await stored_custom_style_count();
    await save_style({ display_name: "Mine" });

    expect(stored_after_boot).toBe(0);
    expect(await stored_custom_style_count()).toBe(1);
  });

  // The world is part of the compared value, so that a failure names the world that broke.
  test.each(cloud_world_ids)("The shelf re-renders when the set changes.", async (world_id) => {
    const worlds_started: Mounted_world[] = [];
    const shelf = build_shelf_in_the_document((visual) => {
      worlds_started.push(mount_started_world(world_id, visual.create(build_thinking_visual_context()) as unknown as Cloud_world));
    });
    const captions: Record<string, string[]> = { at_the_start: captions_of_custom_buttons(shelf) };
    const dawn = await save_style({ world_id, display_name: "Dawn", settings: default_settings_of(world_id) });
    const dusk = await save_style({ world_id, display_name: "Dusk", settings: default_settings_of(world_id) });
    captions.after_saving_two_styles = captions_of_custom_buttons(shelf);
    await update_custom_style(dusk.style_id, {
      display_name: "Dusk at sea",
      hotkey: undefined,
      settings: { ...default_settings_of(world_id), target_cloud_count: 17 },
      image_blob: make_emblem_blob(),
    });
    captions.after_renaming_the_second = captions_of_custom_buttons(shelf);
    click_custom_button(shelf, "Dusk at sea");
    const stored_dusk = (await read_stored_custom_style_records()).find((record) => record.style_id === dusk.style_id);
    await delete_custom_style(dawn.style_id);
    captions.after_deleting_the_first = captions_of_custom_buttons(shelf);
    await delete_custom_style(dusk.style_id);
    captions.after_deleting_both = captions_of_custom_buttons(shelf);

    expect({
      world_id,
      captions,
      cloud_count_stored: (stored_dusk?.settings as { target_cloud_count?: number } | undefined)?.target_cloud_count,
      worlds_started: worlds_started.length,
      settings_of_the_world_started: worlds_started[0]?.world.read_settings(),
    }).toEqual({
      world_id,
      captions: {
        at_the_start: [],
        after_saving_two_styles: ["Dawn", "Dusk"],
        after_renaming_the_second: ["Dawn", "Dusk at sea"],
        after_deleting_the_first: ["Dusk at sea"],
        after_deleting_both: [],
      },
      cloud_count_stored: 17,
      worlds_started: 1,
      settings_of_the_world_started: stored_dusk?.settings,
    });
  });

  test("The dialog reports its outcome.", async () => {
    const emblems = capture_emblems();
    fake_the_timeouts();
    const saved = await outcome_of_the_dialog("create", (dialog) => {
      type_name(dialog, "  Evening  ");
      press_hotkey_key(dialog, "Q");
      find_button(dialog, "Save").click();
    });
    const deleted = await outcome_of_the_dialog("edit", (dialog) => {
      const delete_button = find_button(dialog, "Delete");
      click_with_count(delete_button, 1);
      vi.advanceTimersByTime(delete_quiet_milliseconds);
      click_with_count(delete_button, 1);
    });
    const cancelled = await outcome_of_the_dialog("create", (dialog) => find_button(dialog, "Cancel").click());

    expect({
      saved: saved.action === "save" ? { ...saved, image_blob: await saved.image_blob.text() } : saved,
      deleted,
      cancelled,
    }).toEqual({
      saved: { action: "save", display_name: "Evening", hotkey: "q", image_blob: await emblems[0]?.text() },
      deleted: { action: "delete" },
      cancelled: { action: "cancel" },
    });
  });

  test("Persistence is the caller's.", async () => {
    capture_emblems();
    const dusk = await save_style_long_ago({ world_id: "clouds_in_the_sky", display_name: "Dusk", hotkey: "q" });
    const dusk_as_stored = await read_stored_styles_without_emblems();
    const settings_after_a_panel_edit = { ...default_clouds_in_the_sky_settings(), target_cloud_count: 20 };
    const puts = watch_puts_into_custom_styles();

    const new_then_cancel = await begin_and_answer_the_dialog(
      (host) => begin_save_new(host, "clouds_in_the_sky", settings_after_a_panel_edit),
      (dialog) => {
        type_name(dialog, "Never saved");
        find_button(dialog, "Cancel").click();
      },
    );
    const update_then_cancel = await begin_and_answer_the_dialog(
      (host) => begin_edit(host, dusk.style_id, "clouds_in_the_sky", settings_after_a_panel_edit),
      (dialog) => {
        type_name(dialog, "Renamed, never saved");
        find_button(dialog, "Cancel").click();
      },
    );
    const stored_after_the_two_cancels = await read_stored_styles_without_emblems();
    const puts_after_the_two_cancels = puts().length;
    await begin_and_answer_the_dialog(
      (host) => begin_save_new(host, "clouds_in_the_sky", settings_after_a_panel_edit),
      (dialog) => {
        type_name(dialog, "  Evening  ");
        press_hotkey_key(dialog, "R");
        find_button(dialog, "Save").click();
      },
    );
    const evening_as_stored = (await read_stored_styles_without_emblems()).filter((record) => record.style_id !== dusk.style_id);

    expect({
      new_then_cancel,
      update_then_cancel,
      stored_after_the_two_cancels,
      puts_after_the_two_cancels,
      evening_as_stored,
    }).toEqual({
      new_then_cancel: { kind: "cancelled" },
      update_then_cancel: { kind: "cancelled" },
      stored_after_the_two_cancels: dusk_as_stored,
      puts_after_the_two_cancels: 0,
      evening_as_stored: [
        {
          style_id: expect.any(String),
          world_id: "clouds_in_the_sky",
          display_name: "Evening",
          hotkey: "r",
          created_at: expect.any(String),
          settings: settings_after_a_panel_edit,
        },
      ],
    });
  });

  test("Delete takes two clicks with a quiet second between them: a double-click turns it into Confirm delete and deletes nothing.", async () => {
    fake_the_timeouts();
    const update_dialog = await open_the_update_dialog();
    double_click(update_dialog.delete_button);

    expect({
      after_the_double_click: delete_and_save_state(update_dialog),
      dialog_open: dialog_is_open(update_dialog.mounted),
      stored_styles: await stored_custom_style_count(),
    }).toEqual({
      after_the_double_click: { delete_caption: "Confirm delete", delete_confirming: "true", save_glows: true },
      dialog_open: true,
      stored_styles: 1,
    });
  });

  test("The first click turns Delete into Confirm delete, and every click in the next second is ignored.", async () => {
    fake_the_timeouts();
    const update_dialog = await open_the_update_dialog();
    click_with_count(update_dialog.delete_button, 1);
    click_with_count(update_dialog.delete_button, 0);
    const after_a_click_counted_0_at_once = delete_and_save_state(update_dialog);
    vi.advanceTimersByTime(delete_quiet_milliseconds - 1);
    click_with_count(update_dialog.delete_button, 1);
    const after_a_click_counted_1_in_the_last_millisecond = delete_and_save_state(update_dialog);

    expect({
      after_a_click_counted_0_at_once,
      after_a_click_counted_1_in_the_last_millisecond,
      dialog_open: dialog_is_open(update_dialog.mounted),
      stored_styles: await stored_custom_style_count(),
    }).toEqual({
      after_a_click_counted_0_at_once: { delete_caption: "Confirm delete", delete_confirming: "true", save_glows: true },
      after_a_click_counted_1_in_the_last_millisecond: { delete_caption: "Confirm delete", delete_confirming: "true", save_glows: true },
      dialog_open: true,
      stored_styles: 1,
    });
  });

  // The moment is part of the compared value, so that a failure names the moment that broke.
  test.each([delete_quiet_milliseconds, delete_arming_window_milliseconds - 1])(
    "A click after the quiet second deletes the style.",
    async (milliseconds_after_the_first_click) => {
      fake_the_timeouts();
      const update_dialog = await open_the_update_dialog();
      click_with_count(update_dialog.delete_button, 1);
      vi.advanceTimersByTime(milliseconds_after_the_first_click);
      click_with_count(update_dialog.delete_button, 1);

      await vi.waitFor(async () =>
        expect({
          milliseconds_after_the_first_click,
          dialog_open: dialog_is_open(update_dialog.mounted),
          stored_styles: await stored_custom_style_count(),
        }).toEqual({ milliseconds_after_the_first_click, dialog_open: false, stored_styles: 0 }),
      );
    },
  );

  test("Save glows in the quiet second and not after it.", async () => {
    fake_the_timeouts();
    const update_dialog = await open_the_update_dialog();
    const save_glows = (): boolean => delete_and_save_state(update_dialog).save_glows;
    const before_the_first_click = save_glows();
    click_with_count(update_dialog.delete_button, 1);
    const right_after_the_first_click = save_glows();
    vi.advanceTimersByTime(delete_quiet_milliseconds - 1);
    const in_the_last_millisecond_of_the_second = save_glows();
    vi.advanceTimersByTime(1);

    expect({
      before_the_first_click,
      right_after_the_first_click,
      in_the_last_millisecond_of_the_second,
      after_the_second: save_glows(),
    }).toEqual({
      before_the_first_click: false,
      right_after_the_first_click: true,
      in_the_last_millisecond_of_the_second: true,
      after_the_second: false,
    });
  });

  test("Without a click after the quiet second, Confirm delete turns back into Delete five seconds after the first click, and the next click turns it into Confirm delete again.", async () => {
    fake_the_timeouts();
    const update_dialog = await open_the_update_dialog();
    click_with_count(update_dialog.delete_button, 1);
    vi.advanceTimersByTime(delete_arming_window_milliseconds - 1);
    const in_the_last_millisecond = delete_and_save_state(update_dialog);
    vi.advanceTimersByTime(1);
    const after_five_seconds = delete_and_save_state(update_dialog);
    click_with_count(update_dialog.delete_button, 1);

    expect({
      in_the_last_millisecond,
      after_five_seconds,
      after_the_next_click: delete_and_save_state(update_dialog),
      dialog_open: dialog_is_open(update_dialog.mounted),
      stored_styles: await stored_custom_style_count(),
    }).toEqual({
      in_the_last_millisecond: { delete_caption: "Confirm delete", delete_confirming: "true", save_glows: false },
      after_five_seconds: { delete_caption: "Delete", delete_confirming: "false", save_glows: false },
      after_the_next_click: { delete_caption: "Confirm delete", delete_confirming: "true", save_glows: true },
      dialog_open: true,
      stored_styles: 1,
    });
  });

  // The way is part of the compared value, so that a failure names the way that broke.
  test.each(ways_to_cancel)(
    "Cancel, Escape and a backdrop click cancel while Delete reads Confirm delete, and nothing changes five seconds after the first click.",
    async ({ way, cancel }) => {
      fake_the_timeouts();
      const update_dialog = await open_the_update_dialog();
      const timers_added = count_timers_added_from_now();
      click_with_count(update_dialog.delete_button, 1);
      const delete_holds_timers_while_armed = timers_added() > 0;
      cancel(update_dialog.dialog);
      const timers_left_after_cancelling = timers_added();
      const right_after_cancelling = delete_and_save_state(update_dialog);
      vi.advanceTimersByTime(delete_arming_window_milliseconds);

      expect({
        way,
        delete_holds_timers_while_armed,
        timers_left_after_cancelling,
        five_seconds_after_the_first_click: delete_and_save_state(update_dialog),
        dialog_open: dialog_is_open(update_dialog.mounted),
        stored_styles: await stored_custom_style_count(),
      }).toEqual({
        way,
        delete_holds_timers_while_armed: true,
        timers_left_after_cancelling: 0,
        five_seconds_after_the_first_click: right_after_cancelling,
        dialog_open: false,
        stored_styles: 1,
      });
    },
  );

  // The way is part of the compared value, so that a failure names the way that broke.
  test.each(ways_to_turn_confirm_delete_back)(
    "Reroll, a change of the display name and a change of the shelf hotkey each turn Confirm delete back into Delete, and Save stops glowing.",
    async ({ way, act }) => {
      fake_the_timeouts();
      const update_dialog = await open_the_update_dialog();
      const timers_added = count_timers_added_from_now();
      click_with_count(update_dialog.delete_button, 1);
      const after_the_first_click = delete_and_save_state(update_dialog);
      act(update_dialog.dialog);
      const turned_back = delete_and_save_state(update_dialog);
      const timers_left_after_turning_back = timers_added();
      vi.advanceTimersByTime(delete_quiet_milliseconds);
      click_with_count(update_dialog.delete_button, 1);

      expect({
        way,
        after_the_first_click,
        turned_back,
        timers_left_after_turning_back,
        after_the_next_click: delete_and_save_state(update_dialog),
        dialog_open: dialog_is_open(update_dialog.mounted),
        stored_styles: await stored_custom_style_count(),
      }).toEqual({
        way,
        after_the_first_click: { delete_caption: "Confirm delete", delete_confirming: "true", save_glows: true },
        turned_back: { delete_caption: "Delete", delete_confirming: "false", save_glows: false },
        timers_left_after_turning_back: 0,
        after_the_next_click: { delete_caption: "Confirm delete", delete_confirming: "true", save_glows: true },
        dialog_open: true,
        stored_styles: 1,
      });
    },
  );

  test("A world runs under a style context, shipped or a custom style's id.", async () => {
    await save_style({ display_name: "Dawn" });
    const dusk = await save_style({ display_name: "Dusk" });
    const dusk_world = mount_world_for_saved_style(dusk);
    press_key("c");
    open_actions_button(dusk_world, "Update").click();
    const name_input = must_find<HTMLInputElement>(dusk_world.shadow_root, ".custom-style-dialog__name");

    expect(name_input.value).toBe("Dusk");
    find_button(dusk_world.shadow_root, "Cancel").click();
    await let_pending_work_finish();
  });

  // The world is part of the compared value, so that a failure names the world that broke.
  test.each(cloud_world_ids)("New saves the current settings as a new style, and the world adopts it.", async (world_id) => {
    capture_emblems();
    const dawn = await save_style_long_ago({ world_id, display_name: "Dawn" });
    const mounted = mount_cloud_world(world_id);
    press_key("c");
    await save_new_style_through_the_world(mounted, "Evening");
    const stored_after_new = await read_stored_styles_without_emblems();
    const evening_as_new_saved_it = stored_after_new.find((record) => record.display_name === "Evening");
    const puts = watch_puts_into_custom_styles();
    open_actions_button(mounted, "Update").click();
    const name_the_dialog_opens_on = must_find<HTMLInputElement>(the_open_dialog_of(mounted), ".custom-style-dialog__name").value;
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(mounted, { name: "Evening twilight" }));
    const stored_after_update = await read_stored_styles_without_emblems();

    expect({
      world_id,
      name_the_dialog_opens_on,
      style_ids_written_by_the_update: puts().map((record) => record.style_id),
      stored_names_after_update: stored_after_update.map((record) => record.display_name).sort(),
      dawn_after_update: stored_after_update.find((record) => record.style_id === dawn.style_id),
      the_record_new_created_after_update: stored_after_update.find((record) => record.style_id === evening_as_new_saved_it?.style_id)?.display_name,
    }).toEqual({
      world_id,
      name_the_dialog_opens_on: "Evening",
      style_ids_written_by_the_update: [evening_as_new_saved_it?.style_id],
      stored_names_after_update: ["Dawn", "Evening twilight"],
      dawn_after_update: stored_after_new.find((record) => record.style_id === dawn.style_id),
      the_record_new_created_after_update: "Evening twilight",
    });
  });

  // The scenario is part of the compared value, so that a failure names the scenario that broke.
  test.each([
    { scenario: "a new name and a new hotkey key", name: "Dusk at sea", hotkey_key: "R", saved_name: "Dusk at sea", saved_hotkey: "r" },
    { scenario: "the name and the hotkey untouched", name: undefined, hotkey_key: undefined, saved_name: "Dusk", saved_hotkey: "q" },
  ])("Update saves the name, the hotkey, the current settings and a fresh emblem.", async ({ scenario, name, hotkey_key, saved_name, saved_hotkey }) => {
    const emblems = capture_emblems();
    const dusk = await save_style_long_ago({ world_id: "clouds_in_the_sky", display_name: "Dusk", hotkey: "q" });
    const mounted = mount_world_for_style(dusk);
    press_key("c");
    const raised_count = raise_the_cloud_count_in_the_panel(mounted);
    open_actions_button(mounted, "Update").click();
    const puts = watch_puts_into_custom_styles();
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(mounted, { name, hotkey_key }));

    expect({
      scenario,
      stored: await read_stored_styles_without_emblems(),
      emblems_written_were_the_one_just_captured: puts().map((record) => record.image_blob === emblems[0]),
    }).toEqual({
      scenario,
      stored: [
        {
          style_id: dusk.style_id,
          world_id: "clouds_in_the_sky",
          display_name: saved_name,
          hotkey: saved_hotkey,
          created_at: created_long_ago,
          settings: { ...default_clouds_in_the_sky_settings(), target_cloud_count: raised_count },
        },
      ],
      emblems_written_were_the_one_just_captured: [true],
    });
  });
});

describe("The performance hint and the WebGL notice", () => {
  // The state is part of the compared value, so that a failure names the state that broke.
  test.each(["unavailable", "lost"] as const)(
    "When the renderer fires the context state unavailable or lost, the WebGL world answers with a quiet notice card at the top of the sky",
    (state) => {
      if (state === "lost") {
        stub_canvas_get_context((request) => (request.context_identifier === "webgl" ? create_fake_WebGL_context() : null));
      }
      const mounted = mount_cloud_world("fractal_clouds_WebGL");
      if (state === "lost") {
        must_find(mounted.shadow_root, "canvas.fractal-clouds__canvas").dispatchEvent(
          new Event("webglcontextlost", { cancelable: true }),
        );
      }
      start_worlds([mounted], frames_past_ramp_up);
      const notice = must_find(mounted.shadow_root, ".fractal-clouds__context-notice");

      expect({
        state,
        notice_hidden: notice.hidden,
        notice_text: notice.textContent,
        logged: visual_notice_log.entries,
        sky_phase: mounted.world.element.dataset.phase,
      }).toEqual({
        state,
        notice_hidden: false,
        notice_text: expect.stringMatching(/./),
        logged: [{ world_id: "fractal_clouds_WebGL", detail: notice.textContent }],
        sky_phase: "running",
      });
    },
  );
});
