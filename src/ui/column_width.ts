import type { Route } from "../app_router";
import { read_current_user, update_current_user } from "../storage/user_store";

/**
 * The wide column is a per-user preference that applies on the reading pages only: there the
 * reply and the prompt box widen together, while every other page keeps the reading measure.
 * The preference rides on the root element, so the stylesheet and the pages need no wiring.
 */
export function column_width_applies_to(route: Route): boolean {
  return route.name === "conversation_start" || route.name === "conversation";
}

export function read_wide_column(): boolean {
  return read_current_user()?.wide_column ?? false;
}

export function apply_column_width(route: Route): void {
  const wide = column_width_applies_to(route) && read_wide_column();
  if (wide) {
    document.documentElement.dataset.wideColumn = "";
  } else {
    delete document.documentElement.dataset.wideColumn;
  }
}

export function toggle_wide_column(route: Route): boolean {
  const next = !read_wide_column();
  update_current_user({ wide_column: next });
  apply_column_width(route);
  return next;
}
