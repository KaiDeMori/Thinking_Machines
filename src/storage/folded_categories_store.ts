import { read_unvaulted_JSON_entry, remove_entry, write_JSON_entry } from "./seam/local_storage_seam";
import { expect_array, expect_non_empty_string, type Record_validator } from "./seam/record_validation";
import type { Prefixed_storage_identifier } from "./storage_prefix";

export const folded_categories_storage_key: Prefixed_storage_identifier = "otis_dio_folded_categories";

export const validate_folded_categories: Record_validator<string[]> = (value, field_path_prefix = "") =>
  expect_array(value, field_path_prefix === "" ? "record" : field_path_prefix).map((entry, index) =>
    expect_non_empty_string(entry, `${field_path_prefix}[${index}]`),
  );

export function read_folded_categories(): string[] {
  return read_unvaulted_JSON_entry({
    key: folded_categories_storage_key,
    validate: validate_folded_categories,
    default_value: [],
  });
}

// Categories are open by default, so only the folded ones are stored and the entry goes with the last of them.
export function set_category_folded(category_id: string, folded: boolean): void {
  const current = read_folded_categories();
  if (current.includes(category_id) === folded) return;
  const next = folded ? [...current, category_id] : current.filter((id) => id !== category_id);
  if (next.length === 0) {
    remove_entry({ key: folded_categories_storage_key });
    return;
  }
  write_JSON_entry({ key: folded_categories_storage_key, value: next, validate: validate_folded_categories });
}
