import "fake-indexeddb/auto";
import { await_request, custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { all_custom_styles, save_new_custom_style, subscribe as subscribe_custom_styles } from "@src/thinking_visuals/custom_styles";
import { begin_save_new } from "@src/thinking_visuals/custom_style_controller";
import { default_clouds_in_the_sky_settings } from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import { default_fractal_clouds_settings } from "@src/thinking_visuals/visuals/fractal_clouds";
import { default_fractal_clouds_WebGL_settings } from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";
import {
  bottom_band_of,
  capture_emblems,
  clean_up_after_the_test,
  click_panel_button,
  cloud_world_kinds,
  delete_quiet_milliseconds,
  dialog_of,
  dialog_part,
  fake_the_timeouts,
  mount_cloud_world,
  number_input_for,
  panel_button,
  prepare_a_fresh_browser,
  press_key,
  save_through_the_open_dialog,
  set_slider,
  start_world_from_the_shelf_button,
  type_name,
  type Cloud_world,
} from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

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

async function save_custom_style(parts: { world_id: string; display_name: string; hotkey?: string }): Promise<void> {
  await save_new_custom_style({
    world_id: parts.world_id,
    display_name: parts.display_name,
    hotkey: parts.hotkey,
    settings: default_settings_of(parts.world_id),
    image_blob: new Blob([parts.display_name], { type: "image/webp" }),
  });
}

function open_save_dialog(world_id = "clouds_in_the_sky"): { dialog: HTMLDialogElement; outcome: ReturnType<typeof begin_save_new> } {
  const host = document.body.appendChild(document.createElement("div"));
  const outcome = begin_save_new(host, world_id, default_settings_of(world_id));
  return { dialog: host.querySelector<HTMLDialogElement>("dialog")!, outcome };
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

describe("Custom styles", () => {
  async function save_a_style_through_the_dialog(parts: { name: string; world_id?: string }) {
    const { dialog, outcome } = open_save_dialog(parts.world_id);
    type_name(dialog, parts.name);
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
