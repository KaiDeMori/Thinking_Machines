import { custom_styles_by_user_index_name, custom_styles_store_name } from "./indexed_db";
import { delete_record, put_record, read_records_by_index_key } from "./seam/database_seam";
import {
  expect_blob,
  expect_non_empty_string,
  expect_object,
  expect_optional_non_empty_string,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

/**
 * The captured image rides in the record as a Blob — structured clone carries it — so a style is one self-contained record with no separate image namespace.
 * The settings stay the world's flat engine object; the loading world casts them to its own type.
 */
export interface Stored_custom_style {
  style_id: string;
  user_id: string;
  world_id: string;
  display_name: string;
  /** The key that starts this style from the shelf, as hotkey_from_character returns it; absent when the style has none. */
  hotkey?: string;
  created_at: string;
  image_blob: Blob;
  settings: object;
}

export function mint_style_id(): string {
  return crypto.randomUUID();
}

export function build_custom_style_record(parts: {
  style_id: string;
  user_id: string;
  world_id: string;
  display_name: string;
  hotkey: string | undefined;
  created_at: string;
  image_blob: Blob;
  settings: object;
}): Stored_custom_style {
  return {
    style_id: parts.style_id,
    user_id: parts.user_id,
    world_id: parts.world_id,
    display_name: parts.display_name,
    ...(parts.hotkey === undefined ? {} : { hotkey: parts.hotkey }),
    created_at: parts.created_at,
    image_blob: parts.image_blob,
    settings: parts.settings,
  };
}

export const validate_stored_custom_style: Record_validator<Stored_custom_style> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const hotkey = expect_optional_non_empty_string(record.hotkey, join_field_path(field_path_prefix, "hotkey"));
  return {
    style_id: expect_non_empty_string(record.style_id, join_field_path(field_path_prefix, "style_id")),
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    world_id: expect_non_empty_string(record.world_id, join_field_path(field_path_prefix, "world_id")),
    display_name: expect_string(record.display_name, join_field_path(field_path_prefix, "display_name")),
    ...(hotkey === undefined ? {} : { hotkey }),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    image_blob: expect_blob(record.image_blob, join_field_path(field_path_prefix, "image_blob")),
    settings: expect_object(record.settings, join_field_path(field_path_prefix, "settings")),
  };
};

export async function read_custom_styles_for_user(user_id: string): Promise<Stored_custom_style[]> {
  return read_records_by_index_key({
    store_name: custom_styles_store_name,
    index_name: custom_styles_by_user_index_name,
    index_key: user_id,
    validate: validate_stored_custom_style,
  });
}

export async function put_custom_style(record: Stored_custom_style): Promise<void> {
  await put_record({ store_name: custom_styles_store_name, record, validate: validate_stored_custom_style });
}

export async function delete_custom_style_record(style_id: string): Promise<void> {
  await delete_record({ store_name: custom_styles_store_name, key: style_id });
}
