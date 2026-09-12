import { describe, it, expect, vi } from "vitest";

import type { Route } from "@src/app_router";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { build_app_header } from "@src/ui/app_header";

const empty_slot_class = "app-header-slot-empty";

function slots_of(header: HTMLElement): { back: HTMLButtonElement; configuration: HTMLButtonElement } {
  const buttons = Array.from(header.querySelectorAll("button"));
  return { back: buttons[0]!, configuration: buttons[1]! };
}

function is_empty(slot: HTMLButtonElement): boolean {
  return slot.classList.contains(empty_slot_class);
}

describe("app_header — build_app_header", () => {
  it("always renders exactly two slots", () => {
    const header = build_app_header({ name: "home" }, () => {});
    expect(header.querySelectorAll("button")).toHaveLength(2);
  });

  it("shows Configuration on Home and leaves the back slot as an invisible placeholder", () => {
    const { back, configuration } = slots_of(build_app_header({ name: "home" }, () => {}));
    expect(is_empty(back)).toBe(true);
    expect(configuration.textContent).toBe(UI_strings_english.home.configuration);
  });

  it("offers Back to Home from the configuration hub, Topic start, and the conversation", () => {
    for (const name of ["config_hub", "topic_start", "conversation"] as const) {
      const { back, configuration } = slots_of(build_app_header({ name }, () => {}));
      expect(back.textContent).toBe(UI_strings_english.common.back_to_home);
      expect(is_empty(configuration)).toBe(true);
    }
  });

  it("offers Back to Configuration from the configuration sub-pages", () => {
    for (const name of ["users", "appearance", "reread_intro"] as const) {
      const { back } = slots_of(build_app_header({ name }, () => {}));
      expect(back.textContent).toBe(UI_strings_english.common.back_to_configuration);
    }
  });

  it("leaves both slots invisible during onboarding, preload, and first-run technical config", () => {
    const routes: Route[] = [
      { name: "onboarding", step: "language" },
      { name: "preload" },
      { name: "technical_config" },
    ];
    for (const route of routes) {
      const { back, configuration } = slots_of(build_app_header(route, () => {}));
      expect(is_empty(back)).toBe(true);
      expect(is_empty(configuration)).toBe(true);
    }
  });

  it("navigates home when the back action is used on the conversation page", () => {
    const navigate = vi.fn();
    slots_of(build_app_header({ name: "conversation" }, navigate)).back.click();
    expect(navigate).toHaveBeenCalledWith({ name: "home" });
  });

  it("navigates to the configuration hub from Home", () => {
    const navigate = vi.fn();
    slots_of(build_app_header({ name: "home" }, navigate)).configuration.click();
    expect(navigate).toHaveBeenCalledWith({ name: "config_hub" });
  });
});
