import type { Record_validator } from "./record_validation";
import { Record_validation_error } from "./record_validation";
import { report_storage_failure } from "./storage_failure";
import type { Mutation_outcome } from "./database_seam";
import type { Prefixed_storage_identifier } from "../storage_prefix";

export type Browser_storage_area = "local_storage" | "session_storage";
export type Entry_change_answer = "changed" | "unchanged" | "remove";

export function read_JSON_entry<Value_type>(parts: {
  key: Prefixed_storage_identifier;
  validate: Record_validator<Value_type>;
}): Value_type | null {
  assert_usable_entry_key(parts.key);
  const raw = window.localStorage.getItem(parts.key);
  if (raw === null) return null;
  return parse_and_validate_entry(parts.key, raw, parts.validate);
}

export function write_JSON_entry<Value_type>(parts: {
  key: Prefixed_storage_identifier;
  value: Value_type;
  validate: Record_validator<Value_type>;
}): void {
  assert_usable_entry_key(parts.key);
  validate_entry_value(parts.key, parts.value, parts.validate);
  window.localStorage.setItem(parts.key, JSON.stringify(parts.value));
}

export function mutate_JSON_entry<Value_type>(parts: {
  key: Prefixed_storage_identifier;
  validate: Record_validator<Value_type>;
  create?: () => Value_type;
  change: (value: Value_type) => Entry_change_answer;
}): Mutation_outcome {
  assert_usable_entry_key(parts.key);
  const raw = window.localStorage.getItem(parts.key);
  if (raw === null) {
    if (!parts.create) return "absent";
    const created_value = parts.create();
    parts.change(created_value);
    validate_entry_value(parts.key, created_value, parts.validate);
    window.localStorage.setItem(parts.key, JSON.stringify(created_value));
    return "created";
  }
  const current_value = parse_and_validate_entry(parts.key, raw, parts.validate);
  const answer = parts.change(current_value);
  if (answer === "unchanged") return "unchanged";
  if (answer === "remove") {
    window.localStorage.removeItem(parts.key);
    return "written";
  }
  validate_entry_value(parts.key, current_value, parts.validate);
  window.localStorage.setItem(parts.key, JSON.stringify(current_value));
  return "written";
}

export function read_string_entry(parts: {
  area: Browser_storage_area;
  key: Prefixed_storage_identifier;
}): string | null {
  assert_usable_entry_key(parts.key);
  return select_storage_area(parts.area).getItem(parts.key);
}

export function write_string_entry(parts: {
  area: Browser_storage_area;
  key: Prefixed_storage_identifier;
  value: string;
}): void {
  assert_usable_entry_key(parts.key);
  select_storage_area(parts.area).setItem(parts.key, parts.value);
}

export function remove_entry(parts: { area: Browser_storage_area; key: Prefixed_storage_identifier }): void {
  assert_usable_entry_key(parts.key);
  select_storage_area(parts.area).removeItem(parts.key);
}

function assert_usable_entry_key(key: string): void {
  if (key !== "") return;
  report_storage_failure({ location: `the storage entry "${key}"`, detail: "the key is not a usable key" });
}

function select_storage_area(area: Browser_storage_area): Storage {
  return area === "local_storage" ? window.localStorage : window.sessionStorage;
}

function parse_and_validate_entry<Value_type>(
  key: string,
  raw: string,
  validate: Record_validator<Value_type>,
): Value_type {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (caught_error) {
    return report_storage_failure({
      location: `the storage entry "${key}"`,
      detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
    });
  }
  try {
    return validate(parsed);
  } catch (caught_error) {
    if (caught_error instanceof Record_validation_error) {
      return report_storage_failure({
        location: `the storage entry "${key}", field "${caught_error.field_path}"`,
        detail: caught_error.message,
        cause: caught_error,
      });
    }
    throw caught_error;
  }
}

function validate_entry_value<Value_type>(
  key: string,
  value: Value_type,
  validate: Record_validator<Value_type>,
): void {
  try {
    validate(value);
  } catch (caught_error) {
    if (caught_error instanceof Record_validation_error) {
      report_storage_failure({
        location: `the storage entry "${key}", field "${caught_error.field_path}"`,
        detail: caught_error.message,
        cause: caught_error,
      });
    }
    throw caught_error;
  }
}
