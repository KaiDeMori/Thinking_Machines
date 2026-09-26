import { describe, it, expect, vi, beforeEach } from "vitest";

import { render_language_step } from "@src/pages/onboarding/language_step";
import { locale_options } from "@src/localisation/locale";

describe("language_step — render_language_step", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("a click on the first language button navigates to the appearance step, writes the language, and touches no user storage", () => {
    const mount_point = document.createElement("main");
    const navigate = vi.fn();

    render_language_step(mount_point, navigate);
    mount_point.querySelectorAll("button")[0]!.click();

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "onboarding", step: "appearance" });
    expect(window.localStorage.getItem("otis_dio_language")).toBe(locale_options[0]!.id);
    expect(window.localStorage.getItem("otis_dio_users")).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
  });
});
