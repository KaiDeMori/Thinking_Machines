import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import { auxiliary_model } from "@src/anthropic/anthropic_models";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { append_turn_step, create_conversation } from "@src/storage/conversation_store";
import { build_custom_style_record, validate_stored_custom_style } from "@src/storage/custom_style_store";
import { conversations_store_name, custom_styles_store_name } from "@src/storage/indexed_db";
import { write_blank_screen_color } from "@src/storage/preference_store";
import { count_records, run_storage_transaction_steps } from "@src/storage/seam/database_seam";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { begin_edit, begin_save_new, type Style_context } from "@src/thinking_visuals/custom_style_controller";
import { open_custom_style_dialog } from "@src/thinking_visuals/custom_style_dialog";
import {
  all_custom_styles,
  load_custom_styles,
  save_new_custom_style,
  type Custom_style_entry,
} from "@src/thinking_visuals/custom_styles";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { fractal_clouds_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_controls";
import { fractal_clouds_WebGL_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_WebGL_controls";
import type { Panel_control_definition, Panel_id } from "@src/thinking_visuals/panels/world_panels";
import type {
  Active_thinking_visual,
  Thinking_visual,
  Thinking_visual_context,
} from "@src/thinking_visuals/thinking_visual";
import { parked_thinking_visuals, thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import { build_thinking_visual_context } from "@src/thinking_visuals/thinking_visual_content";
import {
  caption_with_hotkey,
  hotkey_from_character,
  judge_hotkey_entry,
  shipped_hotkey_for,
} from "@src/thinking_visuals/thinking_visual_hotkeys";
import { build_thinking_visual_shelf } from "@src/thinking_visuals/thinking_visual_shelf";
import { create_animated_typography } from "@src/thinking_visuals/visuals/animated_typography";
import { create_away } from "@src/thinking_visuals/visuals/away";
import { create_blank_screen } from "@src/thinking_visuals/visuals/blank_screen";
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
import {
  create_meadow,
  default_meadow_settings,
  type Meadow,
  type Meadow_settings,
} from "@src/thinking_visuals/visuals/meadow";
import type { Growth_message, Meadow_paint_message } from "@src/thinking_visuals/visuals/meadow_paint_protocol";
import { create_soundscape } from "@src/thinking_visuals/visuals/soundscape";

type Request_otis_reply = typeof import("@src/anthropic/anthropic_client_seam").request_otis_reply;

interface Gl_cloud_snapshot {
  center_x: number;
  screen_y: number;
  circles: Array<{ local_x: number; local_y: number; radius: number; shade: boolean }>;
}

const side_call_seam = vi.hoisted(() => ({ request_otis_reply: vi.fn<Request_otis_reply>() }));

const gl_renderer_probe = vi.hoisted(() => ({ drawn_cloud_sets: [] as Gl_cloud_snapshot[][] }));

vi.mock("@src/anthropic/anthropic_client_seam", () => ({ request_otis_reply: side_call_seam.request_otis_reply }));

vi.mock("@src/thinking_visuals/visuals/fractal_cloud_gl_renderer", async (import_original) => {
  const original = await import_original<typeof import("@src/thinking_visuals/visuals/fractal_cloud_gl_renderer")>();
  return {
    ...original,
    create_fractal_cloud_gl_renderer: (...renderer_arguments: Parameters<typeof original.create_fractal_cloud_gl_renderer>) => {
      const renderer = original.create_fractal_cloud_gl_renderer(...renderer_arguments);
      return {
        ...renderer,
        draw: (clouds: Parameters<typeof renderer.draw>[0], phase_pixels: number, settings: Parameters<typeof renderer.draw>[2]) => {
          gl_renderer_probe.drawn_cloud_sets.push(
            clouds.map((cloud) => ({
              center_x: cloud.center_x,
              screen_y: cloud.screen_y,
              circles: cloud.circles.map((circle) => ({
                local_x: circle.local_x,
                local_y: circle.local_y,
                radius: circle.radius,
                shade: circle.shade,
              })),
            })),
          );
          renderer.draw(clouds, phase_pixels, settings);
        },
      };
    },
  };
});

type Cloud_world = Active_clouds_in_the_sky | Active_fractal_clouds | Active_fractal_clouds_WebGL;

type Cloud_world_id = "clouds_in_the_sky" | "fractal_clouds" | "fractal_clouds_WebGL";

interface Control_summary {
  label: string;
  panel: Panel_id;
  friendly: boolean;
  fields: string[];
}

interface Cloud_world_definition {
  world_id: Cloud_world_id;
  controls: Control_summary[];
}

// vitest replaces every imported stylesheet with an empty string, so the stylesheets are read from disk and parsed by jsdom.

interface Style_rule {
  selector: string;
  declarations: ReadonlyMap<string, string>;
}

const style_rules_by_file = new Map<string, Style_rule[]>();

function read_source_file(path_inside_repository: string): string {
  return readFileSync(resolve(import.meta.dirname, "../..", path_inside_repository), "utf8");
}

function style_rules_of(file_name: string): Style_rule[] {
  const cached = style_rules_by_file.get(file_name);
  if (cached) return cached;
  const style_element = document.createElement("style");
  style_element.textContent = read_source_file(`src/styles/${file_name}`);
  document.head.append(style_element);
  const rules: Style_rule[] = [];
  for (const rule of Array.from(style_element.sheet?.cssRules ?? [])) {
    if (!("selectorText" in rule)) continue;
    const style_rule = rule as CSSStyleRule;
    const declarations = new Map<string, string>();
    for (let position = 0; position < style_rule.style.length; position += 1) {
      const property = style_rule.style.item(position);
      declarations.set(property, style_rule.style.getPropertyValue(property));
    }
    rules.push({ selector: style_rule.selectorText, declarations });
  }
  style_element.remove();
  style_rules_by_file.set(file_name, rules);
  return rules;
}

// The last matching rule that declares the property wins, which is the cascade of the plain, single-class rules these stylesheets are written in.
function declared_value(file_name: string, element: Element, property: string): string {
  let value = "";
  for (const rule of style_rules_of(file_name)) {
    const declared = rule.declarations.get(property);
    if (declared === undefined) continue;
    let applies = false;
    try {
      applies = element.matches(rule.selector);
    } catch {
      applies = false;
    }
    if (applies) value = declared;
  }
  return value;
}

function anchored_sides(file_name: string, element: Element): string[] {
  return ["top", "right", "bottom", "left"].filter((side) => declared_value(file_name, element, side) !== "").sort();
}

// Font weight is inherited, so the nearest declaration on the element or on one of its ancestors decides.
function is_bold(file_name: string, element: Element): boolean {
  for (let current: Element | null = element; current !== null; current = current.parentElement) {
    const weight = declared_value(file_name, current, "font-weight");
    if (weight !== "") return weight === "bold" || Number(weight) >= 600;
  }
  return false;
}

// The worlds run on requestAnimationFrame and ResizeObserver, which jsdom does not drive, so the tests advance frames and deliver sizes by hand.

interface Frame_driver {
  pending: Map<number, FrameRequestCallback>;
  next_identifier: number;
  now_milliseconds: number;
}

let frame_driver: Frame_driver = { pending: new Map(), next_identifier: 1, now_milliseconds: 100_000 };

function install_frame_driver(): void {
  frame_driver = { pending: new Map(), next_identifier: 1, now_milliseconds: 100_000 };
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback): number => {
    const identifier = frame_driver.next_identifier;
    frame_driver.next_identifier += 1;
    frame_driver.pending.set(identifier, callback);
    return identifier;
  });
  vi.stubGlobal("cancelAnimationFrame", (identifier: number): void => {
    frame_driver.pending.delete(identifier);
  });
  vi.spyOn(performance, "now").mockImplementation(() => frame_driver.now_milliseconds);
}

// A frame every 34 milliseconds clears the loop's throttle of 30 frames per second, so every advance renders.
function advance_frames(frame_count: number, interval_milliseconds = 34): void {
  for (let frame_index = 0; frame_index < frame_count; frame_index += 1) {
    frame_driver.now_milliseconds += interval_milliseconds;
    for (const identifier of Array.from(frame_driver.pending.keys())) {
      const callback = frame_driver.pending.get(identifier);
      if (!callback) continue;
      frame_driver.pending.delete(identifier);
      callback(frame_driver.now_milliseconds);
    }
  }
}

class Controllable_resize_observer {
  static readonly instances = new Set<Controllable_resize_observer>();
  readonly targets = new Set<Element>();
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    Controllable_resize_observer.instances.add(this);
  }

  observe(target: Element): void {
    this.targets.add(target);
  }

  unobserve(target: Element): void {
    this.targets.delete(target);
  }

  disconnect(): void {
    this.targets.clear();
    Controllable_resize_observer.instances.delete(this);
  }

  deliver(width: number, height: number): void {
    for (const target of Array.from(this.targets)) {
      // jsdom has no SVG geometry, so a meadow that was given a size would fail while sampling its hills.
      if (target.classList.contains("meadow")) continue;
      this.callback([{ target, contentRect: { width, height } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
  }
}

function deliver_view_size(width: number, height: number): void {
  for (const observer of Array.from(Controllable_resize_observer.instances)) observer.deliver(width, height);
}

interface Emblem_capture {
  canvases: HTMLCanvasElement[];
  blobs: Blob[];
}

let emblem_capture: Emblem_capture = { canvases: [], blobs: [] };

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
  const gradient = {
    addColorStop: (...call_arguments: unknown[]) => calls.push({ name: "addColorStop", call_arguments }),
  };
  const context = new Proxy(
    {},
    {
      get(target, property) {
        if (typeof property !== "string") return Reflect.get(target, property);
        return (...call_arguments: unknown[]) => {
          calls.push({ name: property, call_arguments });
          return property.startsWith("create") ? gradient : undefined;
        };
      },
      set(target, property, value) {
        calls.push({ name: `set ${String(property)}`, call_arguments: [value] });
        return Reflect.set(target, property, value);
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  return { context, calls };
}

function install_recording_canvas_contexts(): Recording_context[] {
  const recordings: Recording_context[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => {
    const recording = create_recording_context();
    recordings.push(recording);
    return recording.context;
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext);
  return recordings;
}

function serialized(calls: readonly Recorded_call[]): string {
  return JSON.stringify(calls);
}

const mounted_visuals: Active_thinking_visual[] = [];
const cleanup_steps: Array<() => void> = [];

function track_visual<Visual extends Active_thinking_visual>(visual: Visual): Visual {
  mounted_visuals.push(visual);
  document.body.append(visual.element);
  return visual;
}

const stub_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

function element_of<Type extends Element>(root: ParentNode, selector: string): Type {
  const found = root.querySelector<Type>(selector);
  if (found === null) throw new Error(`No element matches ${selector}.`);
  return found;
}

function shadow_of(world: Cloud_world): ShadowRoot {
  if (world.element.shadowRoot === null) throw new Error("The world has no shadow root.");
  return world.element.shadowRoot;
}

function open_clouds_in_the_sky(
  settings: Clouds_in_the_sky_settings = default_clouds_in_the_sky_settings(),
  seed = 7,
  style_context: Style_context = { origin: "shipped" },
): Active_clouds_in_the_sky {
  return track_visual(create_clouds_in_the_sky(settings, seed, style_context));
}

function open_fractal_clouds(
  settings: Fractal_clouds_settings = default_fractal_clouds_settings(),
  seed = 7,
  style_context: Style_context = { origin: "shipped" },
): Active_fractal_clouds {
  return track_visual(create_fractal_clouds(settings, seed, style_context));
}

function open_fractal_clouds_WebGL(
  settings: Fractal_clouds_WebGL_settings = default_fractal_clouds_WebGL_settings(),
  seed = 7,
  style_context: Style_context = { origin: "shipped" },
): Active_fractal_clouds_WebGL {
  return track_visual(create_fractal_clouds_WebGL(settings, seed, style_context));
}

function open_cloud_world(world_id: Cloud_world_id, style_context: Style_context = { origin: "shipped" }): Cloud_world {
  switch (world_id) {
    case "clouds_in_the_sky":
      return open_clouds_in_the_sky(undefined, 7, style_context);
    case "fractal_clouds":
      return open_fractal_clouds(undefined, 7, style_context);
    case "fractal_clouds_WebGL":
      return open_fractal_clouds_WebGL(undefined, 7, style_context);
  }
}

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

// The panels listen on the document, so a world that is finished with must be gone before the next one is asked for a key press.
function with_cloud_world<Result>(world_id: Cloud_world_id, use: (world: Cloud_world) => Result): Result {
  const world = open_cloud_world(world_id);
  try {
    return use(world);
  } finally {
    world.dispose();
  }
}

async function with_cloud_world_async<Result>(world_id: Cloud_world_id, use: (world: Cloud_world) => Promise<Result>): Promise<Result> {
  const world = open_cloud_world(world_id);
  try {
    return await use(world);
  } finally {
    world.dispose();
  }
}

function summarize_controls<Settings extends object>(controls: readonly Panel_control_definition<Settings>[]): Control_summary[] {
  return controls.map((control) => ({
    label: control.label,
    panel: control.panel,
    friendly: control.friendly,
    fields: control.kind === "dual_range" ? [control.min_field, control.max_field] : [control.field],
  }));
}

const cloud_world_definitions: readonly Cloud_world_definition[] = [
  {
    world_id: "clouds_in_the_sky",
    controls: summarize_controls(
      clouds_in_the_sky_panel_controls({ base_cloud_width: 210, fastest_cloud_drift_pixels_per_second: 25 }),
    ),
  },
  { world_id: "fractal_clouds", controls: summarize_controls(fractal_clouds_panel_controls({ base_cloud_width: 320 })) },
  {
    world_id: "fractal_clouds_WebGL",
    controls: summarize_controls(fractal_clouds_WebGL_panel_controls({ base_cloud_width: 320 })),
  },
];

function controls_of(world_id: Cloud_world_id, panel: Panel_id): Control_summary[] {
  const definition = cloud_world_definitions.find((candidate) => candidate.world_id === world_id);
  if (!definition) throw new Error(`No definition for ${world_id}.`);
  return definition.controls.filter((control) => control.panel === panel);
}

function mount_shelf(on_choose: (visual: Thinking_visual) => void = () => {}): HTMLDivElement {
  const shelf = build_thinking_visual_shelf(on_choose);
  document.body.append(shelf);
  return shelf;
}

function shelf_buttons(shelf: ParentNode): HTMLButtonElement[] {
  return Array.from(shelf.querySelectorAll<HTMLButtonElement>("button.thinking-visual-shelf__button"));
}

function shelf_clusters(shelf: ParentNode): HTMLElement[] {
  return Array.from(shelf.querySelectorAll<HTMLElement>(".thinking-visual-shelf__cluster"));
}

function caption_of(button: Element): string {
  return element_of(button, ".thinking-visual-shelf__caption").textContent ?? "";
}

function icon_of(button: Element): HTMLElement {
  return element_of<HTMLElement>(button, ".thinking-visual-shelf__icon");
}

function image_source_of(button: Element): string {
  return element_of(button, ".thinking-visual-shelf__image").getAttribute("src") ?? "";
}

function button_with_caption(shelf: ParentNode, caption: string): HTMLButtonElement {
  const found = shelf_buttons(shelf).find((button) => caption_of(button) === caption);
  if (!found) throw new Error(`No button has the caption ${caption}.`);
  return found;
}

function custom_band_of(shelf: ParentNode): HTMLElement | null {
  return shelf.querySelector<HTMLElement>(".thinking-visual-shelf__band--custom");
}

function image_stem_of(image_source: string): string {
  const file_name = image_source.split("?")[0].split("/").pop() ?? "";
  return file_name.replace(/\.[a-z0-9]+$/i, "");
}

function parking_of(world_id: string): {
  on_the_shelf_catalog: boolean;
  in_the_parked_catalog: boolean;
  has_a_shelf_button: boolean;
} {
  const parked_world = parked_thinking_visuals.find((world) => world.world_id === world_id);
  const shelf_tooltips = shelf_buttons(mount_shelf()).map((button) => icon_of(button).title);
  return {
    on_the_shelf_catalog: thinking_visuals.some((world) => world.world_id === world_id),
    in_the_parked_catalog: parked_world !== undefined,
    has_a_shelf_button: parked_world !== undefined && shelf_tooltips.includes(parked_world.display_name),
  };
}

interface Custom_style_parts {
  display_name: string;
  world_id?: string;
  hotkey?: string;
  settings?: object;
  image_blob?: Blob;
}

async function save_custom_style(parts: Custom_style_parts): Promise<Custom_style_entry> {
  return save_new_custom_style({
    world_id: parts.world_id ?? "clouds_in_the_sky",
    display_name: parts.display_name,
    hotkey: parts.hotkey,
    settings: parts.settings ?? default_clouds_in_the_sky_settings(),
    image_blob: parts.image_blob ?? new Blob(["emblem"], { type: "image/webp" }),
  });
}

async function save_custom_styles_in_creation_order(parts_in_order: readonly Custom_style_parts[]): Promise<Custom_style_entry[]> {
  const saved: Custom_style_entry[] = [];
  for (const [position, parts] of parts_in_order.entries()) {
    vi.setSystemTime(new Date(Date.UTC(2026, 0, 1, 0, position)));
    saved.push(await save_custom_style(parts));
  }
  return saved;
}

interface Dialog_parts {
  dialog: HTMLDialogElement;
  name: HTMLInputElement;
  hotkey: HTMLInputElement;
  save: HTMLButtonElement;
  cancel: HTMLButtonElement;
  reroll: HTMLButtonElement;
  delete_button: HTMLButtonElement | null;
}

function dialog_parts_in(host: ParentNode): Dialog_parts {
  const dialog = element_of<HTMLDialogElement>(host, "dialog.custom-style-dialog");
  return {
    dialog,
    name: element_of<HTMLInputElement>(dialog, ".custom-style-dialog__name"),
    hotkey: element_of<HTMLInputElement>(dialog, ".custom-style-dialog__hotkey"),
    save: element_of<HTMLButtonElement>(dialog, ".custom-style-dialog__save"),
    cancel: element_of<HTMLButtonElement>(dialog, ".custom-style-dialog__cancel"),
    reroll: element_of<HTMLButtonElement>(dialog, ".custom-style-dialog__reroll"),
    delete_button: dialog.querySelector<HTMLButtonElement>(".custom-style-dialog__delete"),
  };
}

function enter_name(parts: Dialog_parts, name: string): void {
  parts.name.value = name;
  parts.name.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_hotkey_field(parts: Dialog_parts, key: string): void {
  parts.hotkey.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

async function wait_until(condition: () => boolean): Promise<void> {
  await vi.waitFor(
    () => {
      if (!condition()) throw new Error("The condition does not hold yet.");
    },
    { timeout: 5000 },
  );
}

function press_key(key: string): void {
  document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

function panel_element(world: Cloud_world, panel: Panel_id | "actions"): HTMLElement {
  return element_of<HTMLElement>(shadow_of(world), `.world-panel--${panel}`);
}

function panel_rows(world: Cloud_world, panel: Panel_id): HTMLElement[] {
  return Array.from(panel_element(world, panel).children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child.matches(".world-panel__row, .world-panel__check"),
  );
}

function row_label(row: Element): string {
  return element_of(row, ".world-panel__label").textContent ?? "";
}

function visible_row_labels(world: Cloud_world, panel: Panel_id): string[] {
  return panel_rows(world, panel).filter((row) => !row.hidden).map(row_label);
}

function row_of_field(world: Cloud_world, world_id: Cloud_world_id, panel: Panel_id, field: string): HTMLElement {
  const position = controls_of(world_id, panel).findIndex((control) => control.fields.includes(field));
  const row = panel_rows(world, panel)[position];
  if (!row) throw new Error(`No row controls ${field}.`);
  return row;
}

function set_range_value(row: Element, value: number, input_position = 0): void {
  const inputs = Array.from(row.querySelectorAll<HTMLInputElement>("input[type=range]"));
  inputs[input_position].value = String(value);
  inputs[input_position].dispatchEvent(new Event("input", { bubbles: true }));
}

// Each thumb of a region control is limited to the midpoint between the two values, so the thumbs have to be pushed alternately until both have arrived.
function set_region_values(row: Element, minimum: number, maximum: number): void {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    set_range_value(row, maximum, 1);
    set_range_value(row, minimum, 0);
  }
}

function cloud_elements(world: Cloud_world): Element[] {
  return Array.from(shadow_of(world).querySelectorAll(".clouds-scene__cloud, .fractal-clouds__noise-frame > g"));
}

function last_drawn_clouds(): Gl_cloud_snapshot[] {
  return gl_renderer_probe.drawn_cloud_sets[gl_renderer_probe.drawn_cloud_sets.length - 1] ?? [];
}

// The WebGL world has no cloud elements, so its clouds are read from the last frame it handed to the renderer, which only a frame advance refreshes.
function cloud_placements(world_id: Cloud_world_id, world: Cloud_world): string[] {
  if (world_id === "fractal_clouds_WebGL") {
    return last_drawn_clouds().map((cloud) => `${cloud.center_x.toFixed(1)},${cloud.screen_y.toFixed(1)}`);
  }
  return cloud_elements(world).map(
    (cloud) => (cloud instanceof SVGElement ? cloud.getAttribute("transform") : (cloud as HTMLElement).style.transform) ?? "",
  );
}

function cloud_count(world_id: Cloud_world_id, world: Cloud_world): number {
  return world_id === "fractal_clouds_WebGL" ? last_drawn_clouds().length : cloud_elements(world).length;
}

// A cloud's size, in the unit its world draws it with: a scale for the HTML clouds, the radius of the first puff for the SVG and WebGL clouds.
function cloud_sizes(world_id: Cloud_world_id, world: Cloud_world): number[] {
  switch (world_id) {
    case "clouds_in_the_sky":
      return cloud_elements(world).map((cloud) => Number((cloud as HTMLElement).style.getPropertyValue("--cloud-scale")));
    case "fractal_clouds":
      return cloud_elements(world).map((cloud) => Number(cloud.querySelector("circle")?.getAttribute("r")));
    case "fractal_clouds_WebGL":
      return last_drawn_clouds().map((cloud) => cloud.circles[0].radius);
  }
}

function growth_of(world: Cloud_world): "growing" | "grown" {
  return world.read_scene_state().includes("grown") ? "grown" : "growing";
}

function button_with_label(parent: Element, label_start: string): HTMLButtonElement {
  const found = Array.from(parent.querySelectorAll("button")).find((button) => (button.textContent ?? "").startsWith(label_start));
  if (!found) throw new Error(`No button starts with ${label_start}.`);
  return found;
}

function update_button_of(world: Cloud_world): HTMLButtonElement {
  return button_with_label(panel_element(world, "actions"), "Update");
}

interface Earlier_turn {
  user_prompt: string;
  reply_text: string;
}

async function store_active_conversation(earlier_turns: readonly Earlier_turn[]): Promise<void> {
  const conversation_id = "conversation-under-test";
  await create_conversation({
    conversation_id,
    intent_id: "intent-under-test",
    conversation_opening: { role: "user", content: "opening" },
  });
  for (const [position, turn] of earlier_turns.entries()) {
    await run_storage_transaction_steps({
      store_names: [conversations_store_name],
      steps: [
        append_turn_step(conversation_id, {
          turn_id: `turn-${position}`,
          intent_id: "intent-under-test",
          user_prompt: turn.user_prompt,
          turn_status: "complete",
          created_at: new Date(Date.UTC(2026, 0, 1, 0, position)).toISOString(),
          messages: [
            { role: "user", content: turn.user_prompt },
            { role: "assistant", content: [{ type: "text", text: turn.reply_text }] },
          ],
          message_id: `message-${position}`,
        }),
      ],
    });
  }
  set_active_conversation_id(conversation_id);
}

function reply_ready(reply_text: string): Otis_reply_outcome {
  return { status: "reply_ready", reply_text, entries: [], messages: [], message_id: "message-under-test" };
}

const side_call_unreachable: Otis_reply_outcome = { status: "request_unreachable", message: "offline" };

interface Observed_context {
  context: Thinking_visual_context;
  settled(): Promise<void>;
}

// The visuals fire their request and forget it, so the probe keeps the promises to wait on them.
function observe_context(context: Thinking_visual_context): Observed_context {
  const requests: Array<Promise<unknown>> = [];
  const remember = <Result>(request: Promise<Result>): Promise<Result> => {
    requests.push(request);
    return request;
  };
  return {
    context: {
      request_salient_words: () => remember(context.request_salient_words()),
      request_away_hint: () => remember(context.request_away_hint()),
      request_soundscape: () => remember(context.request_soundscape()),
    },
    async settled() {
      await Promise.all(requests);
      await new Promise<void>((done) => setTimeout(done, 0));
    },
  };
}

const salient_words_turns: readonly Earlier_turn[] = [
  { user_prompt: "Tell me about harbours at night", reply_text: "Harbours shelter the boats until morning." },
  { user_prompt: "And the lighthouse keepers?", reply_text: "They kept the lamps burning." },
];

class Recording_worker {
  static readonly instances: Recording_worker[] = [];
  readonly messages: Meadow_paint_message[] = [];

  constructor() {
    Recording_worker.instances.push(this);
  }

  postMessage(message: Meadow_paint_message): void {
    this.messages.push(message);
  }

  terminate(): void {}
}

interface Observed_meadow {
  meadow: Meadow;
  settings: ReturnType<typeof default_meadow_settings>;
  last_growth(): Growth_message;
}

// Without Worker and OffscreenCanvas the meadow paints nothing, so the growth is read from the messages it would send the paint worker.
function observe_meadow(): Observed_meadow {
  Recording_worker.instances.length = 0;
  vi.stubGlobal("Worker", Recording_worker);
  Object.defineProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen", {
    configurable: true,
    writable: true,
    value: () => ({}),
  });
  cleanup_steps.push(() => {
    Reflect.deleteProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen");
  });
  const settings = default_meadow_settings();
  const meadow = create_meadow(settings, 3);
  mounted_visuals.push({ element: meadow.element, start: () => {}, finish: () => {}, dispose: () => meadow.dispose() });
  return {
    meadow,
    settings,
    last_growth() {
      const growth_messages = Recording_worker.instances[0].messages.filter(
        (message): message is Growth_message => message.kind === "growth",
      );
      return growth_messages[growth_messages.length - 1];
    },
  };
}

// The meadow posts a growth tick at most once per 150 milliseconds of wall clock, so every step is taken a second after the previous one.
function grow_meadow(meadow: Meadow, seconds: number): void {
  frame_driver.now_milliseconds += 1000;
  meadow.step(seconds);
}

beforeEach(async () => {
  localStorage.clear();
  document.body.replaceChildren();
  delete document.documentElement.dataset.thinkingVisualActive;
  vi.stubGlobal("indexedDB", new IDBFactory());
  install_frame_driver();
  Controllable_resize_observer.instances.clear();
  vi.stubGlobal("ResizeObserver", Controllable_resize_observer);
  emblem_capture = { canvases: [], blobs: [] };
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback: BlobCallback) {
    const blob = new Blob([`emblem-${emblem_capture.blobs.length + 1}`], { type: "image/webp" });
    emblem_capture.canvases.push(this);
    emblem_capture.blobs.push(blob);
    callback(blob);
  });
  side_call_seam.request_otis_reply.mockReset();
  gl_renderer_probe.drawn_cloud_sets.length = 0;
  await load_custom_styles();
});

afterEach(() => {
  for (const visual of mounted_visuals.splice(0)) visual.dispose();
  for (const step of cleanup_steps.splice(0)) step();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("The worlds", () => {
  test("The shelf offers the worlds held in `thinking_visuals`, in shelf order.", () => {
    const shelf = mount_shelf();
    const offered_world_names = shelf_clusters(shelf).map((cluster) => icon_of(cluster).getAttribute("title"));
    expect({
      catalog_world_ids: thinking_visuals.map((world) => world.world_id),
      offered_world_names,
    }).toEqual({
      catalog_world_ids: ["blank_screen", "clouds_in_the_sky", "fractal_clouds", "fractal_clouds_WebGL"],
      offered_world_names: thinking_visuals.map((world) => world.display_name),
    });
  });

  test("A parked world is reachable in the dev gallery.", async () => {
    document.body.innerHTML = '<div id="gallery_controls"></div><div id="overlay_host"></div>';
    vi.resetModules();
    await import("@src/dev/thinking_visuals_gallery");
    const controls = element_of<HTMLElement>(document.body, "#gallery_controls");
    const overlay_host = element_of<HTMLElement>(document.body, "#overlay_host");
    const reached_visual_class_names = parked_thinking_visuals.map((world) => {
      const button = Array.from(controls.querySelectorAll("button")).find(
        (candidate) => candidate.textContent === `${world.hint_icon} ${world.display_name}`,
      );
      button?.click();
      return overlay_host.querySelector(".thinking-visual")?.className ?? null;
    });
    press_key("Escape");
    expect(reached_visual_class_names).toEqual(
      parked_thinking_visuals.map((world) => `thinking-visual thinking-visual--${world.world_id.replace(/_/g, "-")}`),
    );
  });

  test("`blank_screen` shows a veil in the person's colour.", () => {
    write_blank_screen_color("#336699");
    const visual = track_visual(create_blank_screen());
    const reference = document.createElement("div");
    reference.style.backgroundColor = "#336699";
    expect({
      colour_understood: reference.style.backgroundColor !== "",
      veil_colour: element_of<HTMLElement>(visual.element, ".blank-screen-veil").style.backgroundColor,
    }).toEqual({ colour_understood: true, veil_colour: reference.style.backgroundColor });
  });

  test("The `blank_screen` veil fades in on `start`.", () => {
    const visual = track_visual(create_blank_screen());
    const veil = element_of<HTMLElement>(visual.element, ".blank-screen-veil");
    const before_start = { phase: visual.element.dataset.phase, opacity: declared_value("blank_screen.css", veil, "opacity") };
    visual.start();
    const after_start = { phase: visual.element.dataset.phase, opacity: declared_value("blank_screen.css", veil, "opacity") };
    expect({
      before_start,
      after_start,
      opacity_is_transitioned: declared_value("blank_screen.css", veil, "transition-property") === "opacity",
      transition_seconds_are_positive: parseFloat(veil.style.getPropertyValue("transition-duration")) > 0,
    }).toEqual({
      before_start: { phase: undefined, opacity: "0" },
      after_start: { phase: "veiled", opacity: "1" },
      opacity_is_transitioned: true,
      transition_seconds_are_positive: true,
    });
  });

  test("The `blank_screen` veil fades out on `finish`.", () => {
    const visual = track_visual(create_blank_screen());
    const veil = element_of<HTMLElement>(visual.element, ".blank-screen-veil");
    visual.start();
    visual.finish();
    expect({
      phase: visual.element.dataset.phase,
      opacity: declared_value("blank_screen.css", veil, "opacity"),
      opacity_is_transitioned: declared_value("blank_screen.css", veil, "transition-property") === "opacity",
      transition_seconds_are_positive: parseFloat(veil.style.getPropertyValue("transition-duration")) > 0,
    }).toEqual({
      phase: "lifted",
      opacity: "0",
      opacity_is_transitioned: true,
      transition_seconds_are_positive: true,
    });
  });

  test("The page itself is the rest state of `blank_screen`.", () => {
    const visual = track_visual(create_blank_screen());
    const veil = element_of<HTMLElement>(visual.element, ".blank-screen-veil");
    const opacity_before_start = declared_value("blank_screen.css", veil, "opacity");
    visual.start();
    visual.finish();
    expect({
      opacity_before_start,
      opacity_after_finish: declared_value("blank_screen.css", veil, "opacity"),
      background_of_the_world: declared_value("blank_screen.css", visual.element, "background"),
      drawn_children: Array.from(visual.element.children).map((child) => child.className),
    }).toEqual({
      opacity_before_start: "0",
      opacity_after_finish: "0",
      background_of_the_world: "transparent",
      drawn_children: ["blank-screen-veil"],
    });
  });

  test("The colour control, the one control of `blank_screen`, sits in the veil's bottom-left corner.", () => {
    const visual = track_visual(create_blank_screen());
    const veil = element_of<HTMLElement>(visual.element, ".blank-screen-veil");
    const control = element_of<HTMLElement>(visual.element, ".blank-screen-color-control");
    expect({
      controls_in_the_world: visual.element.querySelectorAll("input, button, select, textarea").length,
      control_is_inside_veil: veil.contains(control),
      position: declared_value("blank_screen.css", control, "position"),
      anchored_sides: anchored_sides("blank_screen.css", control),
    }).toEqual({
      controls_in_the_world: 1,
      control_is_inside_veil: true,
      position: "absolute",
      anchored_sides: ["bottom", "left"],
    });
  });

  test("The `blank_screen` colour control fades with the veil.", () => {
    const visual = track_visual(create_blank_screen());
    const veil = element_of<HTMLElement>(visual.element, ".blank-screen-veil");
    const control = element_of<HTMLElement>(visual.element, ".blank-screen-color-control");
    visual.start();
    const pointer_events_veiled = declared_value("blank_screen.css", control, "pointer-events");
    visual.finish();
    expect({
      control_is_inside_veil: veil.contains(control),
      own_opacity_of_control: declared_value("blank_screen.css", control, "opacity"),
      pointer_events_veiled,
      pointer_events_lifted: declared_value("blank_screen.css", control, "pointer-events"),
    }).toEqual({
      control_is_inside_veil: true,
      own_opacity_of_control: "",
      pointer_events_veiled: "",
      pointer_events_lifted: "none",
    });
  });

  test("The colour of `blank_screen` is stored as the preference `otis_dio_blank_screen_color`.", () => {
    const visual = track_visual(create_blank_screen());
    const colour_input = element_of<HTMLInputElement>(visual.element, "input");
    colour_input.value = "#123456";
    colour_input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(localStorage.getItem("otis_dio_blank_screen_color")).toBe("#123456");
  });

  test("The shipped styles of `clouds_in_the_sky` are Cartoon, Fluffy, Turbulent, and Gooey.", () => {
    expect(shipped_cloud_modes().map((mode) => mode.display_name)).toEqual(["Cartoon", "Fluffy", "Turbulent", "Gooey"]);
  });

  test("`fractal_clouds` draws whole-sky noise displacement.", () => {
    const world = open_fractal_clouds();
    deliver_view_size(1000, 600);
    world.open_panels(["clouds"]);
    const sky = element_of(shadow_of(world), ".fractal-clouds__sky-svg");
    const filtered_groups = Array.from(sky.querySelectorAll("[filter]"));
    const filter_reference = filtered_groups[0]?.getAttribute("filter") ?? "";
    const filter_element = sky.querySelector(`filter${filter_reference.replace(/^url\((#.*)\)$/, "$1")}`);
    const primitive_names = Array.from(filter_element?.children ?? []).map((child) => child.localName);
    const clouds = new Set(Array.from(sky.querySelectorAll("circle")).map((circle) => circle.parentElement));
    expect({
      filtered_group_count: filtered_groups.length,
      noise_and_displacement_in_the_filter: ["feTurbulence", "feDisplacementMap"].every((name) => primitive_names.includes(name)),
      cloud_count: clouds.size,
      every_cloud_is_inside_the_filtered_group: Array.from(clouds).every((cloud) => cloud?.parentElement === filtered_groups[0]),
    }).toEqual({
      filtered_group_count: 1,
      noise_and_displacement_in_the_filter: true,
      cloud_count: default_fractal_clouds_settings().target_cloud_count,
      every_cloud_is_inside_the_filtered_group: true,
    });
  });

  test("`fractal_clouds` draws fractal cloud edges.", () => {
    const world = open_fractal_clouds();
    world.set_settings({ ...default_fractal_clouds_settings(), noise_octaves: 5 });
    const turbulence = element_of(shadow_of(world), "feTurbulence");
    expect({
      noise_type: turbulence.getAttribute("type"),
      octaves: turbulence.getAttribute("numOctaves"),
    }).toEqual({ noise_type: "fractalNoise", octaves: "5" });
  });

  test("The shipped style of `fractal_clouds` is Natural.", () => {
    expect(shipped_fractal_styles().map((style) => style.display_name)).toEqual(["Natural"]);
  });

  test("`fractal_clouds_WebGL` draws the same clouds as `fractal_clouds`.", () => {
    const shared_sky = { target_cloud_count: 3 };
    const svg_world = open_fractal_clouds({ ...default_fractal_clouds_settings(), ...shared_sky }, 5);
    const gl_world = open_fractal_clouds_WebGL({ ...default_fractal_clouds_WebGL_settings(), ...shared_sky }, 5);
    deliver_view_size(1000, 600);
    svg_world.open_panels(["clouds"]);
    gl_world.open_panels(["clouds"]);
    advance_frames(2);

    const svg_clouds = Array.from(shadow_of(svg_world).querySelectorAll(".fractal-clouds__noise-frame > g")).map((cloud) => {
      const [, left, top] = /translate\((-?[\d.]+), (-?[\d.]+)\)/.exec(cloud.getAttribute("transform") ?? "") ?? [];
      return Array.from(cloud.querySelectorAll("circle")).map((circle) => ({
        x: Number(left) + Number(circle.getAttribute("cx")),
        y: Number(top) + Number(circle.getAttribute("cy")),
        radius: Number(circle.getAttribute("r")),
        shade: circle.getAttribute("fill") !== "#ffffff",
      }));
    });
    const gl_clouds = gl_renderer_probe.drawn_cloud_sets[gl_renderer_probe.drawn_cloud_sets.length - 1].map((cloud) =>
      cloud.circles.map((circle) => ({
        x: cloud.center_x + circle.local_x,
        y: cloud.screen_y + circle.local_y,
        radius: circle.radius,
        shade: circle.shade,
      })),
    );
    const as_numbers = (clouds: typeof svg_clouds): number[] =>
      clouds.flatMap((cloud) => cloud.flatMap((circle) => [circle.x, circle.y, circle.radius, circle.shade ? 1 : 0]));

    expect({
      cloud_count: gl_clouds.length,
      circles_per_cloud: gl_clouds.map((cloud) => cloud.length),
      geometry: as_numbers(gl_clouds),
    }).toEqual({
      cloud_count: shared_sky.target_cloud_count,
      circles_per_cloud: svg_clouds.map((cloud) => cloud.length),
      geometry: as_numbers(svg_clouds).map((value) => expect.closeTo(value, 0)),
    });
  });

  test("`fractal_clouds_WebGL` exposes the hardcoded values of the SVG world `fractal_clouds` as real fields.", () => {
    const svg_world = open_fractal_clouds();
    const turbulence = element_of(shadow_of(svg_world), "feTurbulence");
    const [frequency_x, frequency_y] = (turbulence.getAttribute("baseFrequency") ?? "").split(" ").map(Number);
    const hardcoded_values = {
      base_frequency_x: frequency_x,
      base_frequency_y: frequency_y,
      noise_seed: Number(turbulence.getAttribute("seed")),
      blur_std_deviation: Number(element_of(shadow_of(svg_world), "feGaussianBlur").getAttribute("stdDeviation")),
    };
    const field_names = Object.keys(hardcoded_values);
    const WebGL_defaults: Record<string, unknown> = { ...default_fractal_clouds_WebGL_settings() };
    const controlled_fields = cloud_world_definitions
      .filter((definition) => definition.world_id === "fractal_clouds_WebGL")
      .flatMap((definition) => definition.controls.flatMap((control) => control.fields));
    expect({
      defaults: Object.fromEntries(field_names.map((field) => [field, WebGL_defaults[field]])),
      fields_with_a_control: field_names.filter((field) => controlled_fields.includes(field)),
    }).toEqual({ defaults: hardcoded_values, fields_with_a_control: field_names });
  });

  test("The shipped style of `fractal_clouds_WebGL` is Natural (WebGL).", () => {
    expect(shipped_fractal_WebGL_styles().map((style) => style.display_name)).toEqual(["Natural (WebGL)"]);
  });

  test("`animated_typography` fetches salient words from the conversation's earlier turns through a thinking-time side-call.", async () => {
    await store_active_conversation(salient_words_turns);
    write_stored_api_key("key-under-test");
    side_call_seam.request_otis_reply.mockResolvedValue(reply_ready("harbour, lamps, morning"));
    const words = await build_thinking_visual_context().request_salient_words();
    const request = side_call_seam.request_otis_reply.mock.calls[0][1];
    const sent_text = String(request.messages[0].content);
    expect({
      side_calls: side_call_seam.request_otis_reply.mock.calls.length,
      model: request.model,
      earlier_turns_sent: salient_words_turns.flatMap((turn) => [turn.user_prompt, turn.reply_text]).map((text) => sent_text.includes(text)),
      words,
    }).toEqual({
      side_calls: 1,
      model: auxiliary_model,
      earlier_turns_sent: [true, true, true, true],
      words: ["harbour", "lamps", "morning"],
    });
  });

  test("`animated_typography` animates the words over the theme background.", async () => {
    const visual = track_visual(
      create_animated_typography({ ...stub_visual_context, request_salient_words: async () => ["harbour", "lamps", "morning"] }),
    );
    visual.start();
    await new Promise<void>((done) => setTimeout(done, 0));
    const words = Array.from(visual.element.querySelectorAll<HTMLElement>(".thinking-visual-word"));
    expect({
      words: words.map((word) => word.textContent),
      word_positions: words.map((word) => word.style.getPropertyValue("--word-index")),
      background_is_a_theme_token: declared_value("animated_typography.css", visual.element, "background").startsWith("var(--color"),
      words_animate_without_end: words.every(
        (word) =>
          declared_value("animated_typography.css", word, "animation-name") !== "" &&
          declared_value("animated_typography.css", word, "animation-iteration-count") === "infinite",
      ),
    }).toEqual({
      words: ["harbour", "lamps", "morning"],
      word_positions: ["0", "1", "2"],
      background_is_a_theme_token: true,
      words_animate_without_end: true,
    });
  });

  test("When no Anthropic API key is stored, `animated_typography` shows the bare background.", async () => {
    await store_active_conversation(salient_words_turns);
    const probe = observe_context(build_thinking_visual_context());
    const visual = track_visual(create_animated_typography(probe.context));
    visual.start();
    await probe.settled();
    expect({
      side_calls: side_call_seam.request_otis_reply.mock.calls.length,
      words_shown: visual.element.querySelectorAll(".thinking-visual-word").length,
    }).toEqual({ side_calls: 0, words_shown: 0 });
  });

  test("When the thinking-time side-call fails, `animated_typography` shows the bare background.", async () => {
    await store_active_conversation(salient_words_turns);
    write_stored_api_key("key-under-test");
    side_call_seam.request_otis_reply.mockResolvedValue(side_call_unreachable);
    const probe = observe_context(build_thinking_visual_context());
    const visual = track_visual(create_animated_typography(probe.context));
    visual.start();
    await probe.settled();
    expect({
      side_calls: side_call_seam.request_otis_reply.mock.calls.length,
      words_shown: visual.element.querySelectorAll(".thinking-visual-word").length,
    }).toEqual({ side_calls: 1, words_shown: 0 });
  });

  test("`animated_typography` is parked out of the shelf.", () => {
    expect(parking_of("animated_typography")).toEqual({
      on_the_shelf_catalog: false,
      in_the_parked_catalog: true,
      has_a_shelf_button: false,
    });
  });

  test("`away` shows the theme background.", () => {
    const visual = track_visual(create_away(stub_visual_context));
    expect(declared_value("away.css", visual.element, "background").startsWith("var(--color")).toBe(true);
  });

  test("`away` shows a fixed suggestion to leave entirely.", async () => {
    const hints_file = read_source_file("src/thinking_visuals/prompts/away_hints.md");
    const shown_suggestions: string[] = [];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const probe = observe_context(build_thinking_visual_context());
      const visual = track_visual(create_away(probe.context));
      visual.start();
      await probe.settled();
      shown_suggestions.push(element_of(visual.element, ".thinking-visual-away-invitation").textContent ?? "");
    }
    expect({
      suggestion_is_given: shown_suggestions[0] !== "",
      suggestion_comes_from_the_hints_file: hints_file.includes(shown_suggestions[0]),
      suggestion_is_the_same_each_time: shown_suggestions[0] === shown_suggestions[1],
      side_calls: side_call_seam.request_otis_reply.mock.calls.length,
    }).toEqual({
      suggestion_is_given: true,
      suggestion_comes_from_the_hints_file: true,
      suggestion_is_the_same_each_time: true,
      side_calls: 0,
    });
  });

  test("`away` is parked out of the shelf.", () => {
    expect(parking_of("away")).toEqual({ on_the_shelf_catalog: false, in_the_parked_catalog: true, has_a_shelf_button: false });
  });

  test("`soundscape` shows one listening suggestion, fetched through a thinking-time side-call.", async () => {
    await store_active_conversation(salient_words_turns);
    write_stored_api_key("key-under-test");
    side_call_seam.request_otis_reply.mockResolvedValue(reply_ready("Something unhurried with strings"));
    const probe = observe_context(build_thinking_visual_context());
    const visual = track_visual(create_soundscape(probe.context));
    visual.start();
    await probe.settled();
    expect({
      shown: (element_of(visual.element, ".thinking-visual-soundscape-suggestion").textContent ?? "").trim(),
      side_calls: side_call_seam.request_otis_reply.mock.calls.length,
      model: side_call_seam.request_otis_reply.mock.calls[0][1].model,
    }).toEqual({ shown: "Something unhurried with strings", side_calls: 1, model: auxiliary_model });
  });

  async function shown_soundscape_text(): Promise<string> {
    const probe = observe_context(build_thinking_visual_context());
    const visual = track_visual(create_soundscape(probe.context));
    visual.start();
    await probe.settled();
    return (element_of(visual.element, ".thinking-visual-soundscape-suggestion").textContent ?? "").trim();
  }

  test("When no Anthropic API key is stored, `soundscape` shows a fixed sentence.", async () => {
    await store_active_conversation(salient_words_turns);
    const first = await shown_soundscape_text();
    const second = await shown_soundscape_text();
    expect({
      sentence_is_shown: first !== "",
      sentence_is_the_same_each_time: first === second,
      side_calls: side_call_seam.request_otis_reply.mock.calls.length,
    }).toEqual({ sentence_is_shown: true, sentence_is_the_same_each_time: true, side_calls: 0 });
  });

  test("When the thinking-time side-call fails, `soundscape` shows a fixed sentence.", async () => {
    await store_active_conversation(salient_words_turns);
    const sentence_without_key = await shown_soundscape_text();
    write_stored_api_key("key-under-test");
    side_call_seam.request_otis_reply.mockResolvedValue(side_call_unreachable);
    const sentence_after_failure = await shown_soundscape_text();
    expect({
      side_calls: side_call_seam.request_otis_reply.mock.calls.length,
      sentence_is_shown: sentence_after_failure !== "",
      sentence_is_the_one_shown_without_a_key: sentence_after_failure === sentence_without_key,
    }).toEqual({ side_calls: 1, sentence_is_shown: true, sentence_is_the_one_shown_without_a_key: true });
  });

  test("`soundscape` is parked out of the shelf.", () => {
    expect(parking_of("soundscape")).toEqual({ on_the_shelf_catalog: false, in_the_parked_catalog: true, has_a_shelf_button: false });
  });

  test("`starfield` is parked.", () => {
    expect(parking_of("starfield")).toEqual({ on_the_shelf_catalog: false, in_the_parked_catalog: true, has_a_shelf_button: false });
  });

  test("The meadow, hills with growing grass and flowers, is the ground of every cloud world.", () => {
    const meadows = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        const root = shadow_of(world);
        return {
          world_id: definition.world_id,
          meadows: root.querySelectorAll(".meadow").length,
          hills: root.querySelectorAll(".meadow .meadow__hills").length,
          flora_canvases: root.querySelectorAll(".meadow canvas.meadow__flora").length,
        };
      }),
    );
    expect(meadows).toEqual(
      cloud_world_definitions.map((definition) => ({ world_id: definition.world_id, meadows: 1, hills: 1, flora_canvases: 1 })),
    );
  });

  test("The scene starts at an empty hill.", () => {
    const observed = observe_meadow();
    observed.meadow.start();
    expect({ growth: observed.last_growth(), complete: observed.meadow.read_growth_complete() }).toEqual({
      growth: { kind: "growth", grass_scale: 0, flower_scale: 0 },
      complete: false,
    });
  });

  test("Grass grows almost imperceptibly.", () => {
    const observed = observe_meadow();
    observed.meadow.start();
    grow_meadow(observed.meadow, 1);
    const fraction_grown_in_one_second = observed.last_growth().grass_scale / observed.settings.grass_height_scale;
    expect({ has_started: fraction_grown_in_one_second > 0, below_one_percent_per_second: fraction_grown_in_one_second < 0.01 }).toEqual({
      has_started: true,
      below_one_percent_per_second: true,
    });
  });

  test("Flowers start later than the grass.", () => {
    const observed = observe_meadow();
    observed.meadow.start();
    grow_meadow(observed.meadow, 60);
    const growth = observed.last_growth();
    expect({ grass_has_started: growth.grass_scale > 0, flowers_have_started: growth.flower_scale > 0 }).toEqual({
      grass_has_started: true,
      flowers_have_started: false,
    });
  });

  test("Flowers grow slower than the grass.", () => {
    const observed = observe_meadow();
    observed.meadow.start();
    grow_meadow(observed.meadow, 150);
    const before = observed.last_growth();
    grow_meadow(observed.meadow, 10);
    const after = observed.last_growth();
    const grass_gain = after.grass_scale - before.grass_scale;
    const flower_gain = after.flower_scale - before.flower_scale;
    expect({ both_are_growing: grass_gain > 0 && flower_gain > 0, flowers_gain_less: flower_gain < grass_gain }).toEqual({
      both_are_growing: true,
      flowers_gain_less: true,
    });
  });

  test("Grass and flowers both cap into the Completed Scene.", () => {
    const observed = observe_meadow();
    observed.meadow.start();
    grow_meadow(observed.meadow, 100_000);
    expect({ growth: observed.last_growth(), complete: observed.meadow.read_growth_complete() }).toEqual({
      growth: {
        kind: "growth",
        grass_scale: observed.settings.grass_height_scale,
        flower_scale: observed.settings.flowers_size_scale,
      },
      complete: true,
    });
  });

  test("The Completed Scene outlasts the clearing sky.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.set_time_scale(2000);
        world.start();
        advance_frames(60);
        const growth_before_finish = growth_of(world);
        world.finish();
        advance_frames(60);
        return {
          world_id: definition.world_id,
          growth_before_finish,
          sky_phase: world.element.dataset.phase,
          growth_after_the_sky_cleared: growth_of(world),
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        growth_before_finish: "grown",
        sky_phase: "stopped",
        growth_after_the_sky_cleared: "grown",
      })),
    );
  });
});

describe("The visual shelf", () => {
  test("The person chooses a visual on the shelf, which is the selection on the waiting screen.", () => {
    const chosen: Thinking_visual[] = [];
    const shelf = mount_shelf((visual) => {
      chosen.push(visual);
    });
    const chosen_before_the_click = chosen.length;
    button_with_caption(shelf, "Fluffy").click();
    const world = track_visual(chosen[0].create(stub_visual_context) as Active_clouds_in_the_sky);
    expect({
      chosen_before_the_click,
      chosen_count: chosen.length,
      chosen_world_id: chosen[0].world_id,
      chosen_settings: world.read_settings(),
    }).toEqual({
      chosen_before_the_click: 0,
      chosen_count: 1,
      chosen_world_id: "clouds_in_the_sky",
      chosen_settings: shipped_cloud_modes().find((mode) => mode.style_id === "fluffy")?.settings,
    });
  });

  test("Every selectable visual is one button.", async () => {
    const shelf = mount_shelf();
    const captions_without_custom_styles = shelf_buttons(shelf).map(caption_of);
    await save_custom_style({ display_name: "Dusk" });
    expect({
      captions_without_custom_styles,
      buttons_with_a_custom_style: shelf_buttons(shelf).length,
      elements_that_are_not_buttons: shelf.querySelectorAll("a, input, select, textarea").length,
    }).toEqual({
      captions_without_custom_styles: ["Blank screen", "Cartoon", "Fluffy", "Turbulent", "Gooey", "Natural", "Natural (WebGL)"],
      buttons_with_a_custom_style: 8,
      elements_that_are_not_buttons: 0,
    });
  });

  test("Each button shows an image with its caption beneath.", async () => {
    await save_custom_style({ display_name: "Dusk" });
    const shelf = mount_shelf();
    const buttons = shelf_buttons(shelf);
    expect({
      image_comes_before_caption: buttons.map((button) => {
        const children = Array.from(button.children);
        return (
          children.findIndex((child) => child.matches(".thinking-visual-shelf__image")) <
          children.findIndex((child) => child.matches(".thinking-visual-shelf__caption"))
        );
      }),
      direction: buttons.map((button) => declared_value("thinking_visual_shelf.css", button, "flex-direction")),
    }).toEqual({
      image_comes_before_caption: buttons.map(() => true),
      direction: buttons.map(() => "column"),
    });
  });

  test("The top band of the shelf holds the shipped styles, clustered by world in fixed order.", async () => {
    const shelf = mount_shelf();
    const clustered_world_names = (): string[][] =>
      shelf_clusters(shelf).map((cluster) => shelf_buttons(cluster).map((button) => icon_of(button).getAttribute("title") ?? ""));
    const before_custom_style = clustered_world_names();
    await save_custom_style({ display_name: "Dusk" });
    const top_band = shelf.firstElementChild as HTMLElement;
    expect({
      worlds_in_each_cluster: before_custom_style.map((names) => Array.from(new Set(names))),
      buttons_per_cluster: before_custom_style.map((names) => names.length),
      clusters_are_in_the_top_band: shelf_clusters(shelf).every((cluster) => cluster.parentElement === top_band),
      same_order_with_a_custom_style: clustered_world_names(),
    }).toEqual({
      worlds_in_each_cluster: thinking_visuals.map((world) => [world.display_name]),
      buttons_per_cluster: [1, shipped_cloud_modes().length, shipped_fractal_styles().length, shipped_fractal_WebGL_styles().length],
      clusters_are_in_the_top_band: true,
      same_order_with_a_custom_style: before_custom_style,
    });
  });

  test("The bottom band of the shelf holds the custom styles, all worlds intermixed in creation order.", async () => {
    const shelf = mount_shelf();
    await save_custom_styles_in_creation_order([
      { display_name: "First sky", world_id: "clouds_in_the_sky" },
      { display_name: "Second haze", world_id: "fractal_clouds", settings: default_fractal_clouds_settings() },
      { display_name: "Third sky", world_id: "clouds_in_the_sky" },
      { display_name: "Fourth haze", world_id: "fractal_clouds_WebGL", settings: default_fractal_clouds_WebGL_settings() },
    ]);
    const bottom_band = custom_band_of(shelf);
    expect(bottom_band ? shelf_buttons(bottom_band).map((button) => caption_of(button)) : null).toEqual([
      "First sky",
      "Second haze",
      "Third sky",
      "Fourth haze",
    ]);
  });

  test("A thin seam between the two bands shows once a custom style exists.", async () => {
    const shelf = mount_shelf();
    const seams_without_custom_style = shelf.querySelectorAll(".thinking-visual-shelf__seam").length;
    await save_custom_style({ display_name: "Dusk" });
    const seam = element_of<HTMLElement>(shelf, ".thinking-visual-shelf__seam");
    expect({
      seams_without_custom_style,
      seam_follows_the_top_band: seam.previousElementSibling === shelf.firstElementChild,
      seam_precedes_the_bottom_band: seam.nextElementSibling === custom_band_of(shelf),
      seam_is_thin: parseFloat(declared_value("thinking_visual_shelf.css", seam, "height")) <= 2,
    }).toEqual({
      seams_without_custom_style: 0,
      seam_follows_the_top_band: true,
      seam_precedes_the_bottom_band: true,
      seam_is_thin: true,
    });
  });

  test("Every shipped button keeps its place when a new custom style is added.", async () => {
    const shelf = mount_shelf();
    const places_of_shipped_buttons = (): Array<[number, number, string]> =>
      shelf_clusters(shelf).flatMap((cluster, cluster_position) =>
        shelf_buttons(cluster).map((button, button_position): [number, number, string] => [
          cluster_position,
          button_position,
          caption_of(button),
        ]),
      );
    const before = places_of_shipped_buttons();
    await save_custom_style({ display_name: "Dusk" });
    expect({ before_has_buttons: before.length > 0, after: places_of_shipped_buttons() }).toEqual({
      before_has_buttons: true,
      after: before,
    });
  });

  test("The blank screen's button shows a swatch of the current colour.", () => {
    const swatch_colour_of_shelf = (): string => {
      const shelf = mount_shelf();
      const blank_screen_name = thinking_visuals.find((world) => world.world_id === "blank_screen")?.display_name;
      const blank_screen_button = shelf_buttons(shelf).find((button) => icon_of(button).getAttribute("title") === blank_screen_name);
      const source = blank_screen_button ? image_source_of(blank_screen_button) : "";
      const markup = decodeURIComponent(source.slice(source.indexOf(",") + 1));
      return /fill="(#[0-9a-f]{6})"/.exec(markup)?.[1] ?? "";
    };
    write_blank_screen_color("#aa5500");
    const first = swatch_colour_of_shelf();
    write_blank_screen_color("#112233");
    const second = swatch_colour_of_shelf();
    expect({ first, second }).toEqual({ first: "#aa5500", second: "#112233" });
  });

  test("Every shipped style's button shows its own prepared image (`{world_id}_{style_id}`).", () => {
    const shelf = mount_shelf();
    const clusters = shelf_clusters(shelf);
    const styled_worlds: Array<{ world_id: string; style_ids: string[] }> = [
      { world_id: "clouds_in_the_sky", style_ids: shipped_cloud_modes().map((mode) => mode.style_id) },
      { world_id: "fractal_clouds", style_ids: shipped_fractal_styles().map((style) => style.style_id) },
      { world_id: "fractal_clouds_WebGL", style_ids: shipped_fractal_WebGL_styles().map((style) => style.style_id) },
    ];
    const shown_image_stems = styled_worlds.flatMap((styled_world) => {
      const cluster_position = thinking_visuals.findIndex((world) => world.world_id === styled_world.world_id);
      return shelf_buttons(clusters[cluster_position]).map((button) => image_stem_of(image_source_of(button)));
    });
    expect(shown_image_stems).toEqual(
      styled_worlds.flatMap((styled_world) => styled_world.style_ids.map((style_id) => `${styled_world.world_id}_${style_id}`)),
    );
  });

  test("When a shipped style's prepared image is missing, its button shows the shared `Mode_placeholder` image in place of it.", async () => {
    vi.resetModules();
    vi.doMock("../../generated/thinking_visuals/clouds_in_the_sky_cartoon.avif?url", () => ({ default: undefined }));
    const shelf_module = await import("@src/thinking_visuals/thinking_visual_shelf");
    const catalog_module = await import("@src/thinking_visuals/thinking_visual_catalog");
    const clouds_world = catalog_module.thinking_visuals.find((world) => world.world_id === "clouds_in_the_sky");
    const shown_image_stems = clouds_world
      ? shelf_module.shipped_buttons_for_world(clouds_world).map((button) => image_stem_of(button.image_url))
      : [];
    vi.doUnmock("../../generated/thinking_visuals/clouds_in_the_sky_cartoon.avif?url");
    vi.resetModules();
    expect(shown_image_stems).toEqual([
      "Mode_placeholder",
      "clouds_in_the_sky_fluffy",
      "clouds_in_the_sky_turbulent",
      "clouds_in_the_sky_gooey",
    ]);
  });

  test("A custom style's button shows its emblem.", async () => {
    const emblem = new Blob(["dusk-emblem"], { type: "image/webp" });
    vi.spyOn(URL, "createObjectURL").mockImplementation((object) => (object === emblem ? "blob:dusk-emblem" : "blob:another-emblem"));
    const shelf = mount_shelf();
    await save_custom_style({ display_name: "Dusk", image_blob: emblem });
    const bottom_band = custom_band_of(shelf);
    expect(bottom_band ? shelf_buttons(bottom_band).map((button) => image_source_of(button)) : null).toEqual(["blob:dusk-emblem"]);
  });

  test("The emblem is a 128 px thumbnail.", async () => {
    const outcome_promise = begin_save_new(document.body, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const dialog = dialog_parts_in(document.body);
    enter_name(dialog, "Dusk");
    dialog.save.click();
    await outcome_promise;
    expect(emblem_capture.canvases.map((canvas) => [canvas.width, canvas.height])).toEqual([[128, 128]]);
  });

  test("Every button also shows its world's `hint_icon` in the corner.", async () => {
    await save_custom_styles_in_creation_order([
      { display_name: "Dusk", world_id: "clouds_in_the_sky" },
      { display_name: "Haze", world_id: "fractal_clouds", settings: default_fractal_clouds_settings() },
    ]);
    const shelf = mount_shelf();
    const hint_icon_of_world = (display_name: string): string | undefined =>
      thinking_visuals.find((world) => world.display_name === display_name)?.hint_icon;
    const buttons = shelf_buttons(shelf);
    expect({
      icons_shown: buttons.map((button) => icon_of(button).textContent),
      icon_positions: buttons.map((button) => declared_value("thinking_visual_shelf.css", icon_of(button), "position")),
      icon_corner: anchored_sides("thinking_visual_shelf.css", icon_of(buttons[0])),
    }).toEqual({
      icons_shown: buttons.map((button) => hint_icon_of_world(icon_of(button).getAttribute("title") ?? "")),
      icon_positions: buttons.map(() => "absolute"),
      icon_corner: ["left", "top"],
    });
  });

  test("The world's `display_name` is the tooltip of the `hint_icon`.", async () => {
    await save_custom_style({ display_name: "Haze", world_id: "fractal_clouds", settings: default_fractal_clouds_settings() });
    const shelf = mount_shelf();
    const bottom_band = custom_band_of(shelf);
    const tooltips_by_cluster = shelf_clusters(shelf).map((cluster) => shelf_buttons(cluster).map((button) => icon_of(button).title));
    expect({
      tooltips_by_cluster,
      tooltips_of_custom_styles: bottom_band ? shelf_buttons(bottom_band).map((button) => icon_of(button).title) : null,
    }).toEqual({
      tooltips_by_cluster: tooltips_by_cluster.map((tooltips, position) => tooltips.map(() => thinking_visuals[position].display_name)),
      tooltips_of_custom_styles: ["Fractal clouds"],
    });
  });

  test("The `hint_icon` pins its colour instead of using the theme tokens.", () => {
    const shelf = mount_shelf();
    const icon = icon_of(shelf_buttons(shelf)[0]);
    const colour = declared_value("thinking_visual_shelf.css", icon, "color");
    expect({ colour_is_declared: colour !== "", colour_is_a_theme_token: colour.includes("var(") }).toEqual({
      colour_is_declared: true,
      colour_is_a_theme_token: false,
    });
  });

  test("The `hint_icon` pins an emoji font family instead of using the theme tokens.", () => {
    const shelf = mount_shelf();
    const icon = icon_of(shelf_buttons(shelf)[0]);
    const font_family = declared_value("thinking_visual_shelf.css", icon, "font-family");
    expect({ names_an_emoji_font: /emoji/i.test(font_family), font_is_a_theme_token: font_family.includes("var(") }).toEqual({
      names_an_emoji_font: true,
      font_is_a_theme_token: false,
    });
  });

  test("In the `hint_icon`, a symbol that has a text form carries the emoji variation selector (`U+FE0F`).", () => {
    const emoji_variation_selector = String.fromCodePoint(0xfe0f);
    // Symbols that default to text presentation have a text form; so do the emoji of the Basic Multilingual Plane, which Unicode defines text sequences for.
    const has_text_form = (symbol: string): boolean =>
      /\p{Extended_Pictographic}/u.test(symbol) && (!/\p{Emoji_Presentation}/u.test(symbol) || (symbol.codePointAt(0) ?? 0) < 0x10000);
    const symbols = [...thinking_visuals, ...parked_thinking_visuals].flatMap((world) => {
      const code_points = Array.from(world.hint_icon);
      return code_points.map((symbol, position) => ({
        symbol,
        has_text_form: has_text_form(symbol),
        selector_follows: code_points[position + 1] === emoji_variation_selector,
      }));
    });
    expect({
      symbols_with_a_text_form_exist: symbols.some((entry) => entry.has_text_form),
      symbols_missing_the_selector: symbols.filter((entry) => entry.has_text_form && !entry.selector_follows).map((entry) => entry.symbol),
    }).toEqual({ symbols_with_a_text_form_exist: true, symbols_missing_the_selector: [] });
  });

  test("Every shipped button carries a fixed shelf hotkey.", () => {
    const hotkeys_of_shelf = (): Array<string | undefined> => shelf_buttons(mount_shelf()).map((button) => button.dataset.thinkingVisualHotkey);
    const first = hotkeys_of_shelf();
    document.body.replaceChildren();
    const second = hotkeys_of_shelf();
    expect({
      every_button_has_a_hotkey: first.length > 0 && first.every((hotkey) => hotkey !== undefined && hotkey !== ""),
      same_hotkeys_on_every_build: second,
    }).toEqual({ every_button_has_a_hotkey: true, same_hotkeys_on_every_build: first });
  });

  test("A custom style carries the hotkey the person gave it.", async () => {
    await save_custom_style({ display_name: "Dusk", hotkey: "q" });
    const bottom_band = custom_band_of(mount_shelf());
    expect(bottom_band ? shelf_buttons(bottom_band).map((button) => button.dataset.thinkingVisualHotkey) : null).toEqual(["q"]);
  });

  test("A custom style the person gave no hotkey carries none.", async () => {
    await save_custom_style({ display_name: "Dusk" });
    const bottom_band = custom_band_of(mount_shelf());
    const button = bottom_band ? shelf_buttons(bottom_band)[0] : undefined;
    expect({ carries_a_hotkey: button?.hasAttribute("data-thinking-visual-hotkey"), caption: button ? caption_of(button) : null }).toEqual({
      carries_a_hotkey: false,
      caption: "Dusk",
    });
  });

  test("A shelf hotkey is one letter or one decimal digit.", () => {
    const entries = ["a", "Z", "7", "é", "-", " ", "ab", "12"];
    expect({
      verdicts: entries.map((entry) => judge_hotkey_entry(entry, new Map()).kind),
      empty_entry: judge_hotkey_entry("", new Map()).kind,
      normalised: entries.map((entry) => hotkey_from_character(entry)),
    }).toEqual({
      verdicts: ["accepted", "accepted", "accepted", "accepted", "not_letter_or_digit", "not_letter_or_digit", "not_letter_or_digit", "not_letter_or_digit"],
      empty_entry: "none",
      normalised: ["a", "z", "7", "é", null, null, null, null],
    });
  });

  test("A shelf hotkey is stored in lower case.", async () => {
    const outcome_promise = begin_save_new(document.body, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const dialog = dialog_parts_in(document.body);
    enter_name(dialog, "Dusk");
    press_hotkey_field(dialog, "Q");
    dialog.save.click();
    await outcome_promise;
    const shipped_hotkeys = [
      shipped_hotkey_for("blank_screen", undefined),
      ...shipped_cloud_modes().map((mode) => shipped_hotkey_for("clouds_in_the_sky", mode.style_id)),
      ...shipped_fractal_styles().map((style) => shipped_hotkey_for("fractal_clouds", style.style_id)),
      ...shipped_fractal_WebGL_styles().map((style) => shipped_hotkey_for("fractal_clouds_WebGL", style.style_id)),
    ];
    expect({
      every_shipped_hotkey_is_lower_case: shipped_hotkeys.every((hotkey) => hotkey !== undefined && hotkey === hotkey.toLowerCase()),
      saved_hotkeys: all_custom_styles().map((entry) => entry.hotkey),
    }).toEqual({ every_shipped_hotkey_is_lower_case: true, saved_hotkeys: ["q"] });
  });

  test("A shelf hotkey is unique among the buttons of the shelf.", async () => {
    await save_custom_style({ display_name: "Dusk", hotkey: "q" });
    const shelf = mount_shelf();
    const hotkeys = shelf_buttons(shelf).map((button) => button.dataset.thinkingVisualHotkey);
    const outcome_promise = begin_save_new(document.body, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const dialog = dialog_parts_in(document.body);
    enter_name(dialog, "Haze");
    const verdict_after_pressing = (key: string): { rejected: string | undefined; save_disabled: boolean } => {
      press_hotkey_field(dialog, key);
      return { rejected: dialog.hotkey.dataset.rejected, save_disabled: dialog.save.disabled };
    };
    const shipped_key = shipped_hotkey_for("blank_screen", undefined) ?? "";
    const results = {
      every_hotkey_on_the_shelf_is_distinct: new Set(hotkeys).size === hotkeys.length,
      shipped_key_is_refused: verdict_after_pressing(shipped_key),
      custom_key_is_refused: verdict_after_pressing("q"),
      free_key_is_accepted: verdict_after_pressing("9"),
    };
    dialog.cancel.click();
    await outcome_promise;
    expect(results).toEqual({
      every_hotkey_on_the_shelf_is_distinct: true,
      shipped_key_is_refused: { rejected: "true", save_disabled: true },
      custom_key_is_refused: { rejected: "true", save_disabled: true },
      free_key_is_accepted: { rejected: "false", save_disabled: false },
    });
  });

  test("The button carries the hotkey as `data-thinking-visual-hotkey`.", async () => {
    await save_custom_style({ display_name: "Dusk", hotkey: "q" });
    const shelf = mount_shelf();
    const bottom_band = custom_band_of(shelf);
    expect({
      custom_button: bottom_band ? shelf_buttons(bottom_band)[0].getAttribute("data-thinking-visual-hotkey") : null,
      shipped_buttons_without_the_attribute: shelf_clusters(shelf)
        .flatMap((cluster) => shelf_buttons(cluster))
        .filter((button) => !button.hasAttribute("data-thinking-visual-hotkey")).length,
    }).toEqual({ custom_button: "q", shipped_buttons_without_the_attribute: 0 });
  });

  test("In `caption_with_hotkey`, when the caption contains the key, its first matching character, compared without regard to case, is bold.", async () => {
    await save_custom_style({ display_name: "bAnana", hotkey: "a" });
    const bottom_band = custom_band_of(mount_shelf());
    const caption = bottom_band ? element_of(bottom_band, ".thinking-visual-shelf__caption") : null;
    const bold_part = caption ? element_of(caption, ".thinking-visual-shelf__hotkey") : null;
    expect({
      function_parts: caption_with_hotkey("bAnana", "a"),
      text_before_bold_part: bold_part?.previousSibling?.textContent,
      bold_text: bold_part?.textContent,
      text_after_bold_part: bold_part?.nextSibling?.textContent,
      bold_part_is_bold: bold_part ? is_bold("thinking_visual_shelf.css", bold_part) : null,
      text_around_it_is_bold: caption ? is_bold("thinking_visual_shelf.css", caption) : null,
    }).toEqual({
      function_parts: { kind: "marked", before: "b", marked: "A", after: "nana" },
      text_before_bold_part: "b",
      bold_text: "A",
      text_after_bold_part: "nana",
      bold_part_is_bold: true,
      text_around_it_is_bold: false,
    });
  });

  test('In `caption_with_hotkey`, when the caption does not contain the key, " (X)" follows the caption in normal weight, with X the key in upper case.', async () => {
    await save_custom_style({ display_name: "Dusk", hotkey: "q" });
    const bottom_band = custom_band_of(mount_shelf());
    const caption = bottom_band ? element_of(bottom_band, ".thinking-visual-shelf__caption") : null;
    const suffix = caption ? element_of(caption, ".thinking-visual-shelf__hotkey-suffix") : null;
    expect({
      function_parts: caption_with_hotkey("Dusk", "q"),
      caption_text: caption?.textContent,
      suffix_text: suffix?.textContent,
      suffix_is_bold: suffix ? is_bold("thinking_visual_shelf.css", suffix) : null,
    }).toEqual({
      function_parts: { kind: "appended", caption: "Dusk", suffix: " (Q)" },
      caption_text: "Dusk (Q)",
      suffix_text: " (Q)",
      suffix_is_bold: false,
    });
  });

  test("In `caption_with_hotkey`, when the caption does not contain the key and the key's upper case is longer than one character, X is the key in its own case.", async () => {
    await save_custom_style({ display_name: "Dusk", hotkey: "ß" });
    const bottom_band = custom_band_of(mount_shelf());
    expect({
      function_parts: caption_with_hotkey("Dusk", "ß"),
      shown_caption: bottom_band ? caption_of(shelf_buttons(bottom_band)[0]) : null,
    }).toEqual({
      function_parts: { kind: "appended", caption: "Dusk", suffix: " (ß)" },
      shown_caption: "Dusk (ß)",
    });
  });

  test("Every caption part enters as text, never as markup.", async () => {
    await save_custom_styles_in_creation_order([
      { display_name: "<b>x</b>", hotkey: "x" },
      { display_name: "<i>y</i>", hotkey: "q" },
    ]);
    const bottom_band = custom_band_of(mount_shelf());
    const captions = bottom_band ? shelf_buttons(bottom_band).map((button) => element_of(button, ".thinking-visual-shelf__caption")) : [];
    expect({
      texts: captions.map((caption) => caption.textContent),
      markup_elements: captions.map((caption) => caption.querySelectorAll("b, i, img").length),
    }).toEqual({ texts: ["<b>x</b>", "<i>y</i> (Q)"], markup_elements: [0, 0] });
  });
});

describe("The panels", () => {
  test("Each cloud world has the Meadow panel in the top-left corner.", () => {
    const panels = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => ({
        world_id: definition.world_id,
        meadow_panels: shadow_of(world).querySelectorAll(".world-panel--meadow").length,
        anchored_sides: anchored_sides("world_panels.css", panel_element(world, "meadow")),
      })),
    );
    expect(panels).toEqual(
      cloud_world_definitions.map((definition) => ({ world_id: definition.world_id, meadow_panels: 1, anchored_sides: ["left", "top"] })),
    );
  });

  test("Each cloud world has the Clouds panel in the bottom-right corner.", () => {
    const panels = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => ({
        world_id: definition.world_id,
        clouds_panels: shadow_of(world).querySelectorAll(".world-panel--clouds").length,
        anchored_sides: anchored_sides("world_panels.css", panel_element(world, "clouds")),
      })),
    );
    expect(panels).toEqual(
      cloud_world_definitions.map((definition) => ({ world_id: definition.world_id, clouds_panels: 1, anchored_sides: ["bottom", "right"] })),
    );
  });

  test("Each cloud world has the actions panel centered on the top edge.", () => {
    const panels = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        const actions_panel = panel_element(world, "actions");
        return {
          world_id: definition.world_id,
          actions_panels: shadow_of(world).querySelectorAll(".world-panel--actions").length,
          anchored_sides: anchored_sides("world_panels.css", actions_panel),
          left: declared_value("world_panels.css", actions_panel, "left"),
          shift: declared_value("world_panels.css", actions_panel, "transform"),
        };
      }),
    );
    expect(panels).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        actions_panels: 1,
        anchored_sides: ["left", "top"],
        left: "50%",
        shift: "translateX(-50%)",
      })),
    );
  });

  test("A world opens with the settings panels closed.", () => {
    const states = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => ({
        world_id: definition.world_id,
        open_panels: world.read_open_panels(),
        meadow_hidden: panel_element(world, "meadow").hidden,
        clouds_hidden: panel_element(world, "clouds").hidden,
      })),
    );
    expect(states).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        open_panels: [],
        meadow_hidden: true,
        clouds_hidden: true,
      })),
    );
  });

  test("`M` toggles the Meadow panel.", () => {
    const sequences = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        press_key("m");
        const after_first_press = world.read_open_panels();
        press_key("M");
        return { world_id: definition.world_id, after_first_press, after_second_press: world.read_open_panels() };
      }),
    );
    expect(sequences).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        after_first_press: ["meadow"],
        after_second_press: [],
      })),
    );
  });

  test("`C` toggles the Clouds panel.", () => {
    const sequences = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        press_key("c");
        const after_first_press = world.read_open_panels();
        press_key("C");
        return { world_id: definition.world_id, after_first_press, after_second_press: world.read_open_panels() };
      }),
    );
    expect(sequences).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        after_first_press: ["clouds"],
        after_second_press: [],
      })),
    );
  });

  test("The actions panel shows while at least one settings panel is open.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        const actions_panel = panel_element(world, "actions");
        const hidden_states = [actions_panel.hidden];
        for (const key of ["m", "c", "m", "c"]) {
          press_key(key);
          hidden_states.push(actions_panel.hidden);
        }
        return { world_id: definition.world_id, hidden_states };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        hidden_states: [true, false, false, false, true],
      })),
    );
  });

  test("While a settings panel is open, a frame-rate readout shows in the world's bottom-left corner.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        const readout = element_of<HTMLElement>(shadow_of(world), ".fps-counter");
        const active_while_closed = readout.dataset.active;
        press_key("c");
        const active_while_open = readout.dataset.active;
        press_key("c");
        return {
          world_id: definition.world_id,
          active_while_closed,
          active_while_open,
          active_after_closing: readout.dataset.active,
          anchored_sides: anchored_sides("fps_counter.css", readout),
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        active_while_closed: "false",
        active_while_open: "true",
        active_after_closing: "false",
        anchored_sides: ["bottom", "left"],
      })),
    );
  });

  test("A settings panel shows its friendly controls.", () => {
    const shown = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        world.open_panels(["meadow", "clouds"]);
        return {
          world_id: definition.world_id,
          meadow: visible_row_labels(world, "meadow"),
          clouds: visible_row_labels(world, "clouds"),
        };
      }),
    );
    expect(shown).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        meadow: controls_of(definition.world_id, "meadow").filter((control) => control.friendly).map((control) => control.label),
        clouds: controls_of(definition.world_id, "clouds").filter((control) => control.friendly).map((control) => control.label),
      })),
    );
  });

  test("While the world's expert flag is on, a settings panel shows its expert controls as well.", () => {
    const shown = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        world.open_panels(["meadow", "clouds"]);
        press_key("e");
        return {
          world_id: definition.world_id,
          meadow: visible_row_labels(world, "meadow"),
          clouds: visible_row_labels(world, "clouds"),
        };
      }),
    );
    expect(shown).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        meadow: controls_of(definition.world_id, "meadow").map((control) => control.label),
        clouds: controls_of(definition.world_id, "clouds").map((control) => control.label),
      })),
    );
  });

  test("The expert controls take their places among the friendly controls in the panel's order.", () => {
    const shown = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        world.open_panels(["meadow", "clouds"]);
        press_key("e");
        return {
          world_id: definition.world_id,
          meadow_order: panel_rows(world, "meadow").map(row_label),
          clouds_order: panel_rows(world, "clouds").map(row_label),
        };
      }),
    );
    const expert_control_comes_before_a_friendly_one = (controls: Control_summary[]): boolean =>
      controls.some((control, position) => !control.friendly && controls.slice(position + 1).some((later) => later.friendly));
    expect({
      shown,
      expert_controls_are_interleaved: cloud_world_definitions.map((definition) =>
        (["meadow", "clouds"] as const).some((panel) => expert_control_comes_before_a_friendly_one(controls_of(definition.world_id, panel))),
      ),
    }).toEqual({
      shown: cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        meadow_order: controls_of(definition.world_id, "meadow").map((control) => control.label),
        clouds_order: controls_of(definition.world_id, "clouds").map((control) => control.label),
      })),
      expert_controls_are_interleaved: cloud_world_definitions.map(() => true),
    });
  });

  test("The friendly controls shift when the expert controls appear.", () => {
    const panels = ["meadow", "clouds"] as const;
    const shifts = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        world.open_panels([...panels]);
        const labels_without_experts = panels.map((panel) => visible_row_labels(world, panel));
        press_key("e");
        const labels_with_experts = panels.map((panel) => visible_row_labels(world, panel));
        return panels.map((panel, panel_position) =>
          controls_of(definition.world_id, panel)
            .filter((control) => control.friendly)
            .map(
              (control) =>
                labels_with_experts[panel_position].indexOf(control.label) - labels_without_experts[panel_position].indexOf(control.label),
            ),
        );
      }),
    );
    const expert_controls_before = (world_id: Cloud_world_id, panel: Panel_id): number[] => {
      const controls = controls_of(world_id, panel);
      return controls
        .map((control, position) => ({ control, position }))
        .filter(({ control }) => control.friendly)
        .map(({ position }) => controls.slice(0, position).filter((earlier) => !earlier.friendly).length);
    };
    expect({
      shifts,
      some_friendly_control_shifts: shifts.flat(2).some((shift) => shift > 0),
    }).toEqual({
      shifts: cloud_world_definitions.map((definition) => panels.map((panel) => expert_controls_before(definition.world_id, panel))),
      some_friendly_control_shifts: true,
    });
  });

  test("`E` toggles the world's expert flag for all its panels at once.", () => {
    const expert_rows_shown = (world: Cloud_world, world_id: Cloud_world_id): number =>
      (["meadow", "clouds"] as const).reduce((total, panel) => {
        const expert_labels = controls_of(world_id, panel).filter((control) => !control.friendly).map((control) => control.label);
        return total + visible_row_labels(world, panel).filter((label) => expert_labels.includes(label)).length;
      }, 0);
    const sequences = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        world.open_panels(["meadow", "clouds"]);
        const before = expert_rows_shown(world, definition.world_id);
        press_key("e");
        const after_first_press = expert_rows_shown(world, definition.world_id);
        press_key("E");
        return { world_id: definition.world_id, before, after_first_press, after_second_press: expert_rows_shown(world, definition.world_id) };
      }),
    );
    expect(sequences).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        before: 0,
        after_first_press: (["meadow", "clouds"] as const).reduce(
          (total, panel) => total + controls_of(definition.world_id, panel).filter((control) => !control.friendly).length,
          0,
        ),
        after_second_press: 0,
      })),
    );
  });

  test("The expert flag starts off.", () => {
    const flags = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        world.open_panels(["meadow", "clouds"]);
        return {
          world_id: definition.world_id,
          every_expert_row_hidden: (["meadow", "clouds"] as const).every((panel) => {
            const expert_labels = controls_of(definition.world_id, panel).filter((control) => !control.friendly).map((control) => control.label);
            return expert_labels.length > 0 && !visible_row_labels(world, panel).some((label) => expert_labels.includes(label));
          }),
        };
      }),
    );
    expect({ flags, stored_flags: localStorage.getItem("otis_dio_expert_world_ids") }).toEqual({
      flags: cloud_world_definitions.map((definition) => ({ world_id: definition.world_id, every_expert_row_hidden: true })),
      stored_flags: null,
    });
  });

  test("The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.", () => {
    const shows_expert_controls_on_opening = (world_id: Cloud_world_id): boolean =>
      with_cloud_world(world_id, (world) => {
        world.open_panels(["meadow"]);
        const expert_labels = controls_of(world_id, "meadow").filter((control) => !control.friendly).map((control) => control.label);
        return visible_row_labels(world, "meadow").some((label) => expert_labels.includes(label));
      });
    const expert_on_first_opening = cloud_world_definitions.map((definition) => shows_expert_controls_on_opening(definition.world_id));
    const stored_after_each_toggle = cloud_world_definitions.map((definition) => {
      with_cloud_world(definition.world_id, () => press_key("e"));
      return localStorage.getItem("otis_dio_expert_world_ids");
    });
    const expert_on_second_opening = cloud_world_definitions.map((definition) => shows_expert_controls_on_opening(definition.world_id));
    expect({ expert_on_first_opening, stored_after_each_toggle, expert_on_second_opening }).toEqual({
      expert_on_first_opening: [false, false, false],
      stored_after_each_toggle: [
        '["clouds_in_the_sky"]',
        '["clouds_in_the_sky","fractal_clouds"]',
        '["clouds_in_the_sky","fractal_clouds","fractal_clouds_WebGL"]',
      ],
      expert_on_second_opening: [true, true, true],
    });
  });

  test("While a settings panel is open, the person can edit the Settings.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        const tuft_row = row_of_field(world, definition.world_id, "meadow", "field_tuft_count");
        const meadow_hidden_when_closed = panel_element(world, "meadow").hidden;
        world.open_panels(["meadow"]);
        set_range_value(tuft_row, 250);
        return {
          world_id: definition.world_id,
          meadow_hidden_when_closed,
          meadow_hidden_while_open: panel_element(world, "meadow").hidden,
          edited_value: world.read_settings().field_tuft_count,
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        meadow_hidden_when_closed: true,
        meadow_hidden_while_open: false,
        edited_value: 250,
      })),
    );
  });

  test("While a settings panel is open, the scene is completed and frozen.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.start();
        advance_frames(40);
        const growth_before_opening = growth_of(world);
        world.open_panels(["meadow"]);
        advance_frames(1);
        const placements_when_opened = cloud_placements(definition.world_id, world);
        advance_frames(10);
        return {
          world_id: definition.world_id,
          growth_before_opening,
          growth_while_open: growth_of(world),
          clouds_exist: placements_when_opened.length > 0,
          clouds_stay_where_they_are: cloud_placements(definition.world_id, world).join("|") === placements_when_opened.join("|"),
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        growth_before_opening: "growing",
        growth_while_open: "grown",
        clouds_exist: true,
        clouds_stay_where_they_are: true,
      })),
    );
  });

  test("Every control applies live.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        world.open_panels(["meadow", "clouds"]);
        press_key("e");
        set_range_value(row_of_field(world, definition.world_id, "meadow", "field_tuft_count"), 250);
        const near_fringe = element_of<HTMLInputElement>(row_of_field(world, definition.world_id, "meadow", "near_fringe_enabled"), "input");
        near_fringe.checked = true;
        near_fringe.dispatchEvent(new Event("change", { bubbles: true }));
        set_range_value(row_of_field(world, definition.world_id, "meadow", "field_blades_per_tuft_max"), 12, 1);
        for (const select of Array.from(shadow_of(world).querySelectorAll<HTMLSelectElement>(".world-panel__select"))) {
          select.value = select.options[select.options.length - 1].value;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
        const settings = world.read_settings();
        return {
          world_id: definition.world_id,
          field_tuft_count: settings.field_tuft_count,
          near_fringe_enabled: settings.near_fringe_enabled,
          field_blades_per_tuft_max: settings.field_blades_per_tuft_max,
          ...("blend" in settings ? { silhouette: settings.silhouette, blend: settings.blend } : {}),
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        field_tuft_count: 250,
        near_fringe_enabled: true,
        field_blades_per_tuft_max: 12,
        ...(definition.world_id === "clouds_in_the_sky" ? { silhouette: "varied", blend: "luminosity" } : {}),
      })),
    );
  });

  test("The meadow stands full-grown while a panel is open.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.start();
        advance_frames(40);
        const before_opening = growth_of(world);
        world.open_panels(["clouds"]);
        return { world_id: definition.world_id, before_opening, while_open: growth_of(world) };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({ world_id: definition.world_id, before_opening: "growing", while_open: "grown" })),
    );
  });

  test("The meadow returns to its growth when the last panel closes.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.start();
        advance_frames(40);
        world.open_panels(["meadow", "clouds"]);
        const with_two_panels_open = growth_of(world);
        world.open_panels(["clouds"]);
        const with_one_panel_closed = growth_of(world);
        world.open_panels([]);
        return { world_id: definition.world_id, with_two_panels_open, with_one_panel_closed, with_all_panels_closed: growth_of(world) };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        with_two_panels_open: "grown",
        with_one_panel_closed: "grown",
        with_all_panels_closed: "growing",
      })),
    );
  });

  test("While a settings panel is open, the clouds hold still.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.start();
        advance_frames(40);
        const before_closed_run = cloud_placements(definition.world_id, world);
        advance_frames(10);
        const after_closed_run = cloud_placements(definition.world_id, world);
        world.open_panels(["clouds"]);
        advance_frames(1);
        const before_open_run = cloud_placements(definition.world_id, world);
        advance_frames(10);
        return {
          world_id: definition.world_id,
          clouds_exist: before_open_run.length > 0,
          clouds_move_while_closed: after_closed_run.join("|") !== before_closed_run.join("|"),
          clouds_stay_while_open: cloud_placements(definition.world_id, world).join("|") === before_open_run.join("|"),
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        clouds_exist: true,
        clouds_move_while_closed: true,
        clouds_stay_while_open: true,
      })),
    );
  });

  test("A change of cloud count reconciles the population at once.", () => {
    const counts = [
      { world_id: "clouds_in_the_sky", decreased_to: 4, increased_to: 12 },
      { world_id: "fractal_clouds", decreased_to: 1, increased_to: 5 },
      { world_id: "fractal_clouds_WebGL", decreased_to: 1, increased_to: 5 },
    ] as const;
    const results = counts.map((count) =>
      with_cloud_world(count.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.open_panels(["clouds"]);
        const row = row_of_field(world, count.world_id, "clouds", "target_cloud_count");
        set_range_value(row, count.decreased_to);
        advance_frames(1);
        const after_decrease = cloud_count(count.world_id, world);
        set_range_value(row, count.increased_to);
        advance_frames(1);
        return { world_id: count.world_id, after_decrease, after_increase: cloud_count(count.world_id, world) };
      }),
    );
    expect(results).toEqual(
      counts.map((count) => ({ world_id: count.world_id, after_decrease: count.decreased_to, after_increase: count.increased_to })),
    );
  });

  test("Animate, in the Clouds panel, lets the clouds move.", () => {
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.start();
        advance_frames(40);
        world.open_panels(["clouds"]);
        const animate_toggle = element_of<HTMLButtonElement>(panel_element(world, "clouds"), "button[data-active]");
        advance_frames(1);
        const before_held_run = cloud_placements(definition.world_id, world);
        advance_frames(10);
        const held_clouds_stay = cloud_placements(definition.world_id, world).join("|") === before_held_run.join("|");
        animate_toggle.click();
        const before_animated_run = cloud_placements(definition.world_id, world);
        advance_frames(10);
        return {
          world_id: definition.world_id,
          held_clouds_stay,
          animate_is_on: animate_toggle.dataset.active,
          animated_clouds_move: cloud_placements(definition.world_id, world).join("|") !== before_animated_run.join("|"),
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        held_clouds_stay: true,
        animate_is_on: "true",
        animated_clouds_move: true,
      })),
    );
  });

  test("Respawn, in the Clouds panel, replaces the sky's clouds from the current Settings.", () => {
    const target_cloud_counts: Record<Cloud_world_id, number> = {
      clouds_in_the_sky: default_clouds_in_the_sky_settings().target_cloud_count,
      fractal_clouds: default_fractal_clouds_settings().target_cloud_count,
      fractal_clouds_WebGL: default_fractal_clouds_WebGL_settings().target_cloud_count,
    };
    const results = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) => {
        deliver_view_size(1000, 600);
        world.open_panels(["clouds"]);
        advance_frames(1);
        const old_clouds = cloud_elements(world);
        const old_sizes = cloud_sizes(definition.world_id, world);
        set_region_values(row_of_field(world, definition.world_id, "clouds", "scale_min"), 2.5, 2.5);
        button_with_label(panel_element(world, "clouds"), "Respawn").click();
        advance_frames(1);
        const new_sizes = cloud_sizes(definition.world_id, world);
        return {
          world_id: definition.world_id,
          cloud_count: new_sizes.length,
          no_old_cloud_element_is_left: old_clouds.every((cloud) => !cloud.isConnected),
          new_clouds_are_larger_than_the_old_ones: Math.min(...new_sizes) > Math.max(...old_sizes),
        };
      }),
    );
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        cloud_count: target_cloud_counts[definition.world_id],
        no_old_cloud_element_is_left: true,
        new_clouds_are_larger_than_the_old_ones: true,
      })),
    );
  });

  test("The actions panel carries New and Update.", () => {
    const labels = cloud_world_definitions.map((definition) =>
      with_cloud_world(definition.world_id, (world) =>
        Array.from(panel_element(world, "actions").querySelectorAll("button")).map((button) => (button.textContent ?? "").split(" ")[0]),
      ),
    );
    expect(labels).toEqual(cloud_world_definitions.map(() => ["New", "Update"]));
  });

  test("New saves the current Settings as a new custom style.", async () => {
    const results = [];
    for (const definition of cloud_world_definitions) {
      results.push(
        await with_cloud_world_async(definition.world_id, async (world) => {
          world.open_panels(["meadow"]);
          set_range_value(row_of_field(world, definition.world_id, "meadow", "field_tuft_count"), 250);
          button_with_label(panel_element(world, "actions"), "New").click();
          const dialog = dialog_parts_in(shadow_of(world));
          enter_name(dialog, "Evening");
          dialog.save.click();
          await wait_until(() => all_custom_styles().some((entry) => entry.world_id === definition.world_id));
          const saved = all_custom_styles().filter((entry) => entry.world_id === definition.world_id);
          return {
            world_id: definition.world_id,
            saved_names: saved.map((entry) => entry.display_name),
            saved_settings_are_the_current_settings: JSON.stringify(saved[0].settings) === JSON.stringify(world.read_settings()),
            edited_value_saved: (saved[0].settings as Meadow_settings).field_tuft_count,
          };
        }),
      );
    }
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        saved_names: ["Evening"],
        saved_settings_are_the_current_settings: true,
        edited_value_saved: 250,
      })),
    );
  });

  test("Update shows while the world runs a custom style it was started from.", async () => {
    const results = [];
    for (const definition of cloud_world_definitions) {
      const entry = await save_custom_style({
        display_name: "Dusk",
        world_id: definition.world_id,
        settings: default_settings_of(definition.world_id),
      });
      const shipped_world = open_cloud_world(definition.world_id);
      const custom_world = open_cloud_world(definition.world_id, { origin: "custom", style_id: entry.style_id });
      results.push({
        world_id: definition.world_id,
        hidden_when_started_from_a_shipped_style: update_button_of(shipped_world).hidden,
        hidden_when_started_from_a_custom_style: update_button_of(custom_world).hidden,
      });
    }
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        hidden_when_started_from_a_shipped_style: true,
        hidden_when_started_from_a_custom_style: false,
      })),
    );
  });

  test("Update shows while the world runs a custom style New has just saved.", async () => {
    const results = [];
    for (const definition of cloud_world_definitions) {
      results.push(
        await with_cloud_world_async(definition.world_id, async (world) => {
          world.open_panels(["meadow"]);
          const hidden_before_saving = update_button_of(world).hidden;
          button_with_label(panel_element(world, "actions"), "New").click();
          const dialog = dialog_parts_in(shadow_of(world));
          enter_name(dialog, "Evening");
          dialog.save.click();
          await wait_until(() => !update_button_of(world).hidden);
          return { world_id: definition.world_id, hidden_before_saving, hidden_after_saving: update_button_of(world).hidden };
        }),
      );
    }
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        hidden_before_saving: true,
        hidden_after_saving: false,
      })),
    );
  });

  test("Update saves the changes to the custom style the world runs.", async () => {
    const results = [];
    for (const definition of cloud_world_definitions) {
      const entry = await save_custom_style({
        display_name: "Dusk",
        world_id: definition.world_id,
        settings: default_settings_of(definition.world_id),
      });
      const world = open_cloud_world(definition.world_id, { origin: "custom", style_id: entry.style_id });
      world.open_panels(["meadow"]);
      set_range_value(row_of_field(world, definition.world_id, "meadow", "field_tuft_count"), 250);
      update_button_of(world).click();
      dialog_parts_in(shadow_of(world)).save.click();
      const tuft_count_of_saved_style = (): number | undefined =>
        (all_custom_styles().find((saved) => saved.style_id === entry.style_id)?.settings as Meadow_settings | undefined)?.field_tuft_count;
      await wait_until(() => tuft_count_of_saved_style() === 250);
      world.dispose();
      const styles_of_the_world = all_custom_styles().filter((saved) => saved.world_id === definition.world_id);
      results.push({
        world_id: definition.world_id,
        no_style_was_added_or_replaced: styles_of_the_world.length === 1 && styles_of_the_world[0].style_id === entry.style_id,
      });
    }
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({ world_id: definition.world_id, no_style_was_added_or_replaced: true })),
    );
  });

  test("When the dialog opened by Update deletes the style, Update hides again.", async () => {
    const results = [];
    for (const definition of cloud_world_definitions) {
      const entry = await save_custom_style({
        display_name: "Dusk",
        world_id: definition.world_id,
        settings: default_settings_of(definition.world_id),
      });
      const world = open_cloud_world(definition.world_id, { origin: "custom", style_id: entry.style_id });
      world.open_panels(["meadow"]);
      const hidden_before_deleting = update_button_of(world).hidden;
      update_button_of(world).click();
      const dialog = dialog_parts_in(shadow_of(world));
      dialog.delete_button?.click();
      dialog.delete_button?.click();
      await wait_until(() => update_button_of(world).hidden === true);
      world.dispose();
      results.push({
        world_id: definition.world_id,
        hidden_before_deleting,
        remaining_styles_of_the_world: all_custom_styles().filter((saved) => saved.world_id === definition.world_id).length,
      });
    }
    expect(results).toEqual(
      cloud_world_definitions.map((definition) => ({
        world_id: definition.world_id,
        hidden_before_deleting: false,
        remaining_styles_of_the_world: 0,
      })),
    );
  });
});

describe("Custom styles", () => {
  test("The custom style dialog saves a custom style.", async () => {
    const outcome_promise = begin_save_new(document.body, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const dialog = dialog_parts_in(document.body);
    enter_name(dialog, "Dusk");
    dialog.save.click();
    const outcome = await outcome_promise;
    expect({
      outcome: outcome.kind,
      saved_names: all_custom_styles().map((entry) => entry.display_name),
      stored_records: await count_records({ store_name: custom_styles_store_name }),
    }).toEqual({ outcome: "saved", saved_names: ["Dusk"], stored_records: 1 });
  });

  test("In the custom style dialog, the person names the style.", async () => {
    const result_promise = open_custom_style_dialog({
      host: document.body,
      world_id: "clouds_in_the_sky",
      settings: default_clouds_in_the_sky_settings(),
      mode: "create",
      hotkey_owners: new Map(),
    });
    const dialog = dialog_parts_in(document.body);
    const save_disabled_without_a_name = dialog.save.disabled;
    enter_name(dialog, "  Dusk over the harbour  ");
    const save_disabled_with_a_name = dialog.save.disabled;
    dialog.save.click();
    const result = await result_promise;
    expect({
      save_disabled_without_a_name,
      save_disabled_with_a_name,
      display_name: result.action === "save" ? result.display_name : null,
    }).toEqual({
      save_disabled_without_a_name: true,
      save_disabled_with_a_name: false,
      display_name: "Dusk over the harbour",
    });
  });

  test("In the custom style dialog, the person may give the style a shelf hotkey.", async () => {
    const hotkey_after_save = async (key: string | null): Promise<string | undefined | null> => {
      const result_promise = open_custom_style_dialog({
        host: document.body,
        world_id: "clouds_in_the_sky",
        settings: default_clouds_in_the_sky_settings(),
        mode: "create",
        hotkey_owners: new Map(),
      });
      const dialog = dialog_parts_in(document.body);
      enter_name(dialog, "Dusk");
      if (key !== null) press_hotkey_field(dialog, key);
      dialog.save.click();
      const result = await result_promise;
      return result.action === "save" ? result.hotkey : null;
    };
    expect({ without_a_hotkey: await hotkey_after_save(null), with_a_hotkey: await hotkey_after_save("d") }).toEqual({
      without_a_hotkey: undefined,
      with_a_hotkey: "d",
    });
  });

  test("In the custom style dialog, the app paints the style's emblem from the Settings.", () => {
    const recordings = install_recording_canvas_contexts();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const painting_for = (settings: object): string => {
      recordings.length = 0;
      void open_custom_style_dialog({
        host: document.body,
        world_id: "clouds_in_the_sky",
        settings,
        mode: "create",
        hotkey_owners: new Map(),
      });
      const painting = serialized(recordings[0].calls);
      dialog_parts_in(document.body).cancel.click();
      return painting;
    };
    const cartoon_settings = shipped_cloud_modes()[0].settings;
    const gooey_settings = shipped_cloud_modes()[3].settings;
    const cartoon_painting = painting_for(cartoon_settings);
    expect({
      painting_exists: cartoon_painting.length > 2,
      same_settings_same_painting: painting_for(cartoon_settings) === cartoon_painting,
      other_settings_other_painting: painting_for(gooey_settings) !== cartoon_painting,
    }).toEqual({ painting_exists: true, same_settings_same_painting: true, other_settings_other_painting: true });
  });

  test("In the custom style dialog, Reroll paints the emblem anew.", () => {
    const recordings = install_recording_canvas_contexts();
    const seeds = [0.25, 0.75];
    vi.spyOn(Math, "random").mockImplementation(() => seeds.shift() ?? 0.5);
    void open_custom_style_dialog({
      host: document.body,
      world_id: "clouds_in_the_sky",
      settings: default_clouds_in_the_sky_settings(),
      mode: "create",
      hotkey_owners: new Map(),
    });
    const dialog = dialog_parts_in(document.body);
    const first_painting = serialized(recordings[0].calls);
    recordings[0].calls.length = 0;
    dialog.reroll.click();
    const second_painting = serialized(recordings[0].calls);
    dialog.cancel.click();
    expect({ first_painting_exists: first_painting.length > 2, second_painting_differs: second_painting !== first_painting }).toEqual({
      first_painting_exists: true,
      second_painting_differs: true,
    });
  });

  test("Save adds the style's button to the shelf's bottom band.", async () => {
    const shelf = mount_shelf();
    const buttons_in_the_top_band_before = shelf_buttons(shelf.firstElementChild as HTMLElement).length;
    const outcome_promise = begin_save_new(document.body, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const dialog = dialog_parts_in(document.body);
    enter_name(dialog, "Dusk");
    dialog.save.click();
    await outcome_promise;
    const bottom_band = custom_band_of(shelf);
    expect({
      bottom_band_captions: bottom_band ? shelf_buttons(bottom_band).map((button) => caption_of(button)) : null,
      top_band_is_unchanged: shelf_buttons(shelf.firstElementChild as HTMLElement).length === buttons_in_the_top_band_before,
    }).toEqual({ bottom_band_captions: ["Dusk"], top_band_is_unchanged: true });
  });

  async function save_dusk_and_open_edit_dialog(settings: object = default_clouds_in_the_sky_settings()): Promise<{
    entry: Custom_style_entry;
    outcome_promise: ReturnType<typeof begin_edit>;
    dialog: Dialog_parts;
  }> {
    const entry = await save_custom_style({ display_name: "Dusk", hotkey: "q" });
    const outcome_promise = begin_edit(document.body, entry.style_id, "clouds_in_the_sky", settings);
    return { entry, outcome_promise, dialog: dialog_parts_in(document.body) };
  }

  test("The dialog opened by Update renames the style.", async () => {
    const { dialog, outcome_promise } = await save_dusk_and_open_edit_dialog();
    const prefilled_name = dialog.name.value;
    enter_name(dialog, "Dawn");
    dialog.save.click();
    const outcome = await outcome_promise;
    expect({ prefilled_name, outcome: outcome.kind, names: all_custom_styles().map((entry) => entry.display_name) }).toEqual({
      prefilled_name: "Dusk",
      outcome: "updated",
      names: ["Dawn"],
    });
  });

  test("The dialog opened by Update changes the style's hotkey.", async () => {
    const { dialog, outcome_promise } = await save_dusk_and_open_edit_dialog();
    const prefilled_hotkey = dialog.hotkey.value;
    press_hotkey_field(dialog, "x");
    dialog.save.click();
    await outcome_promise;
    expect({ prefilled_hotkey, hotkeys: all_custom_styles().map((entry) => entry.hotkey) }).toEqual({
      prefilled_hotkey: "q",
      hotkeys: ["x"],
    });
  });

  test("The dialog opened by Update saves the current Settings.", async () => {
    const current_settings = { ...default_clouds_in_the_sky_settings(), field_tuft_count: 250 };
    const { dialog, outcome_promise } = await save_dusk_and_open_edit_dialog(current_settings);
    dialog.save.click();
    await outcome_promise;
    expect(all_custom_styles().map((entry) => entry.settings)).toEqual([current_settings]);
  });

  test("The dialog opened by Update saves a fresh emblem.", async () => {
    const created_urls: string[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      created_urls.push(`blob:emblem-${created_urls.length + 1}`);
      return created_urls[created_urls.length - 1];
    });
    const { dialog, outcome_promise } = await save_dusk_and_open_edit_dialog();
    const image_before = all_custom_styles()[0].image_url;
    dialog.save.click();
    await outcome_promise;
    expect({
      emblems_captured_at_save: emblem_capture.blobs.length,
      image_before,
      image_after: all_custom_styles()[0].image_url,
    }).toEqual({ emblems_captured_at_save: 1, image_before: "blob:emblem-1", image_after: "blob:emblem-2" });
  });

  test("The dialog opened by Update deletes the style.", async () => {
    const shelf = mount_shelf();
    const { dialog, outcome_promise } = await save_dusk_and_open_edit_dialog();
    const bottom_band_before = custom_band_of(shelf) !== null;
    dialog.delete_button?.click();
    const label_after_first_click = dialog.delete_button?.dataset.confirming;
    dialog.delete_button?.click();
    const outcome = await outcome_promise;
    expect({
      bottom_band_before,
      label_after_first_click,
      outcome: outcome.kind,
      remaining_styles: all_custom_styles().length,
      stored_records: await count_records({ store_name: custom_styles_store_name }),
      bottom_band_after: custom_band_of(shelf) !== null,
    }).toEqual({
      bottom_band_before: true,
      label_after_first_click: "true",
      outcome: "deleted",
      remaining_styles: 0,
      stored_records: 0,
      bottom_band_after: false,
    });
  });

  test("Custom styles are records in the IndexedDB store `custom_styles`, each with its emblem embedded as a Blob.", async () => {
    const emblem = new Blob(["emblem"], { type: "image/webp" });
    const record = build_custom_style_record({
      style_id: "style-under-test",
      world_id: "clouds_in_the_sky",
      display_name: "Dusk",
      hotkey: undefined,
      created_at: "2026-01-01T00:00:00.000Z",
      image_blob: emblem,
      settings: default_clouds_in_the_sky_settings(),
    });
    const validation_message_without_blob = ((): string => {
      try {
        validate_stored_custom_style({ ...record, image_blob: {} });
        return "";
      } catch (error) {
        return String(error);
      }
    })();
    await save_custom_style({ display_name: "Dusk" });
    expect({
      record_embeds_the_emblem: record.image_blob === emblem,
      validator_accepts_the_record: validate_stored_custom_style(record).image_blob === emblem,
      validator_refuses_a_record_without_a_blob: validation_message_without_blob.includes("image_blob"),
      store_name: custom_styles_store_name,
      records_in_the_store: await count_records({ store_name: custom_styles_store_name }),
    }).toEqual({
      record_embeds_the_emblem: true,
      validator_accepts_the_record: true,
      validator_refuses_a_record_without_a_blob: true,
      store_name: "custom_styles",
      records_in_the_store: 1,
    });
  });
});
