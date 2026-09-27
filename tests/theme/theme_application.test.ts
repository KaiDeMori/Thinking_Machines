import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { apply_theme } from "@src/theme/theme_application";

describe("theme_application — apply_theme", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it('with the entry holding "dark", sets the root\'s data-theme to "dark"', () => {
    window.localStorage.setItem("otis_dio_theme", "dark");
    apply_theme();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it('with the entry holding "pastel", sets the root\'s data-theme to "light"', () => {
    window.localStorage.setItem("otis_dio_theme", "pastel");
    apply_theme();
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
