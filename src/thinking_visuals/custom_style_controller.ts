import { resolve_custom_style_user_id } from "./custom_style_user";
import { open_custom_style_dialog } from "./custom_style_dialog";
import {
  custom_styles_for_world,
  delete_custom_style,
  save_new_custom_style,
  update_custom_style,
} from "./custom_styles";
import { thinking_visuals } from "./thinking_visual_catalog";
import { custom_style_buttons, shipped_buttons_for_world } from "./thinking_visual_shelf";

/** The style identity a world runs under. Held as mutable state: New adopts the minted id, Delete releases it, so a session started from a shipped style can become a custom style and back. */
export type Style_context =
  | { origin: "shipped" }
  | { origin: "custom"; style_id: string };

/** What a dialog run did, for the world to update its binding by. */
export type Custom_style_outcome =
  | { kind: "saved"; style_id: string }
  | { kind: "updated" }
  | { kind: "deleted" }
  | { kind: "cancelled" };

// The shelf's button definitions are the one source of captions and hotkeys. The shelf imports the worlds, which import this module; the cycle is safe because each side reaches the other only inside functions that run after every module has loaded. The first button in shelf order owns a hotkey, as for a key press.
function hotkey_owners_apart_from(style_id: string | undefined): Map<string, string> {
  const hotkey_owners = new Map<string, string>();
  const shipped_buttons = thinking_visuals.flatMap((world) => shipped_buttons_for_world(world));
  const saved_buttons = custom_style_buttons().filter((definition) => definition.style_id !== style_id);
  for (const definition of [...shipped_buttons, ...saved_buttons]) {
    if (definition.hotkey !== undefined && !hotkey_owners.has(definition.hotkey)) {
      hotkey_owners.set(definition.hotkey, definition.caption);
    }
  }
  return hotkey_owners;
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
    hotkey_owners: hotkey_owners_apart_from(undefined),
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
    hotkey_owners: hotkey_owners_apart_from(style_id),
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
