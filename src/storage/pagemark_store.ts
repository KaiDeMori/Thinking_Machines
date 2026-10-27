import { pagemarks_by_conversation_index_name, pagemarks_store_name } from "./indexed_db";
import {
  delete_record,
  put_record,
  read_all_records,
  type Storage_transaction_handle,
} from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_one_of,
  expect_optional_non_empty_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export const pagemark_glyph_ids = ["star", "heart", "bulb"] as const;
export type Pagemark_glyph_id = (typeof pagemark_glyph_ids)[number];

export const pagemark_colour_ids = ["yellow", "blue", "rose"] as const;
export type Pagemark_colour_id = (typeof pagemark_colour_ids)[number];

export interface Stored_pagemark {
  conversation_id: string;
  turn_id: string;
  glyph: Pagemark_glyph_id;
  colour: Pagemark_colour_id;
  label?: string;
  created_at: string;
}

export const validate_stored_pagemark: Record_validator<Stored_pagemark> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const label = expect_optional_non_empty_string(record.label, join_field_path(field_path_prefix, "label"));
  return {
    conversation_id: expect_non_empty_string(record.conversation_id, join_field_path(field_path_prefix, "conversation_id")),
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    glyph: expect_one_of(record.glyph, pagemark_glyph_ids, join_field_path(field_path_prefix, "glyph")),
    colour: expect_one_of(record.colour, pagemark_colour_ids, join_field_path(field_path_prefix, "colour")),
    ...(label === undefined ? {} : { label }),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
  };
};

export function set_pagemark(pagemark: Stored_pagemark): Promise<void> {
  return put_record({ store_name: pagemarks_store_name, record: pagemark, validate: validate_stored_pagemark });
}

export function delete_pagemark(conversation_id: string, turn_id: string): Promise<void> {
  return delete_record({ store_name: pagemarks_store_name, key: [conversation_id, turn_id] });
}

export function read_all_pagemarks(): Promise<Stored_pagemark[]> {
  return read_all_records({ store_name: pagemarks_store_name, validate: validate_stored_pagemark });
}

export async function read_pagemarks_of_conversation(conversation_id: string): Promise<Stored_pagemark[]> {
  return (await read_all_pagemarks()).filter((pagemark) => pagemark.conversation_id === conversation_id);
}

export function delete_pagemarks_of_conversation(handle: Storage_transaction_handle, conversation_id: string): void {
  handle.get_primary_keys_by_index_key({
    store_name: pagemarks_store_name,
    index_name: pagemarks_by_conversation_index_name,
    index_key: conversation_id,
    receive_keys: (keys) => {
      for (const key of keys) handle.delete_record({ store_name: pagemarks_store_name, key });
    },
  });
}
