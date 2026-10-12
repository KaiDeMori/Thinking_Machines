import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { all_custom_styles, load_custom_styles, save_new_custom_style } from "@src/thinking_visuals/custom_styles";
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

async function forget_all_custom_styles(): Promise<void> {
  (globalThis as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
  await load_custom_styles();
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

async function run_in_each_cloud_world_async<Result extends object>(
  scenario: (world: Cloud_world, world_id: string) => Promise<Result>,
): Promise<Array<{ world_id: string } & Result>> {
  const results: Array<{ world_id: string } & Result> = [];
  for (const kind of cloud_world_kinds) {
    await forget_all_custom_styles();
    const world = mount_cloud_world(kind);
    results.push({ world_id: kind.world_id, ...(await scenario(world, kind.world_id)) });
    world.dispose();
  }
  return results;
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
  test("New saves the current Settings as a new custom style.", async () => {
    capture_emblems();
    const saved = await run_in_each_cloud_world_async(async (world, world_id) => {
      press_key("m");
      press_key("c");
      const cloud_count = number_input_for(world, world_id, "target_cloud_count");
      set_slider(cloud_count, Number(cloud_count.max));
      click_panel_button(world, "actions", "New");
      await save_through_the_open_dialog(world, { name: "Evening" });
      await vi.waitFor(() => expect(all_custom_styles()).toHaveLength(1));
      const [style] = all_custom_styles();
      return {
        saved_styles: all_custom_styles().length,
        saved_for_this_world: style.world_id === world_id,
        saved_name: style.display_name,
        saved_settings_are_the_current_settings: JSON.stringify(style.settings) === JSON.stringify(world.read_settings()),
        saved_count_is_the_edited_count: (style.settings as { target_cloud_count: number }).target_cloud_count === Number(cloud_count.max),
      };
    });
    expect(saved).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        saved_styles: 1,
        saved_for_this_world: true,
        saved_name: "Evening",
        saved_settings_are_the_current_settings: true,
        saved_count_is_the_edited_count: true,
      })),
    );
  });

  test("Update shows while the world runs a custom style it was started from.", async () => {
    const shown = await run_in_each_cloud_world_async(async (shipped_world, world_id) => {
      const from_a_shipped_style = panel_button(shipped_world, "actions", "Update").hidden;
      const custom_world = await start_world_from_a_custom_style(world_id, "Evening");
      const from_a_custom_style = panel_button(custom_world, "actions", "Update").hidden;
      custom_world.dispose();
      return { update_hidden_from_a_shipped_style: from_a_shipped_style, update_hidden_from_a_custom_style: from_a_custom_style };
    });
    expect(shown).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        update_hidden_from_a_shipped_style: true,
        update_hidden_from_a_custom_style: false,
      })),
    );
  });

  test("Update shows while the world runs a custom style New has just saved.", async () => {
    capture_emblems();
    const shown = await run_in_each_cloud_world_async(async (world) => {
      press_key("m");
      const update_button = panel_button(world, "actions", "Update");
      const hidden_before_new = update_button.hidden;
      click_panel_button(world, "actions", "New");
      await save_through_the_open_dialog(world, { name: "Evening" });
      await vi.waitFor(() => expect(update_button.hidden).toBe(false));
      return { update_hidden_before_new: hidden_before_new, update_hidden_after_new: update_button.hidden };
    });
    expect(shown).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, update_hidden_before_new: true, update_hidden_after_new: false })),
    );
  });

  test("Update saves the changes to the custom style the world runs.", async () => {
    capture_emblems();
    const updated = await run_in_each_cloud_world_async(async (shipped_world, world_id) => {
      shipped_world.dispose();
      const world = await start_world_from_a_custom_style(world_id, "Evening");
      press_key("m");
      press_key("c");
      const [style_before] = all_custom_styles();
      const cloud_count = number_input_for(world, world_id, "target_cloud_count");
      set_slider(cloud_count, Number(cloud_count.max));
      click_panel_button(world, "actions", "Update");
      await save_through_the_open_dialog(world, {});
      await vi.waitFor(() => expect((all_custom_styles()[0].settings as { target_cloud_count: number }).target_cloud_count).toBe(Number(cloud_count.max)));
      const [style_after] = all_custom_styles();
      world.dispose();
      return {
        styles: all_custom_styles().length,
        same_style: style_after.style_id === style_before.style_id,
        saved_settings_are_the_current_settings: JSON.stringify(style_after.settings) === JSON.stringify(world.read_settings()),
        settings_changed: JSON.stringify(style_after.settings) !== JSON.stringify(style_before.settings),
      };
    });
    expect(updated).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        styles: 1,
        same_style: true,
        saved_settings_are_the_current_settings: true,
        settings_changed: true,
      })),
    );
  });

  test("When the dialog of Update deletes the style, Update hides again.", async () => {
    const hidden = await run_in_each_cloud_world_async(async (shipped_world, world_id) => {
      shipped_world.dispose();
      const world = await start_world_from_a_custom_style(world_id, "Evening");
      const update_button = panel_button(world, "actions", "Update");
      const hidden_before = update_button.hidden;
      click_panel_button(world, "actions", "Update");
      const delete_button = dialog_part<HTMLButtonElement>(dialog_of(world)!, "delete");
      delete_button.click();
      delete_button.click();
      await vi.waitFor(() => expect(update_button.hidden).toBe(true));
      world.dispose();
      return { update_hidden_before: hidden_before, update_hidden_after: update_button.hidden, styles_left: all_custom_styles().length };
    });
    expect(hidden).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, update_hidden_before: false, update_hidden_after: true, styles_left: 0 })),
    );
  });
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

  test("The dialog opened by Update deletes the style.", async () => {
    const { world, dialog } = await open_the_update_dialog("Evening");
    const delete_button = dialog_part<HTMLButtonElement>(dialog, "delete");
    delete_button.click();
    const asks_for_confirmation = delete_button.dataset.confirming === "true";
    const styles_while_confirming = all_custom_styles().length;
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
