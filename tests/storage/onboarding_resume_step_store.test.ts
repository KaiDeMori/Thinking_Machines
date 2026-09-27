import { describe, it, expect, beforeEach } from "vitest";

import {
  clear_onboarding_resume_step,
  read_onboarding_resume_step,
  save_onboarding_resume_step,
} from "@src/storage/onboarding_resume_step_store";

describe("onboarding_resume_step_store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('save_onboarding_resume_step("welcome") stores the string "welcome", and read_onboarding_resume_step() answers it', () => {
    save_onboarding_resume_step("welcome");
    expect(window.localStorage.getItem("otis_dio_onboarding_resume_step")).toBe("welcome");
    expect(read_onboarding_resume_step()).toBe("welcome");
  });

  it("save_onboarding_resume_step followed by clear_onboarding_resume_step leaves the entry absent and read_onboarding_resume_step answers null", () => {
    save_onboarding_resume_step("welcome");
    clear_onboarding_resume_step();
    expect(window.localStorage.getItem("otis_dio_onboarding_resume_step")).toBeNull();
    expect(read_onboarding_resume_step()).toBeNull();
  });
});
