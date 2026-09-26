import { describe, it, expect, vi, beforeEach } from "vitest";

import type { Route } from "@src/app_router";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { read_active_conversation_id, set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { read_wide_column, write_wide_column } from "@src/storage/preference_store";
import {
  fixed_action_slot,
  mount_route_fixed_actions,
  place_forward_step,
  type Fixed_action_position,
} from "@src/ui/fixed_actions";

function labels_at(position: Fixed_action_position): string[] {
  return Array.from(fixed_action_slot(position).querySelectorAll("button")).map(
    (button) => button.textContent ?? "",
  );
}

function column_width_button(): HTMLButtonElement | null {
  return fixed_action_slot("bottom_left").querySelector("button");
}

function visible_label_of(button: HTMLButtonElement): string {
  return (
    button.querySelector<HTMLElement>(".fixed-action-toggle-label:not(.is-inactive)")?.textContent ?? ""
  );
}

function root_is_wide(): boolean {
  return "wideColumn" in document.documentElement.dataset;
}

const home_label = UI_strings_english.common.home;
const configuration_label = UI_strings_english.home.configuration;
const wide_label = UI_strings_english.common.wide_column;
const narrow_label = UI_strings_english.common.narrow_column;

describe("fixed_actions — mount_route_fixed_actions", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("on Home offers Configuration top-right and nothing top-left", () => {
    mount_route_fixed_actions({ name: "home" }, () => {});
    expect(labels_at("top_left")).toEqual([]);
    expect(labels_at("top_right")).toEqual([configuration_label]);
  });

  it("on the configuration hub offers Home only", () => {
    mount_route_fixed_actions({ name: "config_hub" }, () => {});
    expect(labels_at("top_left")).toEqual([home_label]);
    expect(labels_at("top_right")).toEqual([]);
  });

  it("on the configuration sub-pages offers both Home and Configuration", () => {
    for (const name of ["appearance", "reread_intro", "backup_restore"] as const) {
      mount_route_fixed_actions({ name }, () => {});
      expect(labels_at("top_left")).toEqual([home_label]);
      expect(labels_at("top_right")).toEqual([configuration_label]);
    }
  });

  it("on Conversation start and the conversation offers Home top-left and nothing top-right", () => {
    for (const name of ["conversation_start", "conversation"] as const) {
      mount_route_fixed_actions({ name }, () => {});
      expect(labels_at("top_left")).toEqual([home_label]);
      expect(labels_at("top_right")).toEqual([]);
    }
  });

  it("offers nothing during onboarding and preload, with no API key stored", () => {
    const routes: Route[] = [{ name: "onboarding", step: "language" }, { name: "preload" }];
    for (const route of routes) {
      mount_route_fixed_actions(route, () => {});
      expect(labels_at("top_left")).toEqual([]);
      expect(labels_at("top_right")).toEqual([]);
    }
  });

  it("navigates home from the conversation", () => {
    const navigate = vi.fn();
    mount_route_fixed_actions({ name: "conversation" }, navigate);
    fixed_action_slot("top_left").querySelector("button")!.click();
    expect(navigate).toHaveBeenCalledWith({ name: "home" });
  });

  it("on the conversation, Home clears the active-conversation pointer but leaves the unsent prompt in place", () => {
    window.localStorage.clear();
    set_active_conversation_id("conversation-1");
    save_unsent_prompt("conversation-1", "half a thought");

    mount_route_fixed_actions({ name: "conversation" }, () => {});
    fixed_action_slot("top_left").querySelector("button")!.click();

    expect(read_active_conversation_id()).toBeNull();
    expect(read_unsent_prompt("conversation-1")).toBe("half a thought");
  });

  it("clears a page's forward step and bottom-centre content on the next mount", () => {
    mount_route_fixed_actions({ name: "onboarding", step: "language" }, () => {});
    place_forward_step("Create", () => {});
    fixed_action_slot("bottom_centre").append(document.createElement("p"));
    mount_route_fixed_actions({ name: "home" }, () => {});
    expect(labels_at("bottom_right")).toEqual([]);
    expect(fixed_action_slot("bottom_centre").childElementCount).toBe(0);
  });
});

describe("fixed_actions — the column-width toggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.wideColumn;
  });

  it("sits bottom-left on Conversation start and the conversation, offering Wide while the column is narrow", () => {
    for (const name of ["conversation_start", "conversation"] as const) {
      mount_route_fixed_actions({ name }, () => {});
      expect(visible_label_of(column_width_button()!)).toBe(wide_label);
    }
  });

  it("offers Narrow while the preference is wide", () => {
    write_wide_column(true);
    mount_route_fixed_actions({ name: "conversation" }, () => {});
    expect(visible_label_of(column_width_button()!)).toBe(narrow_label);
  });

  it("is absent on every other page", () => {
    const routes: Route[] = [
      { name: "home" },
      { name: "config_hub" },
      { name: "appearance" },
      { name: "reread_intro" },
      { name: "backup_restore" },
      { name: "technical_config" },
      { name: "onboarding", step: "language" },
    ];
    for (const route of routes) {
      mount_route_fixed_actions(route, () => {});
      expect(column_width_button()).toBeNull();
    }
  });

  it("flips the preference, the root attribute, and its label on click, keeping both labels in the button", () => {
    mount_route_fixed_actions({ name: "conversation" }, () => {});
    const button = column_width_button()!;
    expect(button.querySelectorAll(".fixed-action-toggle-label")).toHaveLength(2);

    button.click();
    expect(read_wide_column()).toBe(true);
    expect(root_is_wide()).toBe(true);
    expect(visible_label_of(button)).toBe(narrow_label);
    expect(button.querySelectorAll(".fixed-action-toggle-label")).toHaveLength(2);

    button.click();
    expect(read_wide_column()).toBe(false);
    expect(root_is_wide()).toBe(false);
    expect(visible_label_of(button)).toBe(wide_label);
  });
});

describe("fixed_actions — place_forward_step", () => {
  it("puts one labelled forward step bottom-right, replacing any previous one", () => {
    mount_route_fixed_actions({ name: "onboarding", step: "appearance" }, () => {});
    place_forward_step("Continue", () => {});
    const on_activate = vi.fn();
    const button = place_forward_step("Take a seat", on_activate);
    expect(labels_at("bottom_right")).toEqual(["Take a seat"]);
    expect(button.classList.contains("fixed-action-forward-step")).toBe(true);
    button.click();
    expect(on_activate).toHaveBeenCalledTimes(1);
  });
});

describe("fixed_actions — technical_config's Home and Configuration gate", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("offers neither Home nor Configuration with an empty localStorage", () => {
    mount_route_fixed_actions({ name: "technical_config" }, () => {});
    expect(labels_at("top_left")).toEqual([]);
    expect(labels_at("top_right")).toEqual([]);
  });

  it("offers both Home and Configuration with the onboarding completion flag set", () => {
    window.localStorage.setItem("otis_dio_onboarding_completion_flag", "true");
    mount_route_fixed_actions({ name: "technical_config" }, () => {});
    expect(labels_at("top_left")).toEqual([home_label]);
    expect(labels_at("top_right")).toEqual([configuration_label]);
  });

  it("offers Home with the flag set, regardless of a saved resume step of meet_otis", () => {
    window.localStorage.setItem("otis_dio_onboarding_completion_flag", "true");
    window.localStorage.setItem("otis_dio_onboarding_resume_step", "meet_otis");
    mount_route_fixed_actions({ name: "technical_config" }, () => {});
    expect(labels_at("top_left")).toEqual([home_label]);
  });

  it('offers neither with a flag value of "yes"', () => {
    window.localStorage.setItem("otis_dio_onboarding_completion_flag", "yes");
    mount_route_fixed_actions({ name: "technical_config" }, () => {});
    expect(labels_at("top_left")).toEqual([]);
  });

  it("offers neither with an old roster stored and no flag", () => {
    window.localStorage.setItem("otis_dio_users", JSON.stringify([{ user_id: "u1", username: "Ada" }]));
    window.localStorage.setItem("otis_dio_current_user_id", "u1");
    mount_route_fixed_actions({ name: "technical_config" }, () => {});
    expect(labels_at("top_left")).toEqual([]);
  });
});

describe("fixed_actions — the Configuration page and the routes", () => {
  it("offers Home top-left and Configuration top-right on the appearance route, with an empty localStorage", () => {
    window.localStorage.clear();
    mount_route_fixed_actions({ name: "appearance" }, () => {});
    expect(labels_at("top_left")).toEqual([home_label]);
    expect(labels_at("top_right")).toEqual([configuration_label]);
  });
});
