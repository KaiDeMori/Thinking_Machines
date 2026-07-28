import { resolve_custom_style_user_id } from "./custom_style_user";
import { open_custom_style_dialog } from "./custom_style_dialog";
import {
  custom_styles_for_world,
  delete_custom_style,
  save_new_custom_style,
  update_custom_style,
} from "./custom_styles";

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

export async function begin_save_new(
  host: HTMLElement | ShadowRoot,
  world_id: string,
  settings: object,
): Promise<Custom_style_outcome> {
  const result = await open_custom_style_dialog({ host, world_id, settings, mode: "create" });
  if (result.action !== "save") return { kind: "cancelled" };
  const entry = await save_new_custom_style({
    user_id: resolve_custom_style_user_id(),
    world_id,
    display_name: result.display_name,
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
  const initial_display_name =
    custom_styles_for_world(world_id).find((entry) => entry.style_id === style_id)?.display_name ?? "";
  const result = await open_custom_style_dialog({ host, world_id, settings, mode: "edit", initial_display_name });
  if (result.action === "delete") {
    await delete_custom_style(style_id);
    return { kind: "deleted" };
  }
  if (result.action === "save") {
    await update_custom_style(style_id, { display_name: result.display_name, settings, image_blob: result.image_blob });
    return { kind: "updated" };
  }
  return { kind: "cancelled" };
}
