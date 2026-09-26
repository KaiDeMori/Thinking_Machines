import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach } from "vitest";

import type { Onboarding_step } from "@src/app_router";
import { render_onboarding_step } from "@src/pages/onboarding/onboarding";
import { read_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";

function render(step: Onboarding_step): void {
  const mount_point = document.createElement("main");
  render_onboarding_step(mount_point, vi.fn(), step);
}

describe("onboarding — render_onboarding_step saves the resume step", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("leaves the resume step absent for language", () => {
    render("language");
    expect(read_onboarding_resume_step()).toBeNull();
  });

  it("stores appearance", () => {
    render("appearance");
    expect(read_onboarding_resume_step()).toBe("appearance");
  });

  it("stores visual_representation", () => {
    render("visual_representation");
    expect(read_onboarding_resume_step()).toBe("visual_representation");
  });

  it("stores welcome", () => {
    render("welcome");
    expect(read_onboarding_resume_step()).toBe("welcome");
  });

  it("stores meet_otis", () => {
    render("meet_otis");
    expect(read_onboarding_resume_step()).toBe("meet_otis");
  });
});
