export const library_sort_keys = ["last_turn", "start"] as const;
export type Library_sort_key = (typeof library_sort_keys)[number];

export const library_sort_directions = ["newest_first", "oldest_first"] as const;
export type Library_sort_direction = (typeof library_sort_directions)[number];

export interface Library_sort {
  key: Library_sort_key;
  direction: Library_sort_direction;
}

export const default_library_sort: Library_sort = { key: "last_turn", direction: "newest_first" };

export function resolve_library_sort_key(stored: string): Library_sort_key | undefined {
  return library_sort_keys.find((key) => key === stored);
}

export function resolve_library_sort_direction(stored: string): Library_sort_direction | undefined {
  return library_sort_directions.find((direction) => direction === stored);
}
