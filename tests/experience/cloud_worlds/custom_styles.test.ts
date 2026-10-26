import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { build_custom_style_record, put_custom_style } from "@src/storage/custom_style_store";
import { count_records } from "@src/storage/seam/database_seam";
import { begin_edit, begin_save_new } from "@src/thinking_visuals/custom_style_controller";
import { load_custom_styles, save_new_custom_style, subscribe as subscribe_custom_styles } from "@src/thinking_visuals/custom_styles";
import { default_clouds_in_the_sky_settings } from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import { default_fractal_clouds_settings } from "@src/thinking_visuals/visuals/fractal_clouds";
import { default_fractal_clouds_WebGL_settings } from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";

import {
  clean_up_after_the_test,
  control_rows_of,
  mount_cloud_world,
  must_find,
  panel_of,
  prepare_a_fresh_browser,
  press_key,
  type Cloud_world_id,
  type Mounted_world,
} from "./helpers";

beforeEach(async () => {
  prepare_a_fresh_browser();
  vi.stubGlobal("indexedDB", new IDBFactory());
  await load_custom_styles();
});

afterEach(clean_up_after_the_test);

function find_button(root: ParentNode, label_start: string): HTMLButtonElement {
  const button = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((candidate) =>
    candidate.textContent?.startsWith(label_start),
  );
  if (button === undefined) throw new Error(`No button starts with ${label_start}.`);
  return button;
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
}): ReturnType<typeof save_new_custom_style> {
  return save_new_custom_style({
    world_id: parts.world_id ?? "clouds_in_the_sky",
    display_name: parts.display_name,
    hotkey: parts.hotkey,
    settings: parts.settings ?? default_clouds_in_the_sky_settings(),
    image_blob: make_emblem_blob(),
  });
}

async function stored_custom_style_count(): Promise<number> {
  return count_records({ store_name: custom_styles_store_name });
}

function mount_world_for_style(entry: Awaited<ReturnType<typeof save_style>>): Mounted_world {
  return mount_cloud_world(entry.world_id as Cloud_world_id, {
    overrides: entry.settings as Record<string, unknown>,
    style_context: { origin: "custom", style_id: entry.style_id },
  });
}

function open_actions_button(mounted: Mounted_world, label_start: string): HTMLButtonElement {
  return find_button(panel_of(mounted, "actions"), label_start);
}

function the_open_dialog_of(mounted: Mounted_world): HTMLDialogElement {
  return must_find<HTMLDialogElement>(mounted.shadow_root, "dialog.custom-style-dialog");
}

function dialog_is_open(mounted: Mounted_world): boolean {
  return mounted.shadow_root.querySelector("dialog.custom-style-dialog") !== null;
}

// The quiet second and the five seconds of Delete, as `documentation/experience/cloud_worlds.md` states them: the dialog's module keeps its two constants to itself.
const delete_quiet_milliseconds = 1000;
const delete_arming_window_milliseconds = 5000;

// Only setTimeout and clearTimeout are faked, the calls Delete's timers run on: fake-indexeddb keeps scheduling on the real setImmediate, and vi.waitFor polls on real timers, moving the fake clock on by its interval at each check.
function fake_the_timeouts(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

// A click carries its count in `detail`: 1 for a single click, 2 for the second click of a double-click, 0 for a press of Enter or Space, which is also what jsdom's click() sends.
function click_with_count(target: HTMLElement, click_count: number): void {
  target.dispatchEvent(new MouseEvent("click", { detail: click_count, bubbles: true }));
}

interface Update_dialog {
  mounted: Mounted_world;
  dialog: HTMLDialogElement;
  delete_button: HTMLButtonElement;
  save_button: HTMLButtonElement;
}

async function open_the_update_dialog(): Promise<Update_dialog> {
  const dusk = await save_style({ display_name: "Dusk" });
  const mounted = mount_world_for_style(dusk);
  press_key("c");
  open_actions_button(mounted, "Update").click();
  const dialog = the_open_dialog_of(mounted);
  return { mounted, dialog, delete_button: find_button(dialog, "Delete"), save_button: find_button(dialog, "Save") };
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

function type_name(dialog: HTMLElement, name: string): void {
  const name_input = must_find<HTMLInputElement>(dialog, ".custom-style-dialog__name");
  name_input.value = name;
  name_input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_hotkey_key(dialog: HTMLElement, key: string): void {
  press_key(key, must_find(dialog, ".custom-style-dialog__hotkey"));
}

async function save_through_the_open_dialog(mounted: Mounted_world, parts: { name?: string } = {}): Promise<void> {
  const dialog = the_open_dialog_of(mounted);
  if (parts.name !== undefined) type_name(dialog, parts.name);
  find_button(dialog, "Save").click();
  await vi.waitFor(() => expect(dialog_is_open(mounted)).toBe(false));
}

// The world has adopted the style once Update shows, which is the last thing the world does after New.
async function save_new_style_through_the_world(mounted: Mounted_world, display_name: string): Promise<void> {
  open_actions_button(mounted, "New").click();
  await save_through_the_open_dialog(mounted, { name: display_name });
  await vi.waitFor(() => expect(open_actions_button(mounted, "Update").hidden).toBe(false));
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

  // The name and the hotkey stay untouched in the dialog, so Update has to keep what the style holds: a lost hotkey would show only when the person next pressed it.
  test("Update saves the name, the hotkey, the current settings and a fresh emblem.", async () => {
    const emblems = capture_emblems();
    const dusk = await save_style_long_ago({ world_id: "clouds_in_the_sky", display_name: "Dusk", hotkey: "q" });
    const mounted = mount_world_for_style(dusk);
    press_key("c");
    const raised_count = raise_the_cloud_count_in_the_panel(mounted);
    open_actions_button(mounted, "Update").click();
    const puts = watch_puts_into_custom_styles();
    await await_the_cache_change_made_by(() => save_through_the_open_dialog(mounted));

    expect({
      stored: await read_stored_styles_without_emblems(),
      emblems_written_were_the_one_just_captured: puts().map((record) => record.image_blob === emblems[0]),
    }).toEqual({
      stored: [
        {
          style_id: dusk.style_id,
          world_id: "clouds_in_the_sky",
          display_name: "Dusk",
          hotkey: "q",
          created_at: created_long_ago,
          settings: { ...default_clouds_in_the_sky_settings(), target_cloud_count: raised_count },
        },
      ],
      emblems_written_were_the_one_just_captured: [true],
    });
  });
});
