import { read_JSON_entry, write_JSON_entry } from "./seam/local_storage_seam";
import { expect_object, expect_number, join_field_path, type Record_validator } from "./seam/record_validation";
import type { Prefixed_storage_identifier } from "./storage_prefix";

export const watch_time_by_world_storage_key: Prefixed_storage_identifier = "otis_dio_watch_time_by_world";

export const validate_watch_time_by_world: Record_validator<Record<string, number>> = (value, field_path_prefix = "") =>
  Object.fromEntries(
    Object.entries(expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix)).map(
      ([world_id, milliseconds]): [string, number] => [
        world_id,
        expect_number(milliseconds, join_field_path(field_path_prefix, world_id)),
      ],
    ),
  );

/** Returns the same reference when the duration is non-positive (an interrupted or zero-length watch), so callers can skip writes via reference-equality checks. */
export function accumulate_watch_time(
  totals: Record<string, number>,
  world_id: string,
  milliseconds: number,
): Record<string, number> {
  if (milliseconds <= 0) return totals;
  return { ...totals, [world_id]: (totals[world_id] ?? 0) + milliseconds };
}

export function read_watch_time_by_world(): Record<string, number> {
  return read_JSON_entry({ key: watch_time_by_world_storage_key, validate: validate_watch_time_by_world }) ?? {};
}

export function add_watch_time(world_id: string, milliseconds: number): void {
  const current = read_watch_time_by_world();
  const next = accumulate_watch_time(current, world_id, milliseconds);
  if (next !== current) {
    write_JSON_entry({ key: watch_time_by_world_storage_key, value: next, validate: validate_watch_time_by_world });
  }
}
