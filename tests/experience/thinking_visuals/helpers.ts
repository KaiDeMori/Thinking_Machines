import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { load_custom_styles } from "@src/thinking_visuals/custom_styles";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { fractal_clouds_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_controls";
import { fractal_clouds_WebGL_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_WebGL_controls";
import { build_thinking_visual_context } from "@src/thinking_visuals/thinking_visual_content";
import { build_thinking_visual_shelf } from "@src/thinking_visuals/thinking_visual_shelf";
import {
  create_clouds_in_the_sky,
  default_clouds_in_the_sky_settings,
} from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import { create_fractal_clouds, default_fractal_clouds_settings } from "@src/thinking_visuals/visuals/fractal_clouds";
import {
  create_fractal_clouds_WebGL,
  default_fractal_clouds_WebGL_settings,
} from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";
import type { Thinking_visual } from "@src/thinking_visuals/thinking_visual";

const running_visuals: Array<{ dispose(): void }> = [];

export function track<Visual extends { dispose(): void }>(visual: Visual): Visual {
  running_visuals.push(visual);
  return visual;
}

export async function prepare_a_fresh_browser(): Promise<void> {
  localStorage.clear();
  (globalThis as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
  await load_custom_styles();
}

export function clean_up_after_the_test(): void {
  for (const visual of running_visuals.splice(0)) visual.dispose();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
}

export interface Cloud_world {
  readonly element: HTMLElement;
  dispose(): void;
  read_settings(): object;
}

const world_seed = 20260101;

export const cloud_world_kinds: ReadonlyArray<{ world_id: string; create(): Cloud_world }> = [
  {
    world_id: "clouds_in_the_sky",
    create: () => create_clouds_in_the_sky(default_clouds_in_the_sky_settings(), world_seed),
  },
  {
    world_id: "fractal_clouds",
    create: () => create_fractal_clouds(default_fractal_clouds_settings(), world_seed),
  },
  {
    world_id: "fractal_clouds_WebGL",
    create: () => create_fractal_clouds_WebGL(default_fractal_clouds_WebGL_settings(), world_seed),
  },
];

export function mount_cloud_world(kind: (typeof cloud_world_kinds)[number]): Cloud_world {
  const world = track(kind.create());
  document.body.append(world.element);
  return world;
}

// jsdom does not implement toBlob, and the callback of the missing method would never run.
export function capture_emblems(): Array<{ canvas: HTMLCanvasElement; blob: Blob }> {
  const captures: Array<{ canvas: HTMLCanvasElement; blob: Blob }> = [];
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback: BlobCallback, type?: string) {
    const blob = new Blob([`emblem ${captures.length}`], { type: type ?? "image/png" });
    captures.push({ canvas: this, blob });
    callback(blob);
  });
  return captures;
}

function build_shelf(on_choose: (visual: Thinking_visual) => void): HTMLDivElement {
  const shelf = build_thinking_visual_shelf(on_choose);
  document.body.append(shelf);
  return shelf;
}

export function bottom_band_of(shelf: HTMLElement): HTMLElement | null {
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

export function dialog_part<Part extends HTMLElement>(dialog: HTMLElement, part: string): Part {
  return dialog.querySelector<Part>(`.custom-style-dialog__${part}`)!;
}

export function type_name(dialog: HTMLElement, name: string): void {
  const name_input = dialog_part<HTMLInputElement>(dialog, "name");
  name_input.value = name;
  name_input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_hotkey_key(dialog: HTMLElement, key: string): void {
  dialog_part<HTMLInputElement>(dialog, "hotkey").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

// The quiet second of Delete, as `documentation/experience/cloud_worlds.md` states it: the dialog's module keeps its constant to itself.
export const delete_quiet_milliseconds = 1000;

// Only setTimeout and clearTimeout are faked, the calls Delete's timers run on: fake-indexeddb keeps scheduling on the real setImmediate, and vi.waitFor polls on real timers, moving the fake clock on by its interval at each check.
export function fake_the_timeouts(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

type Panel_name = "meadow" | "clouds" | "actions";

interface Roster_entry {
  label: string;
  panel: "meadow" | "clouds";
  field?: string;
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

export function press_key(key: string): void {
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

export function number_input_for(world: Cloud_world, world_id: string, field: string): HTMLInputElement {
  const entry = roster_of(world_id).find((candidate) => candidate.field === field)!;
  return row_of(world, entry).querySelector<HTMLInputElement>("input")!;
}

export function set_slider(input: HTMLInputElement, value: number): void {
  input.value = String(value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

export function panel_button(world: Cloud_world, panel: Panel_name, label_start: string): HTMLButtonElement {
  return Array.from(panel_of(world, panel).querySelectorAll("button")).find((candidate) => candidate.textContent?.startsWith(label_start))!;
}

export function click_panel_button(world: Cloud_world, panel: Panel_name, label_start: string): void {
  panel_button(world, panel, label_start).click();
}

export function dialog_of(world: Cloud_world): HTMLDialogElement | null {
  return world.element.shadowRoot!.querySelector<HTMLDialogElement>("dialog.custom-style-dialog");
}

export async function save_through_the_open_dialog(world: Cloud_world, parts: { name?: string; hotkey_key?: string }): Promise<void> {
  const dialog = dialog_of(world)!;
  if (parts.name !== undefined) type_name(dialog, parts.name);
  if (parts.hotkey_key !== undefined) press_hotkey_key(dialog, parts.hotkey_key);
  dialog_part<HTMLButtonElement>(dialog, "save").click();
  await vi.waitFor(() => expect(dialog_of(world)).toBeNull());
}

export function start_world_from_the_shelf_button(display_name: string): Cloud_world {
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
