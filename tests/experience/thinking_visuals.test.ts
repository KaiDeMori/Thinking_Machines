import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import {
  all_custom_styles,
  load_custom_styles,
  save_new_custom_style,
  subscribe as subscribe_custom_styles,
} from "@src/thinking_visuals/custom_styles";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { fractal_clouds_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_controls";
import { fractal_clouds_WebGL_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_WebGL_controls";
import { build_thinking_visual_context } from "@src/thinking_visuals/thinking_visual_content";
import { build_thinking_visual_shelf } from "@src/thinking_visuals/thinking_visual_shelf";
import { create_blank_screen } from "@src/thinking_visuals/visuals/blank_screen";
import {
  create_clouds_in_the_sky,
  default_clouds_in_the_sky_settings,
} from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import { create_fractal_clouds, default_fractal_clouds_settings } from "@src/thinking_visuals/visuals/fractal_clouds";
import {
  create_fractal_clouds_WebGL,
  default_fractal_clouds_WebGL_settings,
} from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";
import { begin_save_new, type Style_context } from "@src/thinking_visuals/custom_style_controller";
import type { Thinking_visual } from "@src/thinking_visuals/thinking_visual";

const running_visuals: Array<{ dispose(): void }> = [];

function track<Visual extends { dispose(): void }>(visual: Visual): Visual {
  running_visuals.push(visual);
  return visual;
}

beforeEach(async () => {
  localStorage.clear();
  (globalThis as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
  await load_custom_styles();
});

afterEach(() => {
  for (const visual of running_visuals.splice(0)) visual.dispose();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

interface Cloud_world {
  readonly element: HTMLElement;
  start(): void;
  finish(): void;
  dispose(): void;
  set_time_scale(factor: number): void;
  read_settings(): object;
  read_scene_state(): string;
  read_open_panels(): string[];
}

const world_seed = 20260101;

const cloud_world_kinds: ReadonlyArray<{ world_id: string; create(style_context?: Style_context): Cloud_world }> = [
  {
    world_id: "clouds_in_the_sky",
    create: (style_context) => create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), world_seed, style_context),
  },
  {
    world_id: "fractal_clouds",
    create: (style_context) => create_fractal_clouds(default_fractal_clouds_settings(), world_seed, style_context),
  },
  {
    world_id: "fractal_clouds_WebGL",
    create: (style_context) => create_fractal_clouds_WebGL(default_fractal_clouds_WebGL_settings(), world_seed, style_context),
  },
];

function mount_cloud_world(kind: (typeof cloud_world_kinds)[number], style_context?: Style_context): Cloud_world {
  const world = track(kind.create(style_context));
  document.body.append(world.element);
  return world;
}

// jsdom does not implement toBlob, and the callback of the missing method would never run.
function capture_emblems(): Array<{ canvas: HTMLCanvasElement; blob: Blob }> {
  const captures: Array<{ canvas: HTMLCanvasElement; blob: Blob }> = [];
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback: BlobCallback, type?: string) {
    const blob = new Blob([`emblem ${captures.length}`], { type: type ?? "image/png" });
    captures.push({ canvas: this, blob });
    callback(blob);
  });
  return captures;
}

function default_settings_of(world_id: string): object {
  switch (world_id) {
    case "fractal_clouds":
      return default_fractal_clouds_settings();
    case "fractal_clouds_WebGL":
      return default_fractal_clouds_WebGL_settings();
    default:
      return default_clouds_in_the_sky_settings();
  }
}

async function save_custom_style(parts: { world_id: string; display_name: string; hotkey?: string; settings?: object; image_blob?: Blob }): Promise<void> {
  await save_new_custom_style({
    world_id: parts.world_id,
    display_name: parts.display_name,
    hotkey: parts.hotkey,
    settings: parts.settings ?? default_settings_of(parts.world_id),
    image_blob: parts.image_blob ?? new Blob([parts.display_name], { type: "image/webp" }),
  });
}

function build_shelf(on_choose: (visual: Thinking_visual) => void = () => {}): HTMLDivElement {
  const shelf = build_thinking_visual_shelf(on_choose);
  document.body.append(shelf);
  return shelf;
}

function bottom_band_of(shelf: HTMLElement): HTMLElement | null {
  return shelf.querySelector<HTMLElement>(".thinking-visual-shelf__band--custom");
}

function buttons_in(container: ParentNode): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll<HTMLButtonElement>("button.thinking-visual-shelf__button"));
}

function caption_of(button: HTMLElement): string {
  const caption = button.querySelector(".thinking-visual-shelf__caption")!.cloneNode(true) as HTMLElement;
  caption.querySelector(".thinking-visual-shelf__hotkey-suffix")?.remove();
  return caption.textContent ?? "";
}

function open_save_dialog(
  options: { host?: HTMLElement; world_id?: string; settings?: object } = {},
): { dialog: HTMLDialogElement; outcome: ReturnType<typeof begin_save_new> } {
  const host = options.host ?? document.body.appendChild(document.createElement("div"));
  const world_id = options.world_id ?? "clouds_in_the_sky";
  const outcome = begin_save_new(host, world_id, options.settings ?? default_settings_of(world_id));
  return { dialog: host.querySelector<HTMLDialogElement>("dialog")!, outcome };
}

function dialog_part<Part extends HTMLElement>(dialog: HTMLElement, part: string): Part {
  return dialog.querySelector<Part>(`.custom-style-dialog__${part}`)!;
}

function type_name(dialog: HTMLElement, name: string): void {
  const name_input = dialog_part<HTMLInputElement>(dialog, "name");
  name_input.value = name;
  name_input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_hotkey_key(dialog: HTMLElement, key: string): void {
  dialog_part<HTMLInputElement>(dialog, "hotkey").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

// The quiet second of Delete, as `documentation/experience/cloud_worlds.md` states it: the dialog's module keeps its constant to itself.
const delete_quiet_milliseconds = 1000;

// Only setTimeout and clearTimeout are faked, the calls Delete's timers run on: fake-indexeddb keeps scheduling on the real setImmediate, and vi.waitFor polls on real timers, moving the fake clock on by its interval at each check.
function fake_the_timeouts(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

async function read_stored_style_records(): Promise<Array<Record<string, unknown>>> {
  const database = await open_personal_data_database();
  try {
    const store = database.transaction(custom_styles_store_name, "readonly").objectStore(custom_styles_store_name);
    return (await await_request(store.getAll())) as Array<Record<string, unknown>>;
  } finally {
    database.close();
  }
}

type Panel_name = "meadow" | "clouds" | "actions";

interface Roster_entry {
  kind: "number" | "checkbox" | "select" | "dual_range";
  label: string;
  panel: "meadow" | "clouds";
  friendly: boolean;
  field?: string;
  min_field?: string;
  max_field?: string;
  min?: number;
  max?: number;
  options?: readonly string[];
}

function roster_of(world_id: string): Roster_entry[] {
  const metrics = { base_cloud_width: 1, fastest_cloud_drift_pixels_per_second: 1 };
  switch (world_id) {
    case "fractal_clouds":
      return fractal_clouds_panel_controls(metrics);
    case "fractal_clouds_WebGL":
      return fractal_clouds_WebGL_panel_controls(metrics);
    default:
      return clouds_in_the_sky_panel_controls(metrics);
  }
}

function panel_of(world: Cloud_world, panel: Panel_name): HTMLElement {
  return world.element.shadowRoot!.querySelector<HTMLElement>(`.world-panel--${panel}`)!;
}

function press_key(key: string): void {
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

function rows_of(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(".world-panel__row, .world-panel__check"));
}

function label_of(row: HTMLElement): string {
  return row.querySelector(".world-panel__label")!.textContent ?? "";
}

function row_of(world: Cloud_world, entry: Roster_entry): HTMLElement {
  return rows_of(panel_of(world, entry.panel)).find((row) => label_of(row) === entry.label)!;
}

function number_input_for(world: Cloud_world, world_id: string, field: string): HTMLInputElement {
  const entry = roster_of(world_id).find((candidate) => candidate.field === field)!;
  return row_of(world, entry).querySelector<HTMLInputElement>("input")!;
}

function set_slider(input: HTMLInputElement, value: number): void {
  input.value = String(value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function click_panel_button(world: Cloud_world, panel: Panel_name, label_start: string): void {
  const button = Array.from(panel_of(world, panel).querySelectorAll("button")).find((candidate) => candidate.textContent?.startsWith(label_start));
  button!.click();
}

function panel_button(world: Cloud_world, panel: Panel_name, label_start: string): HTMLButtonElement {
  return Array.from(panel_of(world, panel).querySelectorAll("button")).find((candidate) => candidate.textContent?.startsWith(label_start))!;
}

function dialog_of(world: Cloud_world): HTMLDialogElement | null {
  return world.element.shadowRoot!.querySelector<HTMLDialogElement>("dialog.custom-style-dialog");
}

async function save_through_the_open_dialog(world: Cloud_world, parts: { name?: string; hotkey_key?: string }): Promise<void> {
  const dialog = dialog_of(world)!;
  if (parts.name !== undefined) type_name(dialog, parts.name);
  if (parts.hotkey_key !== undefined) press_hotkey_key(dialog, parts.hotkey_key);
  dialog_part<HTMLButtonElement>(dialog, "save").click();
  await vi.waitFor(() => expect(dialog_of(world)).toBeNull());
}

function start_world_from_the_shelf_button(display_name: string): Cloud_world {
  let chosen: Thinking_visual | undefined;
  const shelf = build_shelf((visual) => {
    chosen = visual;
  });
  buttons_in(bottom_band_of(shelf)!)
    .find((button) => caption_of(button) === display_name)!
    .click();
  const world = track(chosen!.create(build_thinking_visual_context()) as unknown as Cloud_world);
  document.body.append(world.element);
  return world;
}

async function start_world_from_a_custom_style(world_id: string, display_name: string, hotkey?: string): Promise<Cloud_world> {
  await save_custom_style({ world_id, display_name, hotkey });
  return start_world_from_the_shelf_button(display_name);
}

// A creation time far in the past, so that a style whose `created_at` moved shows at once, however fast the test runs.
const created_long_ago = "2020-02-03T04:05:06.789Z";

// Only Date is faked, for the one save: the style takes its `created_at` from the clock.
async function save_custom_style_long_ago(parts: { world_id: string; display_name: string; hotkey?: string }): Promise<void> {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(created_long_ago));
  try {
    await save_custom_style(parts);
  } finally {
    vi.useRealTimers();
  }
}

async function start_world_from_a_style_saved_long_ago(world_id: string, display_name: string, hotkey?: string): Promise<Cloud_world> {
  await save_custom_style_long_ago({ world_id, display_name, hotkey });
  return start_world_from_the_shelf_button(display_name);
}

// A Blob does not come back from the fake IndexedDB as a Blob: its structured clone is Node's, which turns the jsdom Blob into a plain object. So the store shows every field of a record but the content of its emblem.
async function read_stored_styles_without_emblems(): Promise<Array<Record<string, unknown>>> {
  return (await read_stored_style_records()).map((record) =>
    Object.fromEntries(Object.entries(record).filter(([field]) => field !== "image_blob")),
  );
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

describe("The worlds", () => {
  function mount_blank_screen() {
    const visual = track(create_blank_screen());
    document.body.append(visual.element);
    const veil = visual.element.querySelector<HTMLElement>(".blank-screen-veil")!;
    const color_control = visual.element.querySelector<HTMLElement>(".blank-screen-color-control")!;
    return { visual, veil, color_control };
  }

  test("The colour of `blank_screen` is stored as the preference `otis_dio_blank_screen_color`.", () => {
    const { visual } = mount_blank_screen();
    const input = visual.element.querySelector<HTMLInputElement>("input[type=color]")!;
    input.value = "#ff8800";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(localStorage.getItem("otis_dio_blank_screen_color")).toBe("#ff8800");
  });
});

describe("The visual shelf", () => {
  async function captions_of_custom_styles(styles: ReadonlyArray<{ display_name: string; hotkey?: string }>): Promise<HTMLButtonElement[]> {
    for (const style of styles) await save_custom_style({ world_id: "clouds_in_the_sky", ...style });
    return buttons_in(bottom_band_of(build_shelf())!);
  }

  test("Every caption part enters as text, never as markup.", async () => {
    const buttons = await captions_of_custom_styles([
      { display_name: "<i>Zen</i>", hotkey: "q" },
      { display_name: "<u>Sun</u>" },
      { display_name: "<b>x</b>", hotkey: "b" },
    ]);
    expect(
      buttons.map((button) => {
        const caption = button.querySelector(".thinking-visual-shelf__caption")!;
        return {
          shown_literally: caption_of(button),
          markup_elements: caption.querySelectorAll("*:not(.thinking-visual-shelf__hotkey):not(.thinking-visual-shelf__hotkey-suffix)").length,
        };
      }),
    ).toEqual([
      { shown_literally: "<i>Zen</i>", markup_elements: 0 },
      { shown_literally: "<u>Sun</u>", markup_elements: 0 },
      { shown_literally: "<b>x</b>", markup_elements: 0 },
    ]);
  });
});

describe("The panels", () => {
  test.each(cloud_world_kinds)(
    "In the cloud world $world_id, New saves the current Settings as a new custom style, Update shows while the world runs it, Update saves the changes to it, and when the dialog of Update deletes it, Update hides again.",
    async (kind) => {
      capture_emblems();
      let world = mount_cloud_world(kind);
      const update_is_hidden = () => panel_button(world, "actions", "Update").hidden;
      expect(update_is_hidden()).toBe(true);
      press_key("m");
      press_key("c");
      let cloud_count = number_input_for(world, kind.world_id, "target_cloud_count");
      set_slider(cloud_count, Number(cloud_count.max));
      click_panel_button(world, "actions", "New");
      await save_through_the_open_dialog(world, { name: "Evening" });
      await vi.waitFor(() => expect(update_is_hidden()).toBe(false));
      expect(world.read_settings()).toMatchObject({ target_cloud_count: Number(cloud_count.max) });
      expect(all_custom_styles()).toEqual([expect.objectContaining({ world_id: kind.world_id, display_name: "Evening", settings: world.read_settings() })]);
      const [{ style_id }] = all_custom_styles();

      world.dispose();
      world = start_world_from_the_shelf_button("Evening");
      expect(update_is_hidden()).toBe(false);
      press_key("m");
      press_key("c");
      cloud_count = number_input_for(world, kind.world_id, "target_cloud_count");
      set_slider(cloud_count, Number(cloud_count.min));
      click_panel_button(world, "actions", "Update");
      await save_through_the_open_dialog(world, {});
      await vi.waitFor(() => expect(all_custom_styles()).toEqual([expect.objectContaining({ style_id, settings: world.read_settings() })]));
      expect(world.read_settings()).toMatchObject({ target_cloud_count: Number(cloud_count.min) });

      click_panel_button(world, "actions", "Update");
      const delete_button = dialog_part<HTMLButtonElement>(dialog_of(world)!, "delete");
      fake_the_timeouts();
      delete_button.click();
      vi.advanceTimersByTime(delete_quiet_milliseconds);
      delete_button.click();
      await vi.waitFor(() => expect(update_is_hidden()).toBe(true));
      expect(all_custom_styles()).toHaveLength(0);
    },
  );
});

describe("Custom styles", () => {
  async function save_a_style_through_the_dialog(parts: { name: string; hotkey_key?: string; world_id?: string; settings?: object }) {
    const { dialog, outcome } = open_save_dialog({ world_id: parts.world_id, settings: parts.settings });
    type_name(dialog, parts.name);
    if (parts.hotkey_key !== undefined) press_hotkey_key(dialog, parts.hotkey_key);
    dialog_part<HTMLButtonElement>(dialog, "save").click();
    return outcome;
  }

  async function open_the_update_dialog(display_name: string, hotkey?: string) {
    const world = await start_world_from_a_custom_style("clouds_in_the_sky", display_name, hotkey);
    click_panel_button(world, "actions", "Update");
    return { world, dialog: dialog_of(world)! };
  }

  function shelf_in_the_document(): HTMLElement {
    return document.body.querySelector<HTMLElement>(".thinking-visual-shelf")!;
  }

  // The world is part of the compared value, so that a failure names the world that broke.
  test.each(cloud_world_kinds)("The custom style dialog saves a custom style.", async (kind) => {
    capture_emblems();
    const outcome_of_the_first_save = await save_a_style_through_the_dialog({ name: "Dawn", world_id: kind.world_id });
    const stored_after_the_first_save = await read_stored_styles_without_emblems();
    const cached_after_the_first_save = all_custom_styles().map((entry) => ({ style_id: entry.style_id, display_name: entry.display_name }));
    const dawn_as_stored = stored_after_the_first_save[0];

    const world = mount_cloud_world(kind);
    press_key("c");
    click_panel_button(world, "actions", "New");
    await save_through_the_open_dialog(world, { name: "Evening" });
    await vi.waitFor(() => expect(panel_button(world, "actions", "Update").hidden).toBe(false));
    const stored_after_new = await read_stored_styles_without_emblems();
    const evening_as_new_saved_it = stored_after_new.find((record) => record.display_name === "Evening");
    const cached_after_new = all_custom_styles().map((entry) => ({ style_id: entry.style_id, display_name: entry.display_name }));
    const cloud_count = number_input_for(world, kind.world_id, "target_cloud_count");
    set_slider(cloud_count, Number(cloud_count.max));
    click_panel_button(world, "actions", "Update");
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(world, {}));
    const stored_after_update = await read_stored_styles_without_emblems();

    expect({
      world_id: kind.world_id,
      outcome_of_the_first_save,
      stored_after_the_first_save: stored_after_the_first_save.map((record) => ({ style_id: record.style_id, display_name: record.display_name })),
      cached_after_the_first_save,
    }).toEqual({
      world_id: kind.world_id,
      outcome_of_the_first_save: { kind: "saved", style_id: dawn_as_stored?.style_id },
      stored_after_the_first_save: [{ style_id: dawn_as_stored?.style_id, display_name: "Dawn" }],
      cached_after_the_first_save: [{ style_id: dawn_as_stored?.style_id, display_name: "Dawn" }],
    });
    expect({
      world_id: kind.world_id,
      cached_after_new,
      names_stored_after_update: stored_after_update.map((record) => record.display_name).sort(),
      evening_after_update: stored_after_update.find((record) => record.style_id === evening_as_new_saved_it?.style_id),
      dawn_after_update: stored_after_update.find((record) => record.style_id === dawn_as_stored?.style_id),
    }).toEqual({
      world_id: kind.world_id,
      cached_after_new: [
        { style_id: dawn_as_stored?.style_id, display_name: "Dawn" },
        { style_id: evening_as_new_saved_it?.style_id, display_name: "Evening" },
      ],
      names_stored_after_update: ["Dawn", "Evening"],
      evening_after_update: {
        ...evening_as_new_saved_it,
        settings: { ...(evening_as_new_saved_it?.settings as object), target_cloud_count: Number(cloud_count.max) },
      },
      dawn_after_update: dawn_as_stored,
    });
  });

  test("The dialog opened by Update renames the style.", async () => {
    capture_emblems();
    const world = await start_world_from_a_style_saved_long_ago("clouds_in_the_sky", "Evening");
    const [evening_before] = await read_stored_styles_without_emblems();
    click_panel_button(world, "actions", "Update");
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(world, { name: "Night" }));

    expect({
      stored: (await read_stored_styles_without_emblems()).map(({ style_id, created_at, display_name }) => ({ style_id, created_at, display_name })),
      cached_names: all_custom_styles().map((entry) => entry.display_name),
    }).toEqual({
      stored: [{ style_id: evening_before.style_id, created_at: created_long_ago, display_name: "Night" }],
      cached_names: ["Night"],
    });
  });

  test("The dialog opened by Update changes the style's hotkey.", async () => {
    capture_emblems();
    const world = await start_world_from_a_style_saved_long_ago("clouds_in_the_sky", "Evening", "q");
    const hotkeys_in_the_store_and_the_cache = async () => ({
      stored: (await read_stored_styles_without_emblems()).map((record) => record.hotkey),
      cached: all_custom_styles().map((entry) => entry.hotkey),
    });
    click_panel_button(world, "actions", "Update");
    const hotkey_shown_at_first = dialog_part<HTMLInputElement>(dialog_of(world)!, "hotkey").value;
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(world, { hotkey_key: "R" }));
    const after_pressing_an_upper_case_key = await hotkeys_in_the_store_and_the_cache();
    click_panel_button(world, "actions", "Update");
    const hotkey_shown_the_second_time = dialog_part<HTMLInputElement>(dialog_of(world)!, "hotkey").value;
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(world, {}));

    expect({
      hotkey_shown_at_first,
      after_pressing_an_upper_case_key,
      hotkey_shown_the_second_time,
      after_saving_without_touching_the_field: await hotkeys_in_the_store_and_the_cache(),
    }).toEqual({
      hotkey_shown_at_first: "q",
      after_pressing_an_upper_case_key: { stored: ["r"], cached: ["r"] },
      hotkey_shown_the_second_time: "r",
      after_saving_without_touching_the_field: { stored: ["r"], cached: ["r"] },
    });
  });

  // The world is part of the compared value, so that a failure names the world that broke.
  test.each(cloud_world_kinds)("The dialog opened by Update saves the current Settings.", async (kind) => {
    capture_emblems();
    const world = await start_world_from_a_style_saved_long_ago(kind.world_id, "Evening");
    const [evening_before] = await read_stored_styles_without_emblems();
    press_key("c");
    const cloud_count = number_input_for(world, kind.world_id, "target_cloud_count");
    set_slider(cloud_count, Number(cloud_count.max));
    click_panel_button(world, "actions", "Update");
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(world, {}));
    const stored = await read_stored_styles_without_emblems();

    expect({
      world_id: kind.world_id,
      stored: stored.map(({ style_id, settings }) => ({ style_id, settings })),
      cloud_count_stored: (stored[0]?.settings as { target_cloud_count?: number } | undefined)?.target_cloud_count,
    }).toEqual({
      world_id: kind.world_id,
      stored: [{ style_id: evening_before.style_id, settings: world.read_settings() }],
      cloud_count_stored: Number(cloud_count.max),
    });
  });

  test("The dialog opened by Update deletes the style.", async () => {
    const { world, dialog } = await open_the_update_dialog("Evening");
    const delete_button = dialog_part<HTMLButtonElement>(dialog, "delete");
    fake_the_timeouts();
    delete_button.click();
    const asks_for_confirmation = delete_button.dataset.confirming === "true";
    const styles_while_confirming = all_custom_styles().length;
    vi.advanceTimersByTime(delete_quiet_milliseconds);
    delete_button.click();
    await vi.waitFor(() => expect(all_custom_styles()).toHaveLength(0));
    expect({
      asks_for_confirmation,
      styles_while_confirming,
      dialog_closed: dialog_of(world) === null,
      records_in_storage: (await read_stored_style_records()).length,
      bottom_band_on_the_shelf: bottom_band_of(shelf_in_the_document()),
    }).toEqual({ asks_for_confirmation: true, styles_while_confirming: 1, dialog_closed: true, records_in_storage: 0, bottom_band_on_the_shelf: null });
  });

  test("Custom styles are records in the IndexedDB store `custom_styles`.", async () => {
    capture_emblems();
    await save_a_style_through_the_dialog({ name: "Evening" });
    await vi.waitFor(async () => expect(await read_stored_style_records()).toHaveLength(1));
    const database = await open_personal_data_database();
    const store_names = Array.from(database.objectStoreNames);
    database.close();
    const [record] = await read_stored_style_records();
    expect({ store_exists: store_names.includes("custom_styles"), stored_name: record.display_name }).toEqual({
      store_exists: true,
      stored_name: "Evening",
    });
  });
});
