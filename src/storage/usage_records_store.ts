import type { Usage } from "../anthropic/anthropic_types";
import { mutate_JSON_entry, read_JSON_entry, remove_entry } from "./seam/local_storage_seam";
import {
  expect_array,
  expect_non_empty_string,
  expect_number,
  expect_object,
  expect_optional_non_empty_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
import type { Prefixed_storage_identifier } from "./storage_prefix";

export const usage_records_storage_key: Prefixed_storage_identifier = "otis_dio_usage_records";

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
    // An optional field is added only when the stored record carries it, and it is added where the interface declares it: a record already in the ledger is re-read through this function and rewritten in the order it is built here, so that order has to match the order `record_model_usage` builds a record in.
    ...(conversation_id === undefined ? {} : { conversation_id }),
    round: expect_number(record.round, join_field_path(field_path_prefix, "round")),
    model: expect_non_empty_string(record.model, join_field_path(field_path_prefix, "model")),
    message_id: expect_non_empty_string(record.message_id, join_field_path(field_path_prefix, "message_id")),
    usage: expect_object(record.usage, join_field_path(field_path_prefix, "usage")) as unknown as Usage,
  };
};

export const validate_usage_record_ledger: Record_validator<Usage_record[]> = (value, field_path_prefix = "") =>
  expect_array(value, field_path_prefix === "" ? "record" : field_path_prefix).map((entry, index) =>
    validate_usage_record(entry, `${field_path_prefix}[${index}]`),
  );

export function append_usage_record(record: Usage_record): void {
  mutate_JSON_entry({
    key: usage_records_storage_key,
    validate: validate_usage_record_ledger,
    create: () => [],
    change: (records) => {
      records.push(record);
      return "changed";
    },
  });
}

export function read_usage_records(): Usage_record[] {
  return read_JSON_entry({ key: usage_records_storage_key, validate: validate_usage_record_ledger }) ?? [];
}

export function clear_usage_records(): void {
  remove_entry({ area: "local_storage", key: usage_records_storage_key });
}
