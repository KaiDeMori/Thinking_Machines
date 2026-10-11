import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { request_otis_reply, run_otis_tool_turn, type Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import { render_conversation_page } from "@src/pages/conversation_page";
import { available_intents } from "@src/otis/otis_prose_layers";
import { auxiliary_model } from "@src/anthropic/anthropic_models";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_conversation } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { write_blank_screen_color } from "@src/storage/preference_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { all_custom_styles, load_custom_styles, save_new_custom_style } from "@src/thinking_visuals/custom_styles";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { fractal_clouds_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_controls";
import { fractal_clouds_WebGL_panel_controls } from "@src/thinking_visuals/panels/fractal_clouds_WebGL_controls";
import { thinking_visuals, parked_thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import { build_thinking_visual_context } from "@src/thinking_visuals/thinking_visual_content";
import { build_thinking_visual_shelf, shipped_buttons_for_world } from "@src/thinking_visuals/thinking_visual_shelf";
import { create_blank_screen } from "@src/thinking_visuals/visuals/blank_screen";
import { create_meadow, default_meadow_settings } from "@src/thinking_visuals/visuals/meadow";
import { create_animated_typography } from "@src/thinking_visuals/visuals/animated_typography";
import { create_away } from "@src/thinking_visuals/visuals/away";
import { create_soundscape } from "@src/thinking_visuals/visuals/soundscape";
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
import type { Gl_cloud } from "@src/thinking_visuals/visuals/fractal_cloud_gl_renderer";
import type { Growth_message } from "@src/thinking_visuals/visuals/meadow_paint_protocol";
import type { Thinking_visual, Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";
import * as clouds_in_the_sky_module from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import salient_words_instruction from "@src/thinking_visuals/prompts/salient_words.md?raw";
import soundscape_instruction from "@src/thinking_visuals/prompts/soundscape.md?raw";
import away_hints from "@src/thinking_visuals/prompts/away_hints.md?raw";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => ({
  ...(await import_original<typeof import("@src/anthropic/anthropic_client_seam")>()),
  request_otis_reply: vi.fn(),
  run_otis_tool_turn: vi.fn(),
}));

const gl_renderer_probe = vi.hoisted(() => ({ latest_clouds: [] as readonly Gl_cloud[] }));

// jsdom offers no WebGL context, so the real renderer draws nothing; this stand-in hands the test the population the world asked it to draw.
vi.mock("@src/thinking_visuals/visuals/fractal_cloud_gl_renderer", async (import_original) => ({
  ...(await import_original<typeof import("@src/thinking_visuals/visuals/fractal_cloud_gl_renderer")>()),
  create_fractal_cloud_gl_renderer: () => ({
    resize(): void {},
    draw(clouds: readonly Gl_cloud[]): void {
      gl_renderer_probe.latest_clouds = clouds;
    },
    dispose(): void {},
  }),
}));

class Paint_worker_stub {
  static readonly instances: Paint_worker_stub[] = [];
  readonly messages: unknown[] = [];

  constructor() {
    Paint_worker_stub.instances.push(this);
  }

  postMessage(message: unknown): void {
    this.messages.push(message);
  }

  terminate(): void {}
}

// The setup's stub never reports a size. This one keeps what it observes, so a test can hand a world a view size the way a browser would.
class Recording_resize_observer {
  static readonly instances: Recording_resize_observer[] = [];
  private observed: Element[] = [];

  constructor(private readonly callback: ResizeObserverCallback) {
    Recording_resize_observer.instances.push(this);
  }

  observe(target: Element): void {
    this.observed.push(target);
  }

  unobserve(target: Element): void {
    this.observed = this.observed.filter((candidate) => candidate !== target);
  }

  disconnect(): void {
    this.observed = [];
  }

  deliver_size(width: number, height: number, accepts: (target: Element) => boolean): void {
    const targets = this.observed.filter(accepts);
    if (targets.length === 0) return;
    const entries = targets.map((target) => ({ target, contentRect: { width, height } }) as unknown as ResizeObserverEntry);
    this.callback(entries, this as unknown as ResizeObserver);
  }
}

const running_visuals: Array<{ dispose(): void }> = [];

function track<Visual extends { dispose(): void }>(visual: Visual): Visual {
  running_visuals.push(visual);
  return visual;
}

beforeEach(async () => {
  localStorage.clear();
  (globalThis as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
  Paint_worker_stub.instances.length = 0;
  Recording_resize_observer.instances.length = 0;
  gl_renderer_probe.latest_clouds = [];
  vi.stubGlobal("Worker", Paint_worker_stub);
  vi.stubGlobal("ResizeObserver", Recording_resize_observer);
  Object.defineProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen", {
    value: () => ({}),
    configurable: true,
    writable: true,
  });
  vi.mocked(request_otis_reply).mockReset();
  await load_custom_styles();
});

afterEach(() => {
  for (const visual of running_visuals.splice(0)) visual.dispose();
  document.body.replaceChildren();
  document.head.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (HTMLCanvasElement.prototype as { transferControlToOffscreen?: unknown }).transferControlToOffscreen;
});

// The test environment replaces every stylesheet import with an empty string, so a behaviour that lives in a stylesheet is checked by reading the file and handing it to jsdom's cascade. The path is built from __dirname because Vite rewrites a `new URL(path, import.meta.url)` expression into an asset URL.
function install_stylesheet(file_name: string): void {
  const style = document.createElement("style");
  style.textContent = readFileSync(resolve(__dirname, "../../src/styles", file_name), "utf8");
  document.head.append(style);
}

function as_CSS_color(color: string): string {
  const probe = document.createElement("div");
  probe.style.backgroundColor = color;
  return probe.style.backgroundColor;
}

function use_frame_clock(): void {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
}

function advance_clock(seconds: number): void {
  vi.advanceTimersByTime(seconds * 1000);
}

function reply_ready(reply_text: string): Otis_reply_outcome {
  return { status: "reply_ready", reply_text, entries: [], messages: [], message_id: "message-under-test" };
}

async function store_active_conversation(turns: ReadonlyArray<{ prompt: string; reply: string }>): Promise<void> {
  const conversation_id = "conversation-under-test";
  await create_conversation({
    conversation_id,
    intent_id: "intent-under-test",
    conversation_opening: { role: "user", content: "opening" },
  });
  set_active_conversation_id(conversation_id);
  for (const [index, turn] of turns.entries()) {
    await commit_conversation_turn({
      conversation_id,
      turn: {
        turn_id: `turn-${index}`,
        intent_id: "intent-under-test",
        user_prompt: turn.prompt,
        turn_status: "complete",
        created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
        messages: [
          { role: "user", content: turn.prompt },
          { role: "assistant", content: turn.reply },
        ],
        message_id: `message-${index}`,
      },
      tool_results: [],
      staged_steps: [],
    });
  }
}

// The visuals attach their reaction to a request's promise before this wrapper's caller can, so awaiting `answered` returns after the visual has reacted.
function context_that_reports_when_answered(): { context: Thinking_visual_context; answered: () => Promise<unknown> } {
  const real_context = build_thinking_visual_context();
  const pending: Promise<unknown>[] = [];
  function watch<Answer>(request: () => Promise<Answer>): () => Promise<Answer> {
    return () => {
      const answer = request();
      pending.push(answer);
      return answer;
    };
  }
  return {
    context: {
      request_salient_words: watch(real_context.request_salient_words),
      request_away_hint: watch(real_context.request_away_hint),
      request_soundscape: watch(real_context.request_soundscape),
    },
    answered: () => Promise.all(pending),
  };
}

function appears_in_order(text: string, parts: readonly string[]): boolean {
  let search_from = 0;
  for (const part of parts) {
    const found_at = text.indexOf(part, search_from);
    if (found_at < 0) return false;
    search_from = found_at + part.length;
  }
  return true;
}

function words_of(visual: { element: HTMLElement }): string[] {
  return Array.from(visual.element.querySelectorAll(".thinking-visual-word")).map((word) => word.textContent ?? "");
}

function sent_side_calls(): Array<{ API_key: string; model: string; first_message_text: string; purpose: string | undefined }> {
  return vi.mocked(request_otis_reply).mock.calls.map(([API_key, request, usage_context]) => ({
    API_key,
    model: request.model,
    first_message_text: String(request.messages[0].content),
    purpose: usage_context?.purpose,
  }));
}

function parking_of(world_id: string): { in_shelf_catalog: boolean; in_parked_catalog: boolean; buttons_on_the_shelf: number } {
  const parked_world = parked_thinking_visuals.find((world) => world.world_id === world_id);
  const shelf = build_thinking_visual_shelf(() => {});
  document.body.append(shelf);
  const icon_titles = Array.from(shelf.querySelectorAll<HTMLElement>(".thinking-visual-shelf__icon")).map((icon) => icon.title);
  return {
    in_shelf_catalog: thinking_visuals.some((world) => world.world_id === world_id),
    in_parked_catalog: parked_world !== undefined,
    buttons_on_the_shelf: icon_titles.filter((title) => title === parked_world?.display_name).length,
  };
}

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

// One world at a time, so the newest paint worker and the newest renderer probe belong to the world under test.
function run_in_each_cloud_world<Result extends object>(
  scenario: (world: Cloud_world, world_id: string) => Result,
): Array<{ world_id: string } & Result> {
  return cloud_world_kinds.map((kind) => {
    const world = mount_cloud_world(kind);
    const result = scenario(world, kind.world_id);
    world.dispose();
    return { world_id: kind.world_id, ...result };
  });
}

// The meadow's own observer is left unmeasured: laying out the hills needs SVG geometry that jsdom does not have.
function give_the_sky_a_size(width = 1200, height = 700): void {
  for (const observer of Recording_resize_observer.instances) {
    observer.deliver_size(width, height, (target) => !target.classList.contains("meadow"));
  }
}

function latest_growth(worker: Paint_worker_stub | undefined = Paint_worker_stub.instances.at(-1)): Growth_message | undefined {
  const growth_messages = (worker?.messages ?? []).filter(
    (message): message is Growth_message => (message as { kind?: string }).kind === "growth",
  );
  return growth_messages.at(-1);
}

function advance_until(condition: () => boolean, max_seconds: number): void {
  for (let waited = 0; waited < max_seconds && !condition(); waited += 0.1) advance_clock(0.1);
}

function growth_state_of(world: Cloud_world): string | undefined {
  return world.read_scene_state().match(/grown|growing/)?.[0];
}

type Paint_call = [name: string, ...call_arguments: unknown[]];

function describe_paint_argument(argument: unknown): unknown {
  if (typeof argument === "number") return Number(argument.toFixed(3));
  if (typeof argument === "object" && argument !== null) return "[object]";
  return argument;
}

interface Painting_recorder {
  calls: Paint_call[];
}

function recording_context(recorder: Painting_recorder): CanvasRenderingContext2D {
  return new Proxy(recorder, {
    get(target, name) {
      if (typeof name === "symbol" || name === "then") return undefined;
      return (...call_arguments: unknown[]) => {
        target.calls.push([name, ...call_arguments.map(describe_paint_argument)]);
        return recording_context(target);
      };
    },
    set(target, name, value) {
      target.calls.push([`set ${String(name)}`, describe_paint_argument(value)]);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

// jsdom has no canvas backend, so the setup answers every getContext with null. This stand-in logs each drawing call and each property set, one log per canvas.
function record_canvas_painting(): WeakMap<HTMLCanvasElement, Paint_call[]> {
  const paintings = new WeakMap<HTMLCanvasElement, Paint_call[]>();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    const calls = paintings.get(this) ?? [];
    paintings.set(this, calls);
    return recording_context({ calls });
  } as never);
  return paintings;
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

function top_band_of(shelf: HTMLElement): HTMLElement {
  return shelf.querySelector<HTMLElement>(".thinking-visual-shelf__band:not(.thinking-visual-shelf__band--custom)")!;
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

function captions_in(container: ParentNode): string[] {
  return buttons_in(container).map(caption_of);
}

function hotkey_of(button: HTMLElement): string | undefined {
  return button.dataset.thinkingVisualHotkey;
}

const blank_screen_name = thinking_visuals.find((world) => world.world_id === "blank_screen")!.display_name;

const shipped_clusters = [[blank_screen_name], ["Cartoon", "Fluffy", "Turbulent", "Gooey"], ["Natural"], ["Natural (WebGL)"]];

const prepared_images = import.meta.glob<string>("../../generated/thinking_visuals/*.avif", { query: "?url", import: "default", eager: true });

function prepared_image(image_name: string): string | undefined {
  return prepared_images[`../../generated/thinking_visuals/${image_name}.avif`];
}

function swatch_color_of(button: HTMLElement): string | null | undefined {
  const source = button.querySelector("img")!.getAttribute("src")!;
  const markup = decodeURIComponent(source.slice("data:image/svg+xml,".length));
  return new DOMParser().parseFromString(markup, "image/svg+xml").querySelector("rect")?.getAttribute("fill");
}

function owner_worlds_of_buttons(custom_world_ids: readonly string[]): Array<(typeof thinking_visuals)[number]> {
  return [
    ...thinking_visuals.flatMap((world) => shipped_buttons_for_world(world).map(() => world)),
    ...custom_world_ids.map((world_id) => thinking_visuals.find((world) => world.world_id === world_id)!),
  ];
}

function caption_parts_of(button: HTMLElement): { before: string; bold: string | null; after: string; suffix: string | null } {
  const caption = button.querySelector(".thinking-visual-shelf__caption")!;
  const parts = { before: "", bold: null as string | null, after: "", suffix: null as string | null };
  for (const node of Array.from(caption.childNodes)) {
    if (node instanceof Element && node.classList.contains("thinking-visual-shelf__hotkey")) parts.bold = node.textContent;
    else if (node instanceof Element && node.classList.contains("thinking-visual-shelf__hotkey-suffix")) parts.suffix = node.textContent;
    else if (parts.bold === null) parts.before += node.textContent ?? "";
    else parts.after += node.textContent ?? "";
  }
  return parts;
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

function try_hotkey_in_a_dialog(entry: string, how: "press" | "paste" = "press"): { rejected: string | undefined; save_enabled: boolean; message: string } {
  const { dialog } = open_save_dialog();
  type_name(dialog, "Probe");
  if (how === "press") {
    press_hotkey_key(dialog, entry);
  } else {
    const hotkey_input = dialog_part<HTMLInputElement>(dialog, "hotkey");
    hotkey_input.value = entry;
    hotkey_input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const result = {
    rejected: dialog_part<HTMLInputElement>(dialog, "hotkey").dataset.rejected,
    save_enabled: !dialog_part<HTMLButtonElement>(dialog, "save").disabled,
    message: dialog_part(dialog, "hotkey-message").textContent ?? "",
  };
  dialog_part<HTMLButtonElement>(dialog, "cancel").click();
  return result;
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

function shipped_captions_of_world(shelf: HTMLElement, world_id: string): string[] {
  const world = thinking_visuals.find((candidate) => candidate.world_id === world_id)!;
  return buttons_in(top_band_of(shelf))
    .filter((button) => button.querySelector<HTMLElement>(".thinking-visual-shelf__icon")!.title === world.display_name)
    .map(caption_of);
}

// A turn that never settles stays registered for its conversation id for the rest of the file, so every call opens a conversation of its own.
let waiting_screens_opened = 0;

// A person sends a prompt and the turn stays in flight, which is when the page offers the shelf.
async function wait_on_the_waiting_screen(): Promise<{ page: HTMLElement; waiting_area: HTMLElement; shelf: HTMLElement; waiting_area_hidden_before_sending: boolean }> {
  write_stored_api_key("key-under-test");
  waiting_screens_opened += 1;
  const conversation_id = `conversation-on-the-waiting-screen-${waiting_screens_opened}`;
  await create_conversation({
    conversation_id,
    intent_id: available_intents[0].intent_id,
    conversation_opening: { role: "user", content: "opening" },
  });
  set_active_conversation_id(conversation_id);
  vi.mocked(run_otis_tool_turn).mockReturnValue(new Promise(() => {}));
  const page = document.body.appendChild(document.createElement("div"));
  render_conversation_page(page, () => {});
  await vi.waitFor(() => expect(page.querySelector("textarea")).not.toBeNull());
  const waiting_area = page.querySelector<HTMLElement>(".waiting-area")!;
  const waiting_area_hidden_before_sending = Boolean(waiting_area.hidden);
  const prompt_field = page.querySelector("textarea")!;
  prompt_field.value = "A question to wait for";
  prompt_field.dispatchEvent(new Event("input", { bubbles: true }));
  page.querySelector<HTMLButtonElement>("button[data-send-shortcut]")!.click();
  await vi.waitFor(() => expect(waiting_area.hidden).toBe(false));
  return { page, waiting_area, shelf: waiting_area.querySelector<HTMLElement>(".thinking-visual-shelf")!, waiting_area_hidden_before_sending };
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

function visible_labels_of(panel: HTMLElement): string[] {
  return rows_of(panel)
    .filter((row) => !row.hidden)
    .map(label_of);
}

function roster_labels(world_id: string, panel: "meadow" | "clouds", only?: "friendly" | "expert"): string[] {
  return roster_of(world_id)
    .filter((entry) => entry.panel === panel && (only === undefined || entry.friendly === (only === "friendly")))
    .map((entry) => entry.label);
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

function settings_of(world: Cloud_world): Record<string, unknown> {
  return world.read_settings() as Record<string, unknown>;
}

function translate_x(transform: string | null): number {
  const match = /translate(?:3d)?\((-?[\d.]+)/.exec(transform ?? "");
  return match ? parseFloat(match[1]) : 0;
}

function read_sky(world: Cloud_world, world_id: string, view_width = 1200): { count: number; visible: number; positions: string[]; clouds: unknown[] } {
  const shadow = world.element.shadowRoot!;
  if (world_id === "clouds_in_the_sky") {
    const clouds = Array.from(shadow.querySelectorAll<HTMLElement>(".clouds-scene__cloud"));
    return {
      count: clouds.length,
      visible: clouds.filter((cloud) => translate_x(cloud.style.transform) < view_width).length,
      positions: clouds.map((cloud) => cloud.style.transform),
      clouds,
    };
  }
  if (world_id === "fractal_clouds") {
    const noise_frame = shadow.querySelector<SVGGElement>(".fractal-clouds__noise-frame")!;
    const frame_x = translate_x(noise_frame.getAttribute("transform"));
    const clouds = Array.from(noise_frame.children);
    return {
      count: clouds.length,
      visible: clouds.filter((cloud) => frame_x + translate_x(cloud.getAttribute("transform")) < view_width).length,
      positions: clouds.map((cloud) => `${noise_frame.getAttribute("transform")} ${cloud.getAttribute("transform")}`),
      clouds,
    };
  }
  // The stand-in renderer sees the population only when a frame is drawn.
  advance_clock(0.04);
  const clouds = [...gl_renderer_probe.latest_clouds];
  return {
    count: clouds.length,
    visible: clouds.filter((cloud) => cloud.center_x - cloud.half_width < view_width).length,
    positions: clouds.map((cloud) => `${cloud.center_x.toFixed(2)},${cloud.screen_y.toFixed(2)}`),
    clouds,
  };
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

function start_running_world(world: Cloud_world, seconds_of_running = 0.3): void {
  give_the_sky_a_size();
  world.start();
  advance_clock(seconds_of_running);
}

describe("The worlds", () => {
  test("The catalog holds the shelf's worlds in `thinking_visuals`, in shelf order.", () => {
    expect(thinking_visuals.map((world) => world.world_id)).toEqual([
      "blank_screen",
      "clouds_in_the_sky",
      "fractal_clouds",
      "fractal_clouds_WebGL",
    ]);
  });

  test("The catalog holds the parked worlds in `parked_thinking_visuals`.", () => {
    expect(parked_thinking_visuals.map((world) => world.world_id)).toEqual(["animated_typography", "away", "soundscape"]);
  });

  function mount_blank_screen() {
    install_stylesheet("blank_screen.css");
    const visual = track(create_blank_screen());
    document.body.append(visual.element);
    const veil = visual.element.querySelector<HTMLElement>(".blank-screen-veil")!;
    const color_control = visual.element.querySelector<HTMLElement>(".blank-screen-color-control")!;
    return { visual, veil, color_control };
  }

  function fades_opacity(veil: HTMLElement): boolean {
    const style = getComputedStyle(veil);
    return style.getPropertyValue("transition-property") === "opacity" && parseFloat(style.getPropertyValue("transition-duration")) > 0;
  }

  test("`blank_screen` is a veil in the person's colour.", () => {
    write_blank_screen_color("#3a7bd5");
    const { veil } = mount_blank_screen();
    expect(veil.style.backgroundColor).toBe(as_CSS_color("#3a7bd5"));
  });

  test("The veil of `blank_screen` fades in on `start`.", () => {
    const { visual, veil } = mount_blank_screen();
    const opacity_before_start = getComputedStyle(veil).opacity;
    visual.start();
    expect({ opacity_before_start, opacity_after_start: getComputedStyle(veil).opacity, fades: fades_opacity(veil) }).toEqual({
      opacity_before_start: "0",
      opacity_after_start: "1",
      fades: true,
    });
  });

  test("The veil of `blank_screen` fades out on `finish`.", () => {
    const { visual, veil } = mount_blank_screen();
    visual.start();
    const opacity_while_veiled = getComputedStyle(veil).opacity;
    visual.finish();
    expect({ opacity_while_veiled, opacity_after_finish: getComputedStyle(veil).opacity, fades: fades_opacity(veil) }).toEqual({
      opacity_while_veiled: "1",
      opacity_after_finish: "0",
      fades: true,
    });
  });

  test("The rest state of `blank_screen` is the page itself.", () => {
    const { visual, veil } = mount_blank_screen();
    const read_rest = () => ({
      paints_nothing_itself: ["transparent", "rgba(0, 0, 0, 0)"].includes(getComputedStyle(visual.element).getPropertyValue("background-color")),
      veil_opacity: getComputedStyle(veil).opacity,
    });
    const rest_before_start = read_rest();
    visual.start();
    visual.finish();
    const rest_after_finish = read_rest();
    const drawn_elements = Array.from(visual.element.querySelectorAll("*")).map((element) => element.tagName);
    expect({ rest_before_start, rest_after_finish, drawn_elements }).toEqual({
      rest_before_start: { paints_nothing_itself: true, veil_opacity: "0" },
      rest_after_finish: { paints_nothing_itself: true, veil_opacity: "0" },
      drawn_elements: ["DIV", "LABEL", "INPUT"],
    });
  });

  test("`blank_screen` has one control, the colour.", () => {
    const { visual } = mount_blank_screen();
    const controls = Array.from(visual.element.querySelectorAll<HTMLInputElement>("input, button, select, textarea"));
    expect(controls.map((control) => `${control.tagName.toLowerCase()}:${control.type}`)).toEqual(["input:color"]);
  });

  test("The colour control of `blank_screen` sits in the veil's bottom-left corner.", () => {
    const { veil, color_control } = mount_blank_screen();
    const style = getComputedStyle(color_control);
    const anchored_sides = ["top", "right", "bottom", "left"].filter((side) => !["", "auto"].includes(style.getPropertyValue(side)));
    expect({ inside_veil: veil.contains(color_control), position: style.position, anchored_sides }).toEqual({
      inside_veil: true,
      position: "absolute",
      anchored_sides: ["bottom", "left"],
    });
  });

  test("The colour control of `blank_screen` fades with the veil.", () => {
    const { veil, color_control } = mount_blank_screen();
    expect(veil.contains(color_control)).toBe(true);
  });

  test("The colour of `blank_screen` is stored as the preference `otis_dio_blank_screen_color`.", () => {
    const { visual } = mount_blank_screen();
    const input = visual.element.querySelector<HTMLInputElement>("input[type=color]")!;
    input.value = "#ff8800";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(localStorage.getItem("otis_dio_blank_screen_color")).toBe("#ff8800");
  });

  const earlier_turns = [
    { prompt: "pruning the old pear tree", reply: "Cut above an outward bud." },
    { prompt: "storing the ladder", reply: "Hang it flat in the shed." },
  ];

  async function start_animated_typography(side_call_reply?: Otis_reply_outcome) {
    await store_active_conversation(earlier_turns);
    if (side_call_reply) {
      write_stored_api_key("key-under-test");
      vi.mocked(request_otis_reply).mockResolvedValue(side_call_reply);
    }
    const { context, answered } = context_that_reports_when_answered();
    const visual = track(create_animated_typography(context));
    document.body.append(visual.element);
    visual.start();
    await answered();
    return visual;
  }

  test("`animated_typography` shows salient words from the conversation's earlier turns.", async () => {
    const visual = await start_animated_typography(reply_ready("pear\nladder\nshed"));
    const [side_call] = sent_side_calls();
    expect({
      words: words_of(visual),
      request_carries_the_earlier_turns_in_order: appears_in_order(
        side_call.first_message_text,
        earlier_turns.flatMap((turn) => [turn.prompt, turn.reply]),
      ),
    }).toEqual({ words: ["pear", "ladder", "shed"], request_carries_the_earlier_turns_in_order: true });
  });

  test("`animated_typography` fetches the salient words through a thinking-time side-call.", async () => {
    await start_animated_typography(reply_ready("pear\nladder\nshed"));
    expect(
      sent_side_calls().map((side_call) => ({
        API_key: side_call.API_key,
        model: side_call.model,
        purpose: side_call.purpose,
        starts_with_the_salient_words_instruction: side_call.first_message_text.startsWith(salient_words_instruction),
      })),
    ).toEqual([
      { API_key: "key-under-test", model: auxiliary_model, purpose: "side_call", starts_with_the_salient_words_instruction: true },
    ]);
  });

  test("`animated_typography` animates the salient words over the theme background.", async () => {
    install_stylesheet("app.css");
    install_stylesheet("animated_typography.css");
    const visual = await start_animated_typography(reply_ready("pear\nladder\nshed"));
    const words = Array.from(visual.element.querySelectorAll<HTMLElement>(".thinking-visual-word"));
    const first_word_style = getComputedStyle(words[0]);
    const page_background = getComputedStyle(document.body).getPropertyValue("background");
    expect({
      phase: visual.element.dataset.phase,
      stagger_indexes: words.map((word) => word.style.getPropertyValue("--word-index")),
      animated: !["", "none"].includes(first_word_style.getPropertyValue("animation-name")),
      loops_forever: first_word_style.getPropertyValue("animation-iteration-count"),
      page_background_is_set: page_background !== "",
      visual_background_is_the_page_background: getComputedStyle(visual.element).getPropertyValue("background") === page_background,
    }).toEqual({
      phase: "drifting",
      stagger_indexes: ["0", "1", "2"],
      animated: true,
      loops_forever: "infinite",
      page_background_is_set: true,
      visual_background_is_the_page_background: true,
    });
  });

  test("When no Anthropic API key is stored, `animated_typography` shows the bare background.", async () => {
    const visual = await start_animated_typography();
    expect({ words: words_of(visual), side_calls_sent: vi.mocked(request_otis_reply).mock.calls.length }).toEqual({
      words: [],
      side_calls_sent: 0,
    });
  });

  test("When the thinking-time side-call fails, `animated_typography` shows the bare background.", async () => {
    const visual = await start_animated_typography({ status: "request_unreachable", message: "the network is away" });
    expect({ words: words_of(visual), side_calls_sent: vi.mocked(request_otis_reply).mock.calls.length }).toEqual({
      words: [],
      side_calls_sent: 1,
    });
  });

  test("`animated_typography` is parked out of the shelf.", () => {
    expect(parking_of("animated_typography")).toEqual({ in_shelf_catalog: false, in_parked_catalog: true, buttons_on_the_shelf: 0 });
  });

  test("The shipped styles of `clouds_in_the_sky` are Cartoon, Fluffy, Turbulent, and Gooey.", () => {
    expect(shipped_captions_of_world(build_shelf(), "clouds_in_the_sky")).toEqual(["Cartoon", "Fluffy", "Turbulent", "Gooey"]);
  });

  test("The shipped style of `fractal_clouds` is Natural.", () => {
    expect(shipped_captions_of_world(build_shelf(), "fractal_clouds")).toEqual(["Natural"]);
  });

  test("`fractal_clouds_WebGL` exposes the hardcoded values of `fractal_clouds` as real fields.", () => {
    const SVG_world = mount_cloud_world(cloud_world_kinds[1]);
    const shadow = SVG_world.element.shadowRoot!;
    const blur = shadow.querySelector("feGaussianBlur")!;
    const noise = shadow.querySelector("feTurbulence")!;
    const [base_frequency_x, base_frequency_y] = noise.getAttribute("baseFrequency")!.split(" ").map(Number);
    const hardcoded_values = {
      blur_std_deviation: Number(blur.getAttribute("stdDeviation")),
      base_frequency_x,
      base_frequency_y,
      noise_seed: Number(noise.getAttribute("seed")),
    };
    const fields = Object.keys(hardcoded_values);
    const WebGL_settings = settings_of(mount_cloud_world(cloud_world_kinds[2]));
    expect({
      WebGL_fields: Object.fromEntries(fields.map((field) => [field, WebGL_settings[field]])),
      fractal_clouds_has_no_such_fields: fields.every((field) => !(field in settings_of(SVG_world))),
      WebGL_panel_tunes_each_field: fields.every((field) => roster_of("fractal_clouds_WebGL").some((entry) => entry.field === field)),
    }).toEqual({ WebGL_fields: hardcoded_values, fractal_clouds_has_no_such_fields: true, WebGL_panel_tunes_each_field: true });
  });

  test("The shipped style of `fractal_clouds_WebGL` is Natural (WebGL).", () => {
    expect(shipped_captions_of_world(build_shelf(), "fractal_clouds_WebGL")).toEqual(["Natural (WebGL)"]);
  });

  async function start_away() {
    write_stored_api_key("key-under-test");
    const { context, answered } = context_that_reports_when_answered();
    const visual = track(create_away(context));
    document.body.append(visual.element);
    visual.start();
    await answered();
    return visual;
  }

  function invitation_of(visual: { element: HTMLElement }): string {
    return visual.element.querySelector(".thinking-visual-away-invitation")?.textContent ?? "";
  }

  test("`away` shows the theme background.", async () => {
    install_stylesheet("app.css");
    install_stylesheet("away.css");
    const visual = await start_away();
    const page_background = getComputedStyle(document.body).getPropertyValue("background");
    expect({
      page_background_is_set: page_background !== "",
      visual_background_is_the_page_background: getComputedStyle(visual.element).getPropertyValue("background") === page_background,
    }).toEqual({ page_background_is_set: true, visual_background_is_the_page_background: true });
  });

  test("`away` shows a fixed suggestion to leave entirely.", async () => {
    const first_suggestion = invitation_of(await start_away());
    const second_suggestion = invitation_of(await start_away());
    const lines_of_the_hints_file = away_hints.split("\n").map((line) => line.trim()).filter((line) => line !== "");
    expect({
      comes_from_the_hints_file: first_suggestion !== "" && lines_of_the_hints_file.includes(first_suggestion),
      is_the_same_every_time: first_suggestion === second_suggestion,
      side_calls_sent: vi.mocked(request_otis_reply).mock.calls.length,
    }).toEqual({ comes_from_the_hints_file: true, is_the_same_every_time: true, side_calls_sent: 0 });
  });

  test("`away` is parked out of the shelf.", () => {
    expect(parking_of("away")).toEqual({ in_shelf_catalog: false, in_parked_catalog: true, buttons_on_the_shelf: 0 });
  });

  async function start_soundscape(options: { API_key_stored: boolean; side_call_reply?: Otis_reply_outcome }) {
    if (options.API_key_stored) write_stored_api_key("key-under-test");
    if (options.side_call_reply) vi.mocked(request_otis_reply).mockResolvedValue(options.side_call_reply);
    const { context, answered } = context_that_reports_when_answered();
    const visual = track(create_soundscape(context));
    document.body.append(visual.element);
    visual.start();
    await answered();
    return visual;
  }

  function suggestions_of(visual: { element: HTMLElement }): string[] {
    return Array.from(visual.element.querySelectorAll(".thinking-visual-soundscape-suggestion")).map(
      (suggestion) => suggestion.textContent?.trim() ?? "",
    );
  }

  test("`soundscape` shows one listening suggestion.", async () => {
    const visual = await start_soundscape({ API_key_stored: true, side_call_reply: reply_ready("Harbour radio, low, with the window open.") });
    expect(suggestions_of(visual)).toEqual(["Harbour radio, low, with the window open."]);
  });

  test("`soundscape` fetches the listening suggestion through a thinking-time side-call.", async () => {
    await start_soundscape({ API_key_stored: true, side_call_reply: reply_ready("Harbour radio, low, with the window open.") });
    expect(
      sent_side_calls().map((side_call) => ({
        API_key: side_call.API_key,
        model: side_call.model,
        purpose: side_call.purpose,
        starts_with_the_soundscape_instruction: side_call.first_message_text.startsWith(soundscape_instruction),
      })),
    ).toEqual([
      { API_key: "key-under-test", model: auxiliary_model, purpose: "side_call", starts_with_the_soundscape_instruction: true },
    ]);
  });

  test("When no Anthropic API key is stored, `soundscape` shows a fixed sentence.", async () => {
    const first_shown = suggestions_of(await start_soundscape({ API_key_stored: false }));
    const second_shown = suggestions_of(await start_soundscape({ API_key_stored: false }));
    expect({
      shows_one_sentence: first_shown.length === 1 && first_shown[0] !== "",
      is_the_same_every_time: JSON.stringify(first_shown) === JSON.stringify(second_shown),
      side_calls_sent: vi.mocked(request_otis_reply).mock.calls.length,
    }).toEqual({ shows_one_sentence: true, is_the_same_every_time: true, side_calls_sent: 0 });
  });

  test("When the thinking-time side-call fails, `soundscape` shows a fixed sentence.", async () => {
    const failure = { status: "request_unreachable", message: "the network is away" } as const;
    const first_shown = suggestions_of(await start_soundscape({ API_key_stored: true, side_call_reply: failure }));
    const second_shown = suggestions_of(await start_soundscape({ API_key_stored: true, side_call_reply: failure }));
    expect({
      shows_one_sentence: first_shown.length === 1 && first_shown[0] !== "",
      shows_nothing_of_the_failure: !first_shown[0]?.includes(failure.message),
      is_the_same_every_time: JSON.stringify(first_shown) === JSON.stringify(second_shown),
      side_calls_sent: vi.mocked(request_otis_reply).mock.calls.length,
    }).toEqual({ shows_one_sentence: true, shows_nothing_of_the_failure: true, is_the_same_every_time: true, side_calls_sent: 2 });
  });

  test("`soundscape` is parked out of the shelf.", () => {
    expect(parking_of("soundscape")).toEqual({ in_shelf_catalog: false, in_parked_catalog: true, buttons_on_the_shelf: 0 });
  });

  test("Every cloud world shows the meadow.", () => {
    const meadows = run_in_each_cloud_world((world) => {
      const meadow = world.element.shadowRoot!.querySelector(".meadow");
      return {
        shows_meadow: meadow !== null,
        has_hills: meadow?.querySelector("svg") != null,
        has_flora_canvas: meadow?.querySelector("canvas") != null,
      };
    });
    expect(meadows).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, shows_meadow: true, has_hills: true, has_flora_canvas: true })),
    );
  });

  test("The scene starts at an empty hill.", () => {
    const starts = run_in_each_cloud_world((world) => {
      world.start();
      const growth = latest_growth();
      return { grass_scale: growth?.grass_scale, flower_scale: growth?.flower_scale };
    });
    expect(starts).toEqual(cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, grass_scale: 0, flower_scale: 0 })));
  });

  test("Grass and flowers both cap into the Completed Scene.", () => {
    use_frame_clock();
    const caps = run_in_each_cloud_world((world) => {
      world.set_time_scale(1000);
      world.start();
      advance_clock(3);
      const targets = world.read_settings() as { grass_height_scale: number; flowers_size_scale: number };
      const growth = latest_growth();
      return {
        grass_at_its_cap: growth?.grass_scale === targets.grass_height_scale,
        flowers_at_their_cap: growth?.flower_scale === targets.flowers_size_scale,
        meadow: growth_state_of(world),
      };
    });
    expect(caps).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, grass_at_its_cap: true, flowers_at_their_cap: true, meadow: "grown" })),
    );
  });

  test("The Completed Scene outlasts the clearing sky.", () => {
    use_frame_clock();
    const outcomes = run_in_each_cloud_world((world) => {
      give_the_sky_a_size();
      world.set_time_scale(1000);
      world.start();
      advance_clock(3);
      const meadow_when_the_sky_starts_clearing = growth_state_of(world);
      world.finish();
      advance_until(() => world.element.dataset.phase === "stopped", 30);
      return {
        meadow_when_the_sky_starts_clearing,
        sky: world.element.dataset.phase,
        meadow_once_the_sky_is_clear: growth_state_of(world),
        meadow_still_shown: world.element.shadowRoot!.querySelector(".meadow") !== null,
      };
    });
    expect(outcomes).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        meadow_when_the_sky_starts_clearing: "grown",
        sky: "stopped",
        meadow_once_the_sky_is_clear: "grown",
        meadow_still_shown: true,
      })),
    );
  });

  // One second of scene time per step, with the clock moved on by the same second, so every step reaches the paint worker.
  function sample_growth_per_second(seconds: number): Array<{ second: number; grass_scale: number; flower_scale: number }> {
    use_frame_clock();
    const meadow = track(create_meadow(default_meadow_settings(), world_seed));
    const worker = Paint_worker_stub.instances.at(-1);
    meadow.start();
    const samples = [];
    for (let second = 1; second <= seconds; second += 1) {
      advance_clock(1);
      meadow.step(1);
      const growth = latest_growth(worker)!;
      samples.push({ second, grass_scale: growth.grass_scale, flower_scale: growth.flower_scale });
    }
    return samples;
  }

  test("Grass grows almost imperceptibly.", () => {
    const samples = sample_growth_per_second(60);
    const full_height = default_meadow_settings().grass_height_scale;
    const gains = samples.map((sample, index) => sample.grass_scale - (index === 0 ? 0 : samples[index - 1].grass_scale));
    // A gain under one percent of the full height moves a blade tip by less than a pixel on a screen-high scene, which the eye cannot follow.
    expect({ grows_every_second: gains.every((gain) => gain > 0), gains_under_one_percent: gains.every((gain) => gain < full_height * 0.01) }).toEqual({
      grows_every_second: true,
      gains_under_one_percent: true,
    });
  });

  test("Flowers start later than the grass.", () => {
    const samples = sample_growth_per_second(400);
    const first_grass_second = samples.find((sample) => sample.grass_scale > 0)?.second;
    const first_flower_second = samples.find((sample) => sample.flower_scale > 0)?.second;
    expect(first_flower_second).toBeGreaterThan(first_grass_second!);
  });

  test("Flowers grow slower than the grass.", () => {
    const samples = sample_growth_per_second(400);
    const targets = default_meadow_settings();
    const flowers_blooming_from = samples.findIndex((sample) => sample.flower_scale > 0);
    const earlier = samples[flowers_blooming_from + 10];
    const later = samples[flowers_blooming_from + 11];
    const grass_progress_per_second = (later.grass_scale - earlier.grass_scale) / targets.grass_height_scale;
    const flower_progress_per_second = (later.flower_scale - earlier.flower_scale) / targets.flowers_size_scale;
    expect({ flowers_grow: flower_progress_per_second > 0, flowers_slower_than_grass: flower_progress_per_second < grass_progress_per_second }).toEqual({
      flowers_grow: true,
      flowers_slower_than_grass: true,
    });
  });
});

describe("The visual shelf", () => {
  test("Every selectable visual is one button.", async () => {
    await save_custom_style({ world_id: "fractal_clouds", display_name: "Birch" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber" });
    const shelf = build_shelf();
    expect({
      buttons: buttons_in(shelf).length,
      other_controls: shelf.querySelectorAll("a, input, select, textarea").length,
    }).toEqual({ buttons: shipped_clusters.flat().length + 2, other_controls: 0 });
  });

  test("A button is an image with a caption beneath.", () => {
    install_stylesheet("thinking_visual_shelf.css");
    const shelf = build_shelf();
    const layouts = buttons_in(shelf).map((button) => {
      const image = button.querySelector("img")!;
      const caption = button.querySelector(".thinking-visual-shelf__caption")!;
      return {
        images: button.querySelectorAll("img").length,
        image_comes_first: Boolean(image.compareDocumentPosition(caption) & Node.DOCUMENT_POSITION_FOLLOWING),
        flow: getComputedStyle(button).getPropertyValue("flex-direction"),
      };
    });
    expect(layouts).toEqual(shipped_clusters.flat().map(() => ({ images: 1, image_comes_first: true, flow: "column" })));
  });

  test("The person chooses the visual on the waiting screen.", async () => {
    const { page, waiting_area, shelf, waiting_area_hidden_before_sending } = await wait_on_the_waiting_screen();
    const shelf_state = { waiting: waiting_area.dataset.waitingKind, shelf_shown: !shelf.hidden, shipped_buttons: buttons_in(shelf).length };
    buttons_in(shelf)
      .find((button) => caption_of(button) === "Fluffy")!
      .click();
    const overlay = page.querySelector<HTMLElement>(".thinking-visual-overlay")!;
    const chosen_visual = {
      overlay_shown: !overlay.hidden,
      running_world: overlay.querySelector(".thinking-visual-overlay-host")!.firstElementChild!.className,
    };
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect({ waiting_area_hidden_before_sending, shelf_state, chosen_visual }).toEqual({
      waiting_area_hidden_before_sending: true,
      shelf_state: { waiting: "thinking", shelf_shown: true, shipped_buttons: shipped_clusters.flat().length },
      chosen_visual: { overlay_shown: true, running_world: "thinking-visual thinking-visual--clouds-in-the-sky" },
    });
  });

  test("The top band of the shelf holds the shipped styles.", async () => {
    await save_custom_style({ world_id: "fractal_clouds", display_name: "Birch" });
    const shelf = build_shelf();
    expect(captions_in(top_band_of(shelf))).toEqual(shipped_clusters.flat());
  });

  test("The shipped styles in the top band are clustered by world in fixed order.", async () => {
    const shelf = build_shelf();
    const clusters_when_empty = Array.from(top_band_of(shelf).children).map(captions_in);
    await save_custom_style({ world_id: "fractal_clouds", display_name: "Birch" });
    const clusters_with_a_custom_style = Array.from(top_band_of(shelf).children).map(captions_in);
    expect({ clusters_when_empty, clusters_with_a_custom_style }).toEqual({
      clusters_when_empty: shipped_clusters,
      clusters_with_a_custom_style: shipped_clusters,
    });
  });

  test("The bottom band of the shelf holds the custom styles.", async () => {
    await save_custom_style({ world_id: "fractal_clouds", display_name: "Birch" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber" });
    const shelf = build_shelf();
    expect({
      bottom_band: captions_in(bottom_band_of(shelf)!),
      top_band_has_custom_styles: captions_in(top_band_of(shelf)).some((caption) => ["Birch", "Amber"].includes(caption)),
    }).toEqual({ bottom_band: ["Birch", "Amber"], top_band_has_custom_styles: false });
  });

  test("The custom styles in the bottom band are listed with all worlds intermixed, in creation order.", async () => {
    await save_custom_style({ world_id: "fractal_clouds", display_name: "Zinc" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber" });
    await save_custom_style({ world_id: "fractal_clouds_WebGL", display_name: "Mist" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Birch" });
    const shelf = build_shelf();
    const bottom_buttons = buttons_in(bottom_band_of(shelf)!);
    const display_name_of = (world_id: string): string => thinking_visuals.find((world) => world.world_id === world_id)!.display_name;
    expect(bottom_buttons.map((button) => [caption_of(button), button.querySelector<HTMLElement>(".thinking-visual-shelf__icon")!.title])).toEqual([
      ["Zinc", display_name_of("fractal_clouds")],
      ["Amber", display_name_of("clouds_in_the_sky")],
      ["Mist", display_name_of("fractal_clouds_WebGL")],
      ["Birch", display_name_of("clouds_in_the_sky")],
    ]);
  });

  test("A thin seam between the top band and the bottom band shows once a custom style exists.", async () => {
    install_stylesheet("thinking_visual_shelf.css");
    const shelf = build_shelf();
    const seams_when_empty = shelf.querySelectorAll(".thinking-visual-shelf__seam").length;
    await save_custom_style({ world_id: "fractal_clouds", display_name: "Birch" });
    const seam = shelf.querySelector<HTMLElement>(".thinking-visual-shelf__seam")!;
    const order_of_parts = Array.from(shelf.children).map((part) => (part === seam ? "seam" : part === bottom_band_of(shelf) ? "bottom band" : "top band"));
    expect({
      seams_when_empty,
      seams_with_a_custom_style: shelf.querySelectorAll(".thinking-visual-shelf__seam").length,
      order_of_parts,
      is_thin: parseFloat(getComputedStyle(seam).getPropertyValue("height")) <= 2,
    }).toEqual({ seams_when_empty: 0, seams_with_a_custom_style: 1, order_of_parts: ["top band", "seam", "bottom band"], is_thin: true });
  });

  test("Every shipped button stays in its place when a new custom style is added.", async () => {
    const shelf = build_shelf();
    const placed_before = buttons_in(shelf).map(caption_of);
    await save_custom_style({ world_id: "fractal_clouds", display_name: "Birch" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber" });
    const placed_after = buttons_in(shelf).map(caption_of);
    expect(placed_after.slice(0, placed_before.length)).toEqual(placed_before);
  });

  test("A new custom style only grows the bottom band.", async () => {
    const shelf = build_shelf();
    const top_band_sizes: number[] = [];
    const bottom_bands: string[][] = [];
    for (const display_name of ["Birch", "Amber", "Zinc"]) {
      await save_custom_style({ world_id: "clouds_in_the_sky", display_name });
      top_band_sizes.push(buttons_in(top_band_of(shelf)).length);
      bottom_bands.push(captions_in(bottom_band_of(shelf)!));
    }
    expect({ top_band_sizes, bottom_bands }).toEqual({
      top_band_sizes: [7, 7, 7],
      bottom_bands: [["Birch"], ["Birch", "Amber"], ["Birch", "Amber", "Zinc"]],
    });
  });

  test("The button of `blank_screen` shows a swatch of the current colour.", async () => {
    write_blank_screen_color("#3366cc");
    const { page, shelf } = await wait_on_the_waiting_screen();
    const swatch_when_the_shelf_appears = swatch_color_of(buttons_in(shelf)[0]);
    buttons_in(shelf)[0].click();
    const color_control = page.querySelector<HTMLInputElement>(".thinking-visual-overlay-host input[type=color]")!;
    color_control.value = "#cc3366";
    color_control.dispatchEvent(new Event("change", { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect({
      swatch_when_the_shelf_appears,
      colour_in_the_preference: localStorage.getItem("otis_dio_blank_screen_color"),
      swatch_after_the_colour_was_changed: swatch_color_of(buttons_in(shelf)[0]),
    }).toEqual({
      swatch_when_the_shelf_appears: "#3366cc",
      colour_in_the_preference: "#cc3366",
      swatch_after_the_colour_was_changed: "#cc3366",
    });
  });

  test("Every shipped style's button shows its own prepared image (`{world_id}_{style_id}`).", () => {
    const shelf = build_shelf();
    const definitions = thinking_visuals.flatMap((world) => shipped_buttons_for_world(world));
    const styled = buttons_in(top_band_of(shelf))
      .map((button, index) => ({ button, definition: definitions[index] }))
      .filter(({ definition }) => definition.style_id !== undefined);
    const shown = styled.map(({ button }) => button.querySelector("img")!.getAttribute("src"));
    const expected = styled.map(({ definition }) => prepared_image(`${definition.world_id}_${definition.style_id}`));
    expect({
      styled_buttons: styled.length,
      prepared_images_exist: expected.every((image_URL) => image_URL !== undefined),
      each_shows_its_own: JSON.stringify(shown) === JSON.stringify(expected),
      all_different: new Set(shown).size === shown.length,
    }).toEqual({ styled_buttons: 6, prepared_images_exist: true, each_shows_its_own: true, all_different: true });
  });

  test("When a shipped style's prepared image is missing, its button shows the shared `Mode_placeholder` image in place of it.", () => {
    vi.spyOn(clouds_in_the_sky_module, "shipped_cloud_modes").mockReturnValue([
      { style_id: "never_rendered", display_name: "Unrendered", settings: default_clouds_in_the_sky_settings() },
    ]);
    const shelf = build_shelf();
    const unrendered_button = buttons_in(shelf).find((button) => caption_of(button) === "Unrendered")!;
    expect(unrendered_button.querySelector("img")!.getAttribute("src")).toBe(prepared_image("Mode_placeholder"));
  });

  test("A custom style's button shows its emblem.", async () => {
    const emblem = new Blob(["emblem"], { type: "image/webp" });
    const created_URLs = new Map<Blob, string>();
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      const object_URL = `blob:emblem-${created_URLs.size + 1}`;
      created_URLs.set(blob as Blob, object_URL);
      return object_URL;
    });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber", image_blob: emblem });
    const shelf = build_shelf();
    const custom_button = buttons_in(bottom_band_of(shelf)!)[0];
    expect(custom_button.querySelector("img")!.getAttribute("src")).toBe(created_URLs.get(emblem));
  });

  test("A custom style's emblem is a 128 px thumbnail painted from the Settings.", async () => {
    const paintings = record_canvas_painting();
    const emblems = capture_emblems();
    const host = document.createElement("div");
    document.body.append(host);
    void begin_save_new(host, "clouds_in_the_sky", default_clouds_in_the_sky_settings());
    const dialog = host.querySelector<HTMLDialogElement>("dialog")!;
    const name_input = dialog.querySelector<HTMLInputElement>(".custom-style-dialog__name")!;
    name_input.value = "Amber";
    name_input.dispatchEvent(new Event("input", { bubbles: true }));
    dialog.querySelector<HTMLButtonElement>(".custom-style-dialog__save")!.click();
    await vi.waitFor(() => expect(emblems).toHaveLength(1));
    const painting = paintings.get(emblems[0].canvas)!;
    expect({
      width: emblems[0].canvas.width,
      height: emblems[0].canvas.height,
      first_painted_area: painting[0],
      paints_more_than_the_clearing: painting.length > 1,
    }).toEqual({ width: 128, height: 128, first_painted_area: ["clearRect", 0, 0, 128, 128], paints_more_than_the_clearing: true });
  });

  test("Every button also shows its world's `hint_icon` in the corner.", async () => {
    install_stylesheet("thinking_visual_shelf.css");
    await save_custom_style({ world_id: "fractal_clouds_WebGL", display_name: "Mist" });
    const shelf = build_shelf();
    const owner_worlds = owner_worlds_of_buttons(["fractal_clouds_WebGL"]);
    const icons = buttons_in(shelf).map((button) => button.querySelector<HTMLElement>(".thinking-visual-shelf__icon")!);
    const corner_of = (icon: HTMLElement): string[] => {
      const style = getComputedStyle(icon);
      return ["top", "right", "bottom", "left"].filter((side) => !["", "auto"].includes(style.getPropertyValue(side)));
    };
    expect({
      icons_match_their_world: icons.map((icon) => icon.textContent).join("|") === owner_worlds.map((world) => world.hint_icon).join("|"),
      corners: Array.from(new Set(icons.map((icon) => corner_of(icon).join("-")))),
      position: Array.from(new Set(icons.map((icon) => getComputedStyle(icon).position))),
    }).toEqual({ icons_match_their_world: true, corners: ["top-left"], position: ["absolute"] });
  });

  test("The tooltip of the `hint_icon` is the world's `display_name`.", async () => {
    await save_custom_style({ world_id: "fractal_clouds_WebGL", display_name: "Mist" });
    const shelf = build_shelf();
    const owner_worlds = owner_worlds_of_buttons(["fractal_clouds_WebGL"]);
    const tooltips = buttons_in(shelf).map((button) => button.querySelector<HTMLElement>(".thinking-visual-shelf__icon")!.title);
    expect(tooltips).toEqual(owner_worlds.map((world) => world.display_name));
  });

  test("The `hint_icon` pins its colour instead of the theme tokens.", () => {
    install_stylesheet("thinking_visual_shelf.css");
    const shelf = build_shelf();
    const colours = Array.from(new Set(buttons_in(shelf).map((button) => getComputedStyle(button.querySelector(".thinking-visual-shelf__icon")!).getPropertyValue("color"))));
    const button_colour = getComputedStyle(buttons_in(shelf)[0]).getPropertyValue("color");
    expect({
      icon_colours_are_literal: colours.length === 1 && colours[0] !== "" && !colours[0].includes("var("),
      button_text_follows_the_theme: button_colour.includes("var("),
    }).toEqual({ icon_colours_are_literal: true, button_text_follows_the_theme: true });
  });

  test("The `hint_icon` pins an emoji font family instead of the theme tokens.", () => {
    install_stylesheet("thinking_visual_shelf.css");
    const shelf = build_shelf();
    const families = Array.from(new Set(buttons_in(shelf).map((button) => getComputedStyle(button.querySelector(".thinking-visual-shelf__icon")!).getPropertyValue("font-family"))));
    expect({
      one_family_list: families.length,
      names_an_emoji_font: /emoji/i.test(families[0]),
      uses_no_theme_token: !families[0].includes("var("),
    }).toEqual({ one_family_list: 1, names_an_emoji_font: true, uses_no_theme_token: true });
  });

  test("A symbol of the `hint_icon` that has a text form carries the emoji variation selector (`U+FE0F`).", () => {
    const variation_selector = String.fromCodePoint(0xfe0f);
    // Unicode lists the digits, # and * as Emoji only as the base of a keycap, so they are no symbols with a text form.
    const has_a_text_form = (symbol: string): boolean => /\p{Emoji}/u.test(symbol) && !/\p{Emoji_Presentation}/u.test(symbol) && !/[0-9#*]/.test(symbol);
    const symbols_with_a_text_form: string[] = [];
    const symbols_without_the_selector: string[] = [];
    for (const world of [...thinking_visuals, ...parked_thinking_visuals]) {
      const symbols = Array.from(world.hint_icon);
      symbols.forEach((symbol, index) => {
        if (!has_a_text_form(symbol)) return;
        symbols_with_a_text_form.push(symbol);
        if (symbols[index + 1] !== variation_selector) symbols_without_the_selector.push(`${world.world_id}: ${symbol}`);
      });
    }
    expect({ checks_a_symbol_with_a_text_form: symbols_with_a_text_form.length > 0, symbols_without_the_selector }).toEqual({
      checks_a_symbol_with_a_text_form: true,
      symbols_without_the_selector: [],
    });
  });

  test("Every shipped button carries a fixed shelf hotkey.", async () => {
    const first_shelf = build_shelf();
    const first_hotkeys = buttons_in(top_band_of(first_shelf)).map(hotkey_of);
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber", hotkey: "q" });
    const later_shelf = build_shelf();
    const later_hotkeys = buttons_in(top_band_of(later_shelf)).map(hotkey_of);
    expect({
      shipped_buttons: first_hotkeys.length,
      every_one_has_a_hotkey: first_hotkeys.every((hotkey) => hotkey !== undefined && hotkey !== ""),
      unchanged_on_a_later_shelf: JSON.stringify(first_hotkeys) === JSON.stringify(later_hotkeys),
    }).toEqual({ shipped_buttons: 7, every_one_has_a_hotkey: true, unchanged_on_a_later_shelf: true });
  });

  test("When the person gave a custom style a hotkey, the custom style carries that hotkey.", async () => {
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber", hotkey: "x" });
    const shelf = build_shelf();
    expect(buttons_in(bottom_band_of(shelf)!).map(hotkey_of)).toEqual(["x"]);
  });

  test("When the person gave a custom style no hotkey, the custom style carries none.", async () => {
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber" });
    const shelf = build_shelf();
    const [custom_button] = buttons_in(bottom_band_of(shelf)!);
    expect({ hotkey: hotkey_of(custom_button), has_the_attribute: custom_button.hasAttribute("data-thinking-visual-hotkey") }).toEqual({
      hotkey: undefined,
      has_the_attribute: false,
    });
  });

  test("A shelf hotkey is one letter or one decimal digit.", async () => {
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber", hotkey: "x" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Birch", hotkey: "5" });
    const shelf = build_shelf();
    const hotkeys = buttons_in(shelf).map(hotkey_of);
    expect({
      every_hotkey_is_one_letter_or_digit: hotkeys.every((hotkey) => hotkey !== undefined && /^[\p{L}\p{Nd}]$/u.test(hotkey)),
      hotkeys_on_the_shelf: hotkeys.length,
      punctuation: try_hotkey_in_a_dialog("!").rejected,
      space: try_hotkey_in_a_dialog(" ").rejected,
      two_letters: try_hotkey_in_a_dialog("ab", "paste").rejected,
      letter: try_hotkey_in_a_dialog("z").rejected,
      digit: try_hotkey_in_a_dialog("3").rejected,
    }).toEqual({
      every_hotkey_is_one_letter_or_digit: true,
      hotkeys_on_the_shelf: 9,
      punctuation: "true",
      space: "true",
      two_letters: "true",
      letter: "false",
      digit: "false",
    });
  });

  test("A shelf hotkey is stored in lower case.", async () => {
    const emblems = capture_emblems();
    const { dialog } = open_save_dialog();
    type_name(dialog, "Amber");
    press_hotkey_key(dialog, "X");
    dialog_part<HTMLButtonElement>(dialog, "save").click();
    await vi.waitFor(async () => expect(await read_stored_style_records()).toHaveLength(1));
    const [record] = await read_stored_style_records();
    expect({ emblems_captured: emblems.length, stored_hotkey: record.hotkey }).toEqual({ emblems_captured: 1, stored_hotkey: "x" });
  });

  test("A shelf hotkey is unique among the buttons of the shelf.", async () => {
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber", hotkey: "x" });
    const shelf = build_shelf();
    const hotkeys = buttons_in(shelf).map(hotkey_of);
    const shipped_button = buttons_in(top_band_of(shelf))[0];
    const taken_by_a_shipped_button = try_hotkey_in_a_dialog(hotkey_of(shipped_button)!);
    const taken_by_a_custom_style = try_hotkey_in_a_dialog("x");
    expect({
      hotkeys_on_the_shelf_are_all_different: new Set(hotkeys).size === hotkeys.length,
      shipped_hotkey: { rejected: taken_by_a_shipped_button.rejected, save_enabled: taken_by_a_shipped_button.save_enabled, names_the_owner: taken_by_a_shipped_button.message.includes(caption_of(shipped_button)) },
      custom_hotkey: { rejected: taken_by_a_custom_style.rejected, save_enabled: taken_by_a_custom_style.save_enabled, names_the_owner: taken_by_a_custom_style.message.includes("Amber") },
      free_hotkey: try_hotkey_in_a_dialog("y").rejected,
    }).toEqual({
      hotkeys_on_the_shelf_are_all_different: true,
      shipped_hotkey: { rejected: "true", save_enabled: false, names_the_owner: true },
      custom_hotkey: { rejected: "true", save_enabled: false, names_the_owner: true },
      free_hotkey: "false",
    });
  });

  test("The button carries the shelf hotkey as `data-thinking-visual-hotkey`.", async () => {
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Amber", hotkey: "x" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Zen", hotkey: "q" });
    const shelf = build_shelf();
    const mismatches = buttons_in(shelf)
      .map((button) => {
        const parts = caption_parts_of(button);
        const shown = (parts.bold ?? parts.suffix?.trim().slice(1, -1) ?? "").toLowerCase();
        return { caption: caption_of(button), attribute: hotkey_of(button), shown };
      })
      .filter((button) => button.attribute !== button.shown);
    expect(mismatches).toEqual([]);
  });

  async function captions_of_custom_styles(styles: ReadonlyArray<{ display_name: string; hotkey?: string }>): Promise<HTMLButtonElement[]> {
    install_stylesheet("thinking_visual_shelf.css");
    for (const style of styles) await save_custom_style({ world_id: "clouds_in_the_sky", ...style });
    return buttons_in(bottom_band_of(build_shelf())!);
  }

  const is_bold = (element: Element | null): boolean => ["700", "bold"].includes(getComputedStyle(element!).getPropertyValue("font-weight"));

  test("When the caption contains the hotkey, its first matching character, compared without regard to case, is bold (`caption_with_hotkey`).", async () => {
    const buttons = await captions_of_custom_styles([
      { display_name: "Big bang", hotkey: "b" },
      { display_name: "Mossy lane", hotkey: "l" },
      { display_name: "Sunny", hotkey: "s" },
    ]);
    expect(
      buttons.map((button) => {
        const { before, bold, after } = caption_parts_of(button);
        return { before, bold, after, bold_is_heavier: is_bold(button.querySelector(".thinking-visual-shelf__hotkey")) };
      }),
    ).toEqual([
      { before: "", bold: "B", after: "ig bang", bold_is_heavier: true },
      { before: "Mossy ", bold: "l", after: "ane", bold_is_heavier: true },
      { before: "", bold: "S", after: "unny", bold_is_heavier: true },
    ]);
  });

  test("When the caption does not contain the hotkey, \" (X)\" follows the caption in normal weight, with X the hotkey in upper case (`caption_with_hotkey`).", async () => {
    const [button] = await captions_of_custom_styles([{ display_name: "Zen", hotkey: "q" }]);
    const { before, bold, suffix } = caption_parts_of(button);
    expect({ before, bold, suffix, suffix_is_heavier: is_bold(button.querySelector(".thinking-visual-shelf__hotkey-suffix")) }).toEqual({
      before: "Zen",
      bold: null,
      suffix: " (Q)",
      suffix_is_heavier: false,
    });
  });

  test("When the caption does not contain the hotkey and the upper case of the hotkey is longer than one character, X in \" (X)\" is the hotkey in its own case (`caption_with_hotkey`).", async () => {
    const [button] = await captions_of_custom_styles([{ display_name: "Zen", hotkey: "ß" }]);
    expect(caption_parts_of(button).suffix).toBe(" (ß)");
  });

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
  function anchored_sides(element: Element): string[] {
    const style = getComputedStyle(element);
    return ["top", "right", "bottom", "left"].filter((side) => !["", "auto"].includes(style.getPropertyValue(side)));
  }

  test("Each cloud world owns its panels: the Meadow panel, the Clouds panel, and the actions panel.", () => {
    const owned = run_in_each_cloud_world((world) => {
      const shadow = world.element.shadowRoot!;
      return {
        meadow_panel: shadow.querySelector(".world-panel--meadow .world-panel__title")?.textContent,
        clouds_panel: shadow.querySelector(".world-panel--clouds .world-panel__title")?.textContent,
        actions_panel: shadow.querySelector(".world-panel--actions") !== null,
      };
    });
    expect(owned).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, meadow_panel: "Meadow", clouds_panel: "Clouds", actions_panel: true })),
    );
  });

  test("The Meadow panel is in the top-left corner.", () => {
    install_stylesheet("world_panels.css");
    const world = mount_cloud_world(cloud_world_kinds[0]);
    const panel = panel_of(world, "meadow");
    expect({ position: getComputedStyle(panel).position, anchored_sides: anchored_sides(panel) }).toEqual({
      position: "absolute",
      anchored_sides: ["top", "left"],
    });
  });

  test("The Clouds panel is in the bottom-right corner.", () => {
    install_stylesheet("world_panels.css");
    const world = mount_cloud_world(cloud_world_kinds[0]);
    const panel = panel_of(world, "clouds");
    expect({ position: getComputedStyle(panel).position, anchored_sides: anchored_sides(panel) }).toEqual({
      position: "absolute",
      anchored_sides: ["right", "bottom"],
    });
  });

  test("The actions panel is centered on the top edge.", () => {
    install_stylesheet("world_panels.css");
    const world = mount_cloud_world(cloud_world_kinds[0]);
    const panel = panel_of(world, "actions");
    const style = getComputedStyle(panel);
    expect({
      position: style.position,
      anchored_sides: anchored_sides(panel),
      left_edge_at: style.getPropertyValue("left"),
      pulled_back_by_half_its_width: style.getPropertyValue("transform"),
    }).toEqual({
      position: "absolute",
      anchored_sides: ["top", "left"],
      left_edge_at: "50%",
      pulled_back_by_half_its_width: "translateX(-50%)",
    });
  });

  test("A world opens with the settings panels closed.", () => {
    const opened = run_in_each_cloud_world((world) => ({
      open_panels: world.read_open_panels(),
      meadow_panel_hidden: panel_of(world, "meadow").hidden,
      clouds_panel_hidden: panel_of(world, "clouds").hidden,
    }));
    expect(opened).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, open_panels: [], meadow_panel_hidden: true, clouds_panel_hidden: true })),
    );
  });

  test("`M` toggles the Meadow panel.", () => {
    const toggled = run_in_each_cloud_world((world) => {
      press_key("m");
      const after_the_first_press = world.read_open_panels();
      press_key("m");
      return { after_the_first_press, after_the_second_press: world.read_open_panels() };
    });
    expect(toggled).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, after_the_first_press: ["meadow"], after_the_second_press: [] })),
    );
  });

  test("`C` toggles the Clouds panel.", () => {
    const toggled = run_in_each_cloud_world((world) => {
      press_key("c");
      const after_the_first_press = world.read_open_panels();
      press_key("c");
      return { after_the_first_press, after_the_second_press: world.read_open_panels() };
    });
    expect(toggled).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, after_the_first_press: ["clouds"], after_the_second_press: [] })),
    );
  });

  test("The actions panel shows while at least one settings panel is open.", () => {
    const shown = run_in_each_cloud_world((world) => {
      const actions_panel = panel_of(world, "actions");
      const hidden_after: boolean[] = [Boolean(actions_panel.hidden)];
      for (const key of ["m", "c", "m", "c"]) {
        press_key(key);
        hidden_after.push(Boolean(actions_panel.hidden));
      }
      return { hidden_after_each_step: hidden_after };
    });
    expect(shown).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, hidden_after_each_step: [true, false, false, false, true] })),
    );
  });

  test("While a settings panel is open, a frame-rate readout shows in the world's bottom-left corner.", () => {
    install_stylesheet("fps_counter.css");
    const readouts = run_in_each_cloud_world((world) => {
      const readout = world.element.shadowRoot!.querySelector<HTMLElement>(".fps-counter")!;
      const active_states = [readout.dataset.active];
      press_key("m");
      active_states.push(readout.dataset.active);
      const style = getComputedStyle(readout);
      const shown_and_placed = { opacity: style.getPropertyValue("opacity"), anchored_sides: anchored_sides(readout) };
      press_key("m");
      active_states.push(readout.dataset.active);
      return { active_states, shown_and_placed, unit: readout.querySelector(".fps-counter__unit")?.textContent };
    });
    expect(readouts).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        active_states: ["false", "true", "false"],
        shown_and_placed: { opacity: "1", anchored_sides: ["bottom", "left"] },
        unit: "fps",
      })),
    );
  });

  test("A settings panel shows its friendly controls.", () => {
    const shown = run_in_each_cloud_world((world) => {
      press_key("m");
      press_key("c");
      return { meadow_panel: visible_labels_of(panel_of(world, "meadow")), clouds_panel: visible_labels_of(panel_of(world, "clouds")) };
    });
    expect(shown).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        meadow_panel: roster_labels(kind.world_id, "meadow", "friendly"),
        clouds_panel: roster_labels(kind.world_id, "clouds", "friendly"),
      })),
    );
  });

  test("While the world's expert flag is on, a settings panel shows its expert controls as well.", () => {
    const shown = run_in_each_cloud_world((world) => {
      press_key("m");
      press_key("c");
      press_key("e");
      return { meadow_panel: visible_labels_of(panel_of(world, "meadow")), clouds_panel: visible_labels_of(panel_of(world, "clouds")) };
    });
    expect(shown).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        meadow_panel: roster_labels(kind.world_id, "meadow"),
        clouds_panel: roster_labels(kind.world_id, "clouds"),
      })),
    );
  });

  test("The expert controls take their places among the friendly controls in the panel's order.", () => {
    const placed = run_in_each_cloud_world((world, world_id) => {
      press_key("m");
      press_key("c");
      press_key("e");
      const roster = roster_of(world_id);
      const first_expert_index = roster.findIndex((entry) => !entry.friendly);
      return {
        order_in_the_meadow_panel: rows_of(panel_of(world, "meadow")).map(label_of),
        order_in_the_clouds_panel: rows_of(panel_of(world, "clouds")).map(label_of),
        some_friendly_control_follows_an_expert_one: roster.slice(first_expert_index).some((entry) => entry.friendly),
      };
    });
    expect(placed).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        order_in_the_meadow_panel: roster_labels(kind.world_id, "meadow"),
        order_in_the_clouds_panel: roster_labels(kind.world_id, "clouds"),
        some_friendly_control_follows_an_expert_one: true,
      })),
    );
  });

  test("The friendly controls shift when the expert controls appear.", () => {
    const shifts = run_in_each_cloud_world((world, world_id) => {
      press_key("m");
      press_key("c");
      const friendly_labels = (panel: "meadow" | "clouds") => roster_labels(world_id, panel, "friendly");
      const positions = (panel: "meadow" | "clouds") => visible_labels_of(panel_of(world, panel));
      const before = { meadow: positions("meadow"), clouds: positions("clouds") };
      press_key("e");
      const after = { meadow: positions("meadow"), clouds: positions("clouds") };
      const shift_of = (panel: "meadow" | "clouds") =>
        friendly_labels(panel).map((label) => after[panel].indexOf(label) - before[panel].indexOf(label));
      const expert_controls_above = (panel: "meadow" | "clouds") =>
        friendly_labels(panel).map((label) => {
          const panel_roster = roster_of(world_id).filter((entry) => entry.panel === panel);
          return panel_roster.slice(0, panel_roster.findIndex((entry) => entry.label === label)).filter((entry) => !entry.friendly).length;
        });
      return {
        meadow_panel_shifts_by_the_expert_controls_above: shift_of("meadow").join() === expert_controls_above("meadow").join(),
        clouds_panel_shifts_by_the_expert_controls_above: shift_of("clouds").join() === expert_controls_above("clouds").join(),
        some_friendly_control_moves: [...shift_of("meadow"), ...shift_of("clouds")].some((shift) => shift > 0),
      };
    });
    expect(shifts).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        meadow_panel_shifts_by_the_expert_controls_above: true,
        clouds_panel_shifts_by_the_expert_controls_above: true,
        some_friendly_control_moves: true,
      })),
    );
  });

  test("`E` toggles the world's expert flag for all its panels at once.", () => {
    const toggled = run_in_each_cloud_world((world) => {
      press_key("m");
      press_key("c");
      const hidden_rows = () => ({
        meadow_panel: rows_of(panel_of(world, "meadow")).filter((row) => row.hidden).length,
        clouds_panel: rows_of(panel_of(world, "clouds")).filter((row) => row.hidden).length,
      });
      const before = hidden_rows();
      press_key("e");
      const after_the_first_press = hidden_rows();
      press_key("e");
      return { before, after_the_first_press, after_the_second_press: hidden_rows() };
    });
    expect(toggled).toEqual(
      cloud_world_kinds.map((kind) => {
        const hidden_when_off = {
          meadow_panel: roster_labels(kind.world_id, "meadow", "expert").length,
          clouds_panel: roster_labels(kind.world_id, "clouds", "expert").length,
        };
        return {
          world_id: kind.world_id,
          before: hidden_when_off,
          after_the_first_press: { meadow_panel: 0, clouds_panel: 0 },
          after_the_second_press: hidden_when_off,
        };
      }),
    );
  });

  test("The expert flag starts off.", () => {
    const starts = run_in_each_cloud_world((world) => {
      press_key("m");
      press_key("c");
      return {
        hidden_in_the_meadow_panel: rows_of(panel_of(world, "meadow")).filter((row) => row.hidden).map(label_of),
        hidden_in_the_clouds_panel: rows_of(panel_of(world, "clouds")).filter((row) => row.hidden).map(label_of),
      };
    });
    expect(starts).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        hidden_in_the_meadow_panel: roster_labels(kind.world_id, "meadow", "expert"),
        hidden_in_the_clouds_panel: roster_labels(kind.world_id, "clouds", "expert"),
      })),
    );
  });

  test("The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.", () => {
    const stored_flag = () => localStorage.getItem("otis_dio_expert_world_ids");
    const first_world = mount_cloud_world(cloud_world_kinds[0]);
    press_key("e");
    const after_the_first_world = stored_flag();
    first_world.dispose();
    const second_world = mount_cloud_world(cloud_world_kinds[1]);
    press_key("m");
    const second_world_starts_in_friendly_mode = rows_of(panel_of(second_world, "meadow")).some((row) => row.hidden);
    press_key("e");
    expect({
      after_the_first_world,
      second_world_starts_in_friendly_mode,
      after_the_second_world: stored_flag(),
    }).toEqual({
      after_the_first_world: JSON.stringify([cloud_world_kinds[0].world_id]),
      second_world_starts_in_friendly_mode: true,
      after_the_second_world: JSON.stringify([cloud_world_kinds[0].world_id, cloud_world_kinds[1].world_id]),
    });
  });

  test("While a settings panel is open, the person can edit the Settings.", () => {
    const edited = run_in_each_cloud_world((world, world_id) => {
      press_key("m");
      press_key("c");
      const cloud_count = number_input_for(world, world_id, "target_cloud_count");
      const flower_count = number_input_for(world, world_id, "flowers_count");
      set_slider(cloud_count, Number(cloud_count.max));
      set_slider(flower_count, Number(flower_count.min));
      return {
        target_cloud_count: settings_of(world).target_cloud_count,
        flowers_count: settings_of(world).flowers_count,
        asked_for: { target_cloud_count: Number(cloud_count.max), flowers_count: Number(flower_count.min) },
      };
    });
    expect(edited.map((world) => ({ world_id: world.world_id, target_cloud_count: world.target_cloud_count, flowers_count: world.flowers_count }))).toEqual(
      edited.map((world) => ({ world_id: world.world_id, ...world.asked_for })),
    );
  });

  test("While a settings panel is open, the scene is completed and frozen.", () => {
    use_frame_clock();
    const scenes = run_in_each_cloud_world((world, world_id) => {
      start_running_world(world);
      press_key("m");
      const target_cloud_count = settings_of(world).target_cloud_count;
      const sky_at_opening = read_sky(world, world_id);
      const growth_at_opening = latest_growth();
      const meadow_at_opening = growth_state_of(world);
      advance_clock(5);
      const sky_later = read_sky(world, world_id);
      return {
        sky_is_full_and_in_view: sky_at_opening.count === target_cloud_count && sky_at_opening.visible === target_cloud_count,
        meadow_is_grown: meadow_at_opening === "grown",
        sky_unchanged_since: JSON.stringify(sky_later.positions) === JSON.stringify(sky_at_opening.positions),
        meadow_unchanged_since: JSON.stringify(latest_growth()) === JSON.stringify(growth_at_opening),
      };
    });
    expect(scenes).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        sky_is_full_and_in_view: true,
        meadow_is_grown: true,
        sky_unchanged_since: true,
        meadow_unchanged_since: true,
      })),
    );
  });

  test("While a settings panel is open, the clouds hold still.", () => {
    use_frame_clock();
    const sky_while_open = run_in_each_cloud_world((world, world_id) => {
      start_running_world(world);
      press_key("c");
      const sky_at_opening = read_sky(world, world_id);
      advance_clock(5);
      const sky_later = read_sky(world, world_id);
      return {
        clouds_in_view: sky_at_opening.count > 0 && sky_at_opening.visible === sky_at_opening.count,
        positions_unchanged: JSON.stringify(sky_later.positions) === JSON.stringify(sky_at_opening.positions),
      };
    });
    expect(sky_while_open).toEqual(cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, clouds_in_view: true, positions_unchanged: true })));
  });

  test("The meadow stands full-grown while a settings panel is open.", () => {
    use_frame_clock();
    const meadows = run_in_each_cloud_world((world) => {
      world.start();
      advance_clock(0.3);
      const growth_before = latest_growth()!;
      const targets = settings_of(world);
      press_key("m");
      const growth_while_open = latest_growth()!;
      return {
        was_still_growing: growth_before.grass_scale < Number(targets.grass_height_scale),
        grass_is_full: growth_while_open.grass_scale === targets.grass_height_scale,
        flowers_are_full: growth_while_open.flower_scale === targets.flowers_size_scale,
      };
    });
    expect(meadows).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, was_still_growing: true, grass_is_full: true, flowers_are_full: true })),
    );
  });

  test("The meadow returns to its growth when the last settings panel closes.", () => {
    use_frame_clock();
    const meadows = run_in_each_cloud_world((world) => {
      world.set_time_scale(30);
      world.start();
      advance_clock(3);
      const grass_scale_before_opening = latest_growth()!.grass_scale;
      const target = Number(settings_of(world).grass_height_scale);
      const grass_scale_after = (action: () => void): number => {
        action();
        return latest_growth()!.grass_scale;
      };
      const with_both_panels_open = grass_scale_after(() => {
        press_key("m");
        press_key("c");
      });
      const with_one_panel_closed = grass_scale_after(() => press_key("m"));
      const with_the_last_panel_closed = grass_scale_after(() => press_key("c"));
      return {
        was_partly_grown_before: grass_scale_before_opening > 0 && grass_scale_before_opening < target,
        full_while_panels_are_open: with_both_panels_open === target && with_one_panel_closed === target,
        back_to_its_growth_when_the_last_closes: with_the_last_panel_closed > 0 && with_the_last_panel_closed < target,
        resumes_where_it_stood: Math.abs(with_the_last_panel_closed - grass_scale_before_opening) < 0.05,
      };
    });
    expect(meadows).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        was_partly_grown_before: true,
        full_while_panels_are_open: true,
        back_to_its_growth_when_the_last_closes: true,
        resumes_where_it_stood: true,
      })),
    );
  });

  test("Every control applies live.", () => {
    // A range input snaps a value to its own limits, so the control is driven to whichever limit it is not already at, and the input's own value afterwards is what the setting must follow.
    function drive_to_the_other_limit(input: HTMLInputElement): boolean {
      const current = Number(input.value);
      const target = [input.min, input.max].map(Number).find((limit) => limit !== current);
      if (target === undefined) return false;
      set_slider(input, target);
      return Number(input.value) !== current;
    }

    const unresponsive = run_in_each_cloud_world((world, world_id) => {
      press_key("m");
      press_key("c");
      const failures: string[] = [];
      for (const entry of roster_of(world_id)) {
        const row = row_of(world, entry);
        const setting = (field: string | undefined) => settings_of(world)[field!];
        if (entry.kind === "number") {
          const input = row.querySelector<HTMLInputElement>("input")!;
          if (!drive_to_the_other_limit(input) || setting(entry.field) !== Number(input.value)) failures.push(entry.label);
        } else if (entry.kind === "checkbox") {
          const input = row.querySelector<HTMLInputElement>("input")!;
          input.checked = !input.checked;
          input.dispatchEvent(new Event("change", { bubbles: true }));
          if (setting(entry.field) !== input.checked) failures.push(entry.label);
        } else if (entry.kind === "select") {
          const select = row.querySelector<HTMLSelectElement>("select")!;
          select.value = entry.options!.find((option) => option !== select.value)!;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          if (setting(entry.field) !== select.value) failures.push(entry.label);
        } else {
          const [min_input, max_input] = Array.from(row.querySelectorAll<HTMLInputElement>("input"));
          const min_moved = drive_to_the_other_limit(min_input);
          const max_moved = drive_to_the_other_limit(max_input);
          const min_followed = setting(entry.min_field) === Number(min_input.value);
          const max_followed = setting(entry.max_field) === Number(max_input.value);
          if (!(min_moved || max_moved) || !min_followed || !max_followed) failures.push(entry.label);
        }
      }
      return { controls_that_did_not_apply: failures };
    });
    expect(unresponsive).toEqual(cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, controls_that_did_not_apply: [] })));
  });

  test("A change of cloud count reconciles the population at once.", () => {
    use_frame_clock();
    const reconciled = run_in_each_cloud_world((world, world_id) => {
      start_running_world(world, 5);
      press_key("c");
      const cloud_count = number_input_for(world, world_id, "target_cloud_count");
      const sky_before = read_sky(world, world_id);
      set_slider(cloud_count, Number(cloud_count.max));
      const after_increase = read_sky(world, world_id);
      set_slider(cloud_count, Number(cloud_count.min));
      const after_decrease = read_sky(world, world_id);
      return {
        increase_adds_the_missing_clouds: after_increase.count === Number(cloud_count.max),
        added_clouds_are_in_view: after_increase.visible - sky_before.visible === Number(cloud_count.max) - sky_before.count,
        decrease_removes_the_excess_clouds: after_decrease.count === Number(cloud_count.min),
      };
    });
    expect(reconciled).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        increase_adds_the_missing_clouds: true,
        added_clouds_are_in_view: true,
        decrease_removes_the_excess_clouds: true,
      })),
    );
  });

  test("The Clouds panel carries Animate, which lets the clouds move.", () => {
    use_frame_clock();
    const animated = run_in_each_cloud_world((world, world_id) => {
      start_running_world(world);
      press_key("c");
      const sky_at_opening = read_sky(world, world_id);
      advance_clock(5);
      const held_still = JSON.stringify(read_sky(world, world_id).positions) === JSON.stringify(sky_at_opening.positions);
      click_panel_button(world, "clouds", "Animate");
      const sky_before_animating = read_sky(world, world_id);
      advance_clock(5);
      const moves_with_animate = JSON.stringify(read_sky(world, world_id).positions) !== JSON.stringify(sky_before_animating.positions);
      return { clouds_in_view: sky_at_opening.count > 0 && sky_at_opening.visible === sky_at_opening.count, held_still_before_animate: held_still, moves_with_animate };
    });
    expect(animated).toEqual(
      cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, clouds_in_view: true, held_still_before_animate: true, moves_with_animate: true })),
    );
  });

  test("The Clouds panel carries Respawn, which replaces the sky's clouds from the current Settings.", () => {
    use_frame_clock();
    const respawned = run_in_each_cloud_world((world, world_id) => {
      start_running_world(world, 5);
      press_key("c");
      const cloud_count = number_input_for(world, world_id, "target_cloud_count");
      set_slider(cloud_count, 3);
      const sky_before = read_sky(world, world_id);
      click_panel_button(world, "clouds", "Respawn");
      const sky_after = read_sky(world, world_id);
      return {
        clouds_before: sky_before.count,
        clouds_after: sky_after.count,
        none_of_the_old_clouds_remain: sky_after.clouds.every((cloud) => !sky_before.clouds.includes(cloud)),
        the_new_clouds_are_in_view: sky_after.visible === sky_after.count,
      };
    });
    expect(respawned).toEqual(
      cloud_world_kinds.map((kind) => ({
        world_id: kind.world_id,
        clouds_before: 3,
        clouds_after: 3,
        none_of_the_old_clouds_remain: true,
        the_new_clouds_are_in_view: true,
      })),
    );
  });

  test("The actions panel carries New and Update.", () => {
    const carried = run_in_each_cloud_world((world) => ({
      buttons: Array.from(panel_of(world, "actions").querySelectorAll("button")).map((button) => button.textContent?.split(" ")[0]),
    }));
    expect(carried).toEqual(cloud_world_kinds.map((kind) => ({ world_id: kind.world_id, buttons: ["New", "Update"] })));
  });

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

  function scratch_canvas(): HTMLCanvasElement {
    return Array.from(document.body.children).find((child): child is HTMLCanvasElement => child instanceof HTMLCanvasElement)!;
  }

  // The emblem the dialog paints for a Settings object, as the drawing calls it makes, with the seed pinned so only the Settings can differ.
  function emblem_painted_for(settings: object, paintings: WeakMap<HTMLCanvasElement, Paint_call[]>): string {
    const { dialog } = open_save_dialog({ settings });
    const painting = JSON.stringify(paintings.get(scratch_canvas()));
    dialog_part<HTMLButtonElement>(dialog, "cancel").click();
    return painting;
  }

  test("The custom style dialog saves a custom style.", async () => {
    capture_emblems();
    const outcome = await save_a_style_through_the_dialog({ name: "Evening" });
    const [stored] = await read_stored_style_records();
    expect({
      outcome_kind: outcome.kind,
      saved_the_minted_id: outcome.kind === "saved" && outcome.style_id === stored.style_id && outcome.style_id.length > 0,
      stored_records: (await read_stored_style_records()).length,
      known_to_the_app: all_custom_styles().map((style) => style.display_name),
    }).toEqual({ outcome_kind: "saved", saved_the_minted_id: true, stored_records: 1, known_to_the_app: ["Evening"] });
  });

  test("In the custom style dialog, the person names the style.", async () => {
    capture_emblems();
    const { dialog, outcome } = open_save_dialog();
    const save_button = dialog_part<HTMLButtonElement>(dialog, "save");
    const save_enabled_without_a_name = !save_button.disabled;
    type_name(dialog, "   ");
    const save_enabled_with_a_blank_name = !save_button.disabled;
    type_name(dialog, "  Evening glow  ");
    const save_enabled_with_a_name = !save_button.disabled;
    save_button.click();
    await outcome;
    expect({
      save_enabled_without_a_name,
      save_enabled_with_a_blank_name,
      save_enabled_with_a_name,
      saved_name: all_custom_styles().map((style) => style.display_name),
    }).toEqual({
      save_enabled_without_a_name: false,
      save_enabled_with_a_blank_name: false,
      save_enabled_with_a_name: true,
      saved_name: ["Evening glow"],
    });
  });

  test("In the custom style dialog, the person may give the style a shelf hotkey.", async () => {
    capture_emblems();
    const without_a_hotkey = open_save_dialog();
    type_name(without_a_hotkey.dialog, "Amber");
    const save_enabled_without_a_hotkey = !dialog_part<HTMLButtonElement>(without_a_hotkey.dialog, "save").disabled;
    dialog_part<HTMLButtonElement>(without_a_hotkey.dialog, "save").click();
    await without_a_hotkey.outcome;
    await save_a_style_through_the_dialog({ name: "Birch", hotkey_key: "x" });
    await vi.waitFor(() => expect(all_custom_styles()).toHaveLength(2));
    expect({
      save_enabled_without_a_hotkey,
      hotkeys_saved: all_custom_styles().map((style) => style.hotkey),
    }).toEqual({ save_enabled_without_a_hotkey: true, hotkeys_saved: [undefined, "x"] });
  });

  test("In the custom style dialog, the app paints the emblem of the style from the Settings.", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.25);
    const paintings = record_canvas_painting();
    const settings = default_clouds_in_the_sky_settings();
    const other_settings = { ...settings, target_cloud_count: 3, silhouette: "varied" as const, flowers_count: 40 };
    const first_painting = emblem_painted_for(settings, paintings);
    const repeated_painting = emblem_painted_for(settings, paintings);
    const other_painting = emblem_painted_for(other_settings, paintings);
    expect({
      paints_something: first_painting.length > 100,
      same_settings_paint_the_same_emblem: first_painting === repeated_painting,
      other_settings_paint_another_emblem: first_painting !== other_painting,
    }).toEqual({ paints_something: true, same_settings_paint_the_same_emblem: true, other_settings_paint_another_emblem: true });
  });

  test("In the custom style dialog, Reroll paints the emblem anew.", () => {
    vi.spyOn(Math, "random").mockReturnValueOnce(0.25).mockReturnValue(0.75);
    const paintings = record_canvas_painting();
    const { dialog } = open_save_dialog();
    const scratch_log = paintings.get(scratch_canvas())!;
    const first_painting = JSON.stringify(scratch_log);
    scratch_log.length = 0;
    dialog_part<HTMLButtonElement>(dialog, "reroll").click();
    const rerolled_painting = JSON.stringify(scratch_log);
    expect({
      first_painting_exists: first_painting.length > 100,
      reroll_paints_again: rerolled_painting.length > 100,
      reroll_paints_a_different_emblem: rerolled_painting !== first_painting,
    }).toEqual({ first_painting_exists: true, reroll_paints_again: true, reroll_paints_a_different_emblem: true });
  });

  test("Save adds the style's button to the shelf's bottom band.", async () => {
    capture_emblems();
    const shelf = build_shelf();
    const bottom_band_before = bottom_band_of(shelf);
    await save_a_style_through_the_dialog({ name: "Evening" });
    await vi.waitFor(() => expect(bottom_band_of(shelf)).not.toBeNull());
    expect({ bottom_band_before, bottom_band_after: captions_in(bottom_band_of(shelf)!), top_band_after: captions_in(top_band_of(shelf)).includes("Evening") }).toEqual({
      bottom_band_before: null,
      bottom_band_after: ["Evening"],
      top_band_after: false,
    });
  });

  async function open_the_update_dialog(display_name: string, hotkey?: string) {
    const world = await start_world_from_a_custom_style("clouds_in_the_sky", display_name, hotkey);
    click_panel_button(world, "actions", "Update");
    return { world, dialog: dialog_of(world)! };
  }

  function shelf_in_the_document(): HTMLElement {
    return document.body.querySelector<HTMLElement>(".thinking-visual-shelf")!;
  }

  test("The dialog opened by Update renames the style.", async () => {
    capture_emblems();
    const { world, dialog } = await open_the_update_dialog("Evening");
    const name_when_opened = dialog_part<HTMLInputElement>(dialog, "name").value;
    type_name(dialog, "Dusk");
    await save_through_the_open_dialog(world, {});
    await vi.waitFor(() => expect(all_custom_styles()[0].display_name).toBe("Dusk"));
    const [record] = await read_stored_style_records();
    expect({
      name_when_opened,
      name_in_the_app: all_custom_styles().map((style) => style.display_name),
      name_in_storage: record.display_name,
      name_on_the_shelf: captions_in(bottom_band_of(shelf_in_the_document())!),
    }).toEqual({ name_when_opened: "Evening", name_in_the_app: ["Dusk"], name_in_storage: "Dusk", name_on_the_shelf: ["Dusk"] });
  });

  test("The dialog opened by Update changes the style's hotkey.", async () => {
    capture_emblems();
    const { world, dialog } = await open_the_update_dialog("Evening", "x");
    const hotkey_when_opened = dialog_part<HTMLInputElement>(dialog, "hotkey").value;
    press_hotkey_key(dialog, "y");
    await save_through_the_open_dialog(world, {});
    await vi.waitFor(() => expect(all_custom_styles()[0].hotkey).toBe("y"));
    const [record] = await read_stored_style_records();
    expect({
      hotkey_when_opened,
      hotkey_in_storage: record.hotkey,
      hotkey_on_the_shelf: buttons_in(bottom_band_of(shelf_in_the_document())!).map(hotkey_of),
    }).toEqual({ hotkey_when_opened: "x", hotkey_in_storage: "y", hotkey_on_the_shelf: ["y"] });
  });

  test("The dialog opened by Update saves the current Settings.", async () => {
    capture_emblems();
    const world = await start_world_from_a_custom_style("clouds_in_the_sky", "Evening");
    press_key("c");
    const cloud_count = number_input_for(world, "clouds_in_the_sky", "target_cloud_count");
    set_slider(cloud_count, Number(cloud_count.max));
    click_panel_button(world, "actions", "Update");
    await save_through_the_open_dialog(world, {});
    await vi.waitFor(async () => expect(((await read_stored_style_records())[0].settings as { target_cloud_count: number }).target_cloud_count).toBe(Number(cloud_count.max)));
    const [record] = await read_stored_style_records();
    expect(record.settings).toEqual(world.read_settings());
  });

  test("The dialog opened by Update saves a fresh emblem.", async () => {
    const emblems = capture_emblems();
    const paintings = record_canvas_painting();
    const object_URLs = new Map<Blob, string>();
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      const object_URL = `blob:emblem-${object_URLs.size + 1}`;
      object_URLs.set(blob as Blob, object_URL);
      return object_URL;
    });
    const revoked_URLs: string[] = [];
    vi.spyOn(URL, "revokeObjectURL").mockImplementation((object_URL) => {
      revoked_URLs.push(object_URL);
    });
    const first_emblem = new Blob(["first emblem"], { type: "image/webp" });
    await save_custom_style({ world_id: "clouds_in_the_sky", display_name: "Evening", image_blob: first_emblem });
    const world = start_world_from_the_shelf_button("Evening");
    const shelf_image_before = buttons_in(bottom_band_of(shelf_in_the_document())!)[0].querySelector("img")!.getAttribute("src");
    click_panel_button(world, "actions", "Update");
    const painted_when_opened = (paintings.get(scratch_canvas())?.length ?? 0) > 1;
    await save_through_the_open_dialog(world, {});
    await vi.waitFor(() => expect(revoked_URLs).not.toEqual([]));
    const captured_emblem = emblems.at(-1)!.blob;
    expect({
      painted_when_opened,
      emblem_captured_on_save: emblems.length,
      shelf_shows_the_captured_emblem: buttons_in(bottom_band_of(shelf_in_the_document())!)[0].querySelector("img")!.getAttribute("src") === object_URLs.get(captured_emblem),
      shelf_image_changed: shelf_image_before !== object_URLs.get(captured_emblem),
      replaced_emblem_released: revoked_URLs.includes(object_URLs.get(first_emblem)!),
    }).toEqual({
      painted_when_opened: true,
      emblem_captured_on_save: 1,
      shelf_shows_the_captured_emblem: true,
      shelf_image_changed: true,
      replaced_emblem_released: true,
    });
  });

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

  test("A style carries its identity beside its Settings.", async () => {
    capture_emblems();
    await save_a_style_through_the_dialog({ name: "Evening", hotkey_key: "x" });
    await vi.waitFor(async () => expect(await read_stored_style_records()).toHaveLength(1));
    const [record] = await read_stored_style_records();
    const identity = ["style_id", "world_id", "display_name", "hotkey", "created_at"];
    expect({
      identity_fields_on_the_record: identity.filter((field) => record[field] !== undefined),
      identity_fields_inside_the_settings: identity.filter((field) => field in (record.settings as object)),
    }).toEqual({ identity_fields_on_the_record: identity, identity_fields_inside_the_settings: [] });
  });

  test("The Settings hold only the engine's values.", async () => {
    capture_emblems();
    const settings = default_clouds_in_the_sky_settings();
    await save_a_style_through_the_dialog({ name: "Evening", settings });
    await vi.waitFor(async () => expect(await read_stored_style_records()).toHaveLength(1));
    const [record] = await read_stored_style_records();
    expect(Object.keys(record.settings as object).sort()).toEqual(Object.keys(settings).sort());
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

  test("Each custom style record has its emblem embedded as a Blob.", async () => {
    capture_emblems();
    const put_spy = vi.spyOn(IDBObjectStore.prototype, "put");
    await save_a_style_through_the_dialog({ name: "Evening" });
    await vi.waitFor(() => expect(all_custom_styles()).toHaveLength(1));
    const records_put = put_spy.mock.calls.map(([record]) => record as { style_id?: string; image_blob?: unknown }).filter((record) => record.style_id !== undefined);
    expect({ records_put: records_put.length, emblem_is_a_blob: records_put.every((record) => record.image_blob instanceof Blob) }).toEqual({
      records_put: 1,
      emblem_is_a_blob: true,
    });
  });

  test("A custom style is one self-contained record.", async () => {
    capture_emblems();
    await save_a_style_through_the_dialog({ name: "Evening", hotkey_key: "x" });
    await vi.waitFor(async () => expect(await read_stored_style_records()).toHaveLength(1));
    const database = await open_personal_data_database();
    const records_per_store: Record<string, number> = {};
    for (const store_name of Array.from(database.objectStoreNames)) {
      records_per_store[store_name] = await await_request(database.transaction(store_name, "readonly").objectStore(store_name).count());
    }
    database.close();
    const [record] = await read_stored_style_records();
    expect({
      records_per_store_that_holds_any: Object.keys(records_per_store).filter((store_name) => records_per_store[store_name] > 0),
      fields_of_the_record: Object.keys(record).sort(),
    }).toEqual({
      records_per_store_that_holds_any: ["custom_styles"],
      fields_of_the_record: ["created_at", "display_name", "hotkey", "image_blob", "settings", "style_id", "world_id"],
    });
  });
});
