import {
  build_custom_style_record,
  delete_custom_style_record,
  mint_style_id,
  put_custom_style,
  read_custom_styles_for_user,
  type Stored_custom_style,
} from "../storage/custom_style_store";
import { resolve_custom_style_user_id } from "./custom_style_user";

/** A cache view of one saved style: the persisted fields plus a live image URL for the shelf. `origin` marks it user-owned, which the shelf uses to separate it from the shipped styles. */
export interface Custom_style_entry {
  style_id: string;
  world_id: string;
  display_name: string;
  hotkey?: string;
  created_at: string;
  origin: "user";
  image_url: string;
  settings: object;
}

interface Cache_item {
  record: Stored_custom_style;
  image_url: string;
}

// Custom styles and their images load fully at startup and change only one style at a time, so the whole user set lives here in memory; the shelf reads it synchronously and re-renders on change. Each item keeps its record (Blob included) so an update or delete needs no re-read.
let items: Cache_item[] = [];
const listeners = new Set<() => void>();

function make_object_url(blob: Blob): string {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return "";
  return URL.createObjectURL(blob);
}

function revoke_object_url(url: string): void {
  if (url && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(url);
  }
}

function project(item: Cache_item): Custom_style_entry {
  return {
    style_id: item.record.style_id,
    world_id: item.record.world_id,
    display_name: item.record.display_name,
    hotkey: item.record.hotkey,
    created_at: item.record.created_at,
    origin: "user",
    image_url: item.image_url,
    settings: item.record.settings,
  };
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** One world's custom styles in creation order. Pure over its inputs — the unit-tested seam. */
export function select_world_styles(
  all: readonly Custom_style_entry[],
  world_id: string,
): Custom_style_entry[] {
  return all
    .filter((entry) => entry.world_id === world_id)
    .sort((first, second) => first.created_at.localeCompare(second.created_at));
}

export function custom_styles_for_world(world_id: string): Custom_style_entry[] {
  return select_world_styles(items.map(project), world_id);
}

/** Every saved style across all worlds, in creation order — the shelf's user band reads this. */
export function all_custom_styles(): Custom_style_entry[] {
  return items
    .map(project)
    .sort((first, second) => first.created_at.localeCompare(second.created_at));
}

/** Loads a user's saved styles into the cache, replacing whatever was held and revoking its image URLs. The one asynchronous entry point; every reader afterwards is synchronous. */
export async function load_custom_styles_for_user(user_id: string): Promise<void> {
  const records = await read_custom_styles_for_user(user_id);
  for (const item of items) revoke_object_url(item.image_url);
  items = records.map((record) => ({ record, image_url: make_object_url(record.image_blob) }));
  notify();
}

/** Loads the cache for whoever is current now — the app's convenience entry point, called at boot and whenever the current user changes (onboarding promotion, user switch). */
export function load_custom_styles_for_current_user(): Promise<void> {
  return load_custom_styles_for_user(resolve_custom_style_user_id());
}

export async function save_new_custom_style(parts: {
  user_id: string;
  world_id: string;
  display_name: string;
  hotkey: string | undefined;
  settings: object;
  image_blob: Blob;
}): Promise<Custom_style_entry> {
  const record = build_custom_style_record({
    style_id: mint_style_id(),
    user_id: parts.user_id,
    world_id: parts.world_id,
    display_name: parts.display_name,
    hotkey: parts.hotkey,
    created_at: new Date().toISOString(),
    image_blob: parts.image_blob,
    settings: parts.settings,
  });
  await put_custom_style(record);
  const item: Cache_item = { record, image_url: make_object_url(record.image_blob) };
  items = [...items, item];
  notify();
  return project(item);
}

/** An absent display_name or settings keeps the stored value; hotkey is a required key instead, and undefined removes the style's hotkey. */
export async function update_custom_style(
  style_id: string,
  changes: { display_name?: string; hotkey: string | undefined; settings?: object; image_blob: Blob },
): Promise<void> {
  const item = items.find((candidate) => candidate.record.style_id === style_id);
  if (!item) return;
  const next_record: Stored_custom_style = build_custom_style_record({
    style_id: item.record.style_id,
    user_id: item.record.user_id,
    world_id: item.record.world_id,
    display_name: changes.display_name ?? item.record.display_name,
    hotkey: changes.hotkey,
    created_at: item.record.created_at,
    image_blob: changes.image_blob,
    settings: changes.settings ?? item.record.settings,
  });
  await put_custom_style(next_record);
  revoke_object_url(item.image_url);
  item.record = next_record;
  item.image_url = make_object_url(next_record.image_blob);
  notify();
}

export async function delete_custom_style(style_id: string): Promise<void> {
  await delete_custom_style_record(style_id);
  const index = items.findIndex((candidate) => candidate.record.style_id === style_id);
  if (index >= 0) {
    revoke_object_url(items[index].image_url);
    items.splice(index, 1);
  }
  notify();
}
