import type { Record_validator } from "./record_validation";
import { Record_validation_error } from "./record_validation";
import { report_storage_failure } from "./storage_failure";
import type { Mutation_outcome } from "./database_seam";
import type { Prefixed_storage_identifier } from "../storage_prefix";
import { log_unrecognised_preference } from "../../diagnostics/file_log";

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

// The read of an unvaulted entry. An absent entry answers the default and logs nothing, since it is the state of a fresh install. A stored value that is no JSON, or that `validate` refuses, is a fallback: the read answers the default instead of halting, logs the stored value once per entry and page load, and leaves the entry as it is until the next write.
export function read_unvaulted_JSON_entry<Value_type>(parts: {
  key: Prefixed_storage_identifier;
  validate: Record_validator<Value_type>;
  default_value: Value_type;
}): Value_type {
  assert_usable_entry_key(parts.key);
  const raw = window.localStorage.getItem(parts.key);
  if (raw === null) return parts.default_value;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fall_back_to_default(parts.key, raw, parts.default_value);
  }
  try {
    return parts.validate(parsed);
  } catch (caught_error) {
    if (caught_error instanceof Record_validation_error) {
      return fall_back_to_default(parts.key, raw, parts.default_value);
    }
    throw caught_error;
  }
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

export function read_string_entry(parts: { key: Prefixed_storage_identifier }): string | null {
  assert_usable_entry_key(parts.key);
  return window.localStorage.getItem(parts.key);
}

export function write_string_entry(parts: { key: Prefixed_storage_identifier; value: string }): void {
  assert_usable_entry_key(parts.key);
  window.localStorage.setItem(parts.key, parts.value);
}

export function remove_entry(parts: { key: Prefixed_storage_identifier }): void {
  assert_usable_entry_key(parts.key);
  window.localStorage.removeItem(parts.key);
}

function assert_usable_entry_key(key: string): void {
  if (key !== "") return;
  report_storage_failure({ location: `the storage entry "${key}"`, detail: "the key is not a usable key" });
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

const fallback_keys_logged = new Set<Prefixed_storage_identifier>();

// The same entry is read again and again, and the browser log keeps only its most recent entries, so a fallback is logged once per entry and page load. The log entry is the one a preference writes for its own fallback.
function fall_back_to_default<Value_type>(
  key: Prefixed_storage_identifier,
  stored_value: string,
  default_value: Value_type,
): Value_type {
  if (!fallback_keys_logged.has(key)) {
    fallback_keys_logged.add(key);
    log_unrecognised_preference({ key, stored_value, default_value: JSON.stringify(default_value) });
  }
  return default_value;
}
