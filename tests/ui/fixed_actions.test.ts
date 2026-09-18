import { describe, it, expect, vi } from "vitest";

import type { Route } from "@src/app_router";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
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

const home_label = UI_strings_english.common.home;
const configuration_label = UI_strings_english.home.configuration;

describe("fixed_actions — mount_route_fixed_actions", () => {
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
    for (const name of ["users", "appearance", "reread_intro", "backup_restore"] as const) {
      mount_route_fixed_actions({ name }, () => {});
      expect(labels_at("top_left")).toEqual([home_label]);
      expect(labels_at("top_right")).toEqual([configuration_label]);
    }
  });

  it("on Topic start and the conversation offers Home only", () => {
    for (const name of ["topic_start", "conversation"] as const) {
      mount_route_fixed_actions({ name }, () => {});
      expect(labels_at("top_left")).toEqual([home_label]);
      expect(labels_at("top_right")).toEqual([]);
    }
  });

  it("offers nothing during onboarding, preload, and first-run technical config", () => {
    const routes: Route[] = [
      { name: "onboarding", step: "language" },
      { name: "preload" },
      { name: "technical_config" },
    ];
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

  it("clears a page's forward step and bottom-centre content on the next mount", () => {
    mount_route_fixed_actions({ name: "onboarding", step: "name" }, () => {});
    place_forward_step("Create", () => {});
    fixed_action_slot("bottom_centre").append(document.createElement("p"));
    mount_route_fixed_actions({ name: "home" }, () => {});
    expect(labels_at("bottom_right")).toEqual([]);
    expect(fixed_action_slot("bottom_centre").childElementCount).toBe(0);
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
