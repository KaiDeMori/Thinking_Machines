import { describe, it, expect, beforeEach } from "vitest";

import type { Route } from "@src/app_router";
import { create_user, read_current_user, update_current_user } from "@src/storage/user_store";
import {
  apply_column_width,
  column_width_applies_to,
  read_wide_column,
  toggle_wide_column,
} from "@src/ui/column_width";

const conversation: Route = { name: "conversation" };
const conversation_start: Route = { name: "conversation_start" };
const home: Route = { name: "home" };

function root_is_wide(): boolean {
  return "wideColumn" in document.documentElement.dataset;
}

describe("column_width", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.wideColumn;
  });

  it("applies to Conversation start and the conversation only", () => {
    expect(column_width_applies_to(conversation_start)).toBe(true);
    expect(column_width_applies_to(conversation)).toBe(true);
    const others: Route[] = [
      home,
      { name: "config_hub" },
      { name: "users" },
      { name: "appearance" },
      { name: "reread_intro" },
      { name: "backup_restore" },
      { name: "technical_config" },
      { name: "preload" },
      { name: "onboarding", step: "appearance" },
    ];
    for (const route of others) {
      expect(column_width_applies_to(route)).toBe(false);
    }
  });

  it("reads narrow with no current user and for a fresh user", () => {
    expect(read_wide_column()).toBe(false);
    create_user("Robin");
    expect(read_wide_column()).toBe(false);
  });

  it("marks the root only where the preference applies", () => {
    create_user("Robin");
    update_current_user({ wide_column: true });

    apply_column_width(conversation);
    expect(root_is_wide()).toBe(true);
    apply_column_width(home);
    expect(root_is_wide()).toBe(false);
    apply_column_width(conversation_start);
    expect(root_is_wide()).toBe(true);
  });

  it("clears a stale mark on a reading page while the preference is off", () => {
    create_user("Robin");
    document.documentElement.dataset.wideColumn = "";
    apply_column_width(conversation);
    expect(root_is_wide()).toBe(false);
  });

  it("clears the mark when no user is current", () => {
    document.documentElement.dataset.wideColumn = "";
    apply_column_width(conversation);
    expect(root_is_wide()).toBe(false);
  });

  it("toggles the preference, applies it, and reports the new state", () => {
    create_user("Robin");

    expect(toggle_wide_column(conversation)).toBe(true);
    expect(read_current_user()?.wide_column).toBe(true);
    expect(root_is_wide()).toBe(true);

    expect(toggle_wide_column(conversation)).toBe(false);
    expect(read_current_user()?.wide_column).toBe(false);
    expect(root_is_wide()).toBe(false);
  });
});
