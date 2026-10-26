import "fake-indexeddb/auto";

import type { Navigate, Onboarding_step, Route } from "@src/app_router";
import { render_onboarding_step } from "@src/pages/onboarding/onboarding";
import { fixed_action_slot } from "@src/ui/fixed_actions";

import {
  clean_up_after_the_test,
  create_mount_point,
  prepare_a_fresh_browser,
  required_element,
  reset_document,
  until,
} from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

describe("The whole journey", () => {
  test("In onboarding, Appearance leads to Visual representation, then Welcome, then Meet Otis", async () => {
    // Each step is rendered on its own, without the router, and moved on the way it moves on: the route it asks for is recorded, and none of them is carried out.
    const routes_after_moving_on = async (
      step: Onboarding_step,
      move_on: (mount_point: HTMLElement) => Promise<void>,
    ): Promise<Route[]> => {
      const mount_point = create_mount_point();
      const navigate = vi.fn<Navigate>();
      render_onboarding_step(mount_point, navigate, step);
      await move_on(mount_point);
      await until(() => navigate.mock.calls.length > 0, `the step ${step} has asked for a route`);
      reset_document();
      return navigate.mock.calls.map(([route]) => route);
    };
    // Appearance and Welcome move on with their forward step, in the bottom-right position.
    const with_the_forward_step = async (): Promise<void> => {
      await until(
        () => fixed_action_slot("bottom_right").querySelector(".fixed-action-forward-step") !== null,
        "the step holds its forward step",
      );
      required_element<HTMLButtonElement>(fixed_action_slot("bottom_right"), ".fixed-action-forward-step").click();
    };
    // Visual representation moves on with a choice, here the first.
    const with_a_choice = async (mount_point: HTMLElement): Promise<void> => {
      await until(() => mount_point.querySelector("button") !== null, "the step holds its choices");
      required_element<HTMLButtonElement>(mount_point, "button").click();
    };

    expect({
      after_appearance: await routes_after_moving_on("appearance", with_the_forward_step),
      after_visual_representation: await routes_after_moving_on("visual_representation", with_a_choice),
      after_welcome: await routes_after_moving_on("welcome", with_the_forward_step),
    }).toEqual({
      after_appearance: [{ name: "onboarding", step: "visual_representation" }],
      after_visual_representation: [{ name: "onboarding", step: "welcome" }],
      after_welcome: [{ name: "onboarding", step: "meet_otis" }],
    });
  });
});
