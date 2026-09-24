import { resolve_custom_style_user_id } from "./custom_style_user";
import { open_custom_style_dialog } from "./custom_style_dialog";
import {
  all_custom_styles,
  custom_styles_for_world,
  delete_custom_style,
  save_new_custom_style,
  update_custom_style,
} from "./custom_styles";
import { all_shipped_hotkeys } from "./thinking_visual_hotkeys";

/** The style identity a world runs under. Held as mutable state: New adopts the minted id, Delete releases it, so a session started from a shipped style can become a user style and back. */
export type Style_context =
  | { origin: "shipped" }
  | { origin: "user"; style_id: string };

/** What a dialog run did, for the world to update its binding by. */
export type Custom_style_outcome =
  | { kind: "saved"; style_id: string }
  | { kind: "updated" }
  | { kind: "deleted" }
  | { kind: "cancelled" };

function hotkeys_taken_apart_from(style_id: string | undefined): Set<string> {
  const taken_hotkeys = new Set(all_shipped_hotkeys());
  for (const entry of all_custom_styles()) {
    if (entry.style_id !== style_id && entry.hotkey !== undefined) taken_hotkeys.add(entry.hotkey);
  }
  return taken_hotkeys;
}

export async function begin_save_new(
  host: HTMLElement | ShadowRoot,
  world_id: string,
  settings: object,
): Promise<Custom_style_outcome> {
  const result = await open_custom_style_dialog({
    host,
    world_id,
    settings,
    mode: "create",
    taken_hotkeys: hotkeys_taken_apart_from(undefined),
  });
  if (result.action !== "save") return { kind: "cancelled" };
  const entry = await save_new_custom_style({
    user_id: resolve_custom_style_user_id(),
    world_id,
    display_name: result.display_name,
    hotkey: result.hotkey,
    settings,
    image_blob: result.image_blob,
  });
  return { kind: "saved", style_id: entry.style_id };
}

export async function begin_edit(
  host: HTMLElement | ShadowRoot,
  style_id: string,
  world_id: string,
  settings: object,
): Promise<Custom_style_outcome> {
  const entry = custom_styles_for_world(world_id).find((candidate) => candidate.style_id === style_id);
  const result = await open_custom_style_dialog({
    host,
    world_id,
    settings,
    mode: "edit",
    initial_display_name: entry?.display_name ?? "",
    initial_hotkey: entry?.hotkey,
    taken_hotkeys: hotkeys_taken_apart_from(style_id),
  });
  if (result.action === "delete") {
    await delete_custom_style(style_id);
    return { kind: "deleted" };
  }
  if (result.action === "save") {
    await update_custom_style(style_id, {
      display_name: result.display_name,
      hotkey: result.hotkey,
      settings,
      image_blob: result.image_blob,
    });
    return { kind: "updated" };
  }
  return { kind: "cancelled" };
}
