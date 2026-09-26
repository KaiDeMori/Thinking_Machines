import { describe, it, expect, vi, beforeEach } from "vitest";

import { render_appearance_step } from "@src/pages/onboarding/appearance_step";
import { fixed_action_slot } from "@src/ui/fixed_actions";

describe("appearance_step — render_appearance_step", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("a click on the forward step navigates to the visual_representation step", () => {
    const mount_point = document.createElement("main");
    const navigate = vi.fn();

    render_appearance_step(mount_point, navigate);
    fixed_action_slot("bottom_right").querySelector("button")!.click();

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "onboarding", step: "visual_representation" });
  });
});
