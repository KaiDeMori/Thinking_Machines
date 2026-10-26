import type { Usage } from "../anthropic/anthropic_types";
import { usage_records_store_name } from "./indexed_db";
import { put_record, read_all_records, run_storage_transaction } from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_number,
  expect_object,
  expect_optional_non_empty_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export interface Usage_record {
  recorded_at: string;
  purpose: string;
  conversation_id?: string;
  round: number;
  model: string;
  message_id: string;
  usage: Usage;
}

export const validate_usage_record: Record_validator<Usage_record> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const conversation_id = expect_optional_non_empty_string(
    record.conversation_id,
    join_field_path(field_path_prefix, "conversation_id"),
  );
  return {
    recorded_at: expect_non_empty_string(record.recorded_at, join_field_path(field_path_prefix, "recorded_at")),
    purpose: expect_non_empty_string(record.purpose, join_field_path(field_path_prefix, "purpose")),
    ...(conversation_id === undefined ? {} : { conversation_id }),
    round: expect_number(record.round, join_field_path(field_path_prefix, "round")),
    model: expect_non_empty_string(record.model, join_field_path(field_path_prefix, "model")),
    message_id: expect_non_empty_string(record.message_id, join_field_path(field_path_prefix, "message_id")),
    usage: expect_object(record.usage, join_field_path(field_path_prefix, "usage")) as unknown as Usage,
  };
};

export function append_usage_record(record: Usage_record): Promise<void> {
  return put_record({ store_name: usage_records_store_name, record, validate: validate_usage_record });
}

export function read_usage_records(): Promise<Usage_record[]> {
  return read_all_records({ store_name: usage_records_store_name, validate: validate_usage_record });
}

export async function clear_usage_records(): Promise<void> {
  await run_storage_transaction({
    store_names: [usage_records_store_name],
    operate: (handle) => handle.clear_store({ store_name: usage_records_store_name }),
  });
}
