import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { apply_font } from "@src/fonts/font_application";
import { code_font_options, reading_font_options } from "@src/fonts/font_catalog";

function reading_font_css(id: string): string {
  return reading_font_options.find((option) => option.id === id)!.css_font_family;
}

function code_font_css(id: string): string {
  return code_font_options.find((option) => option.id === id)!.css_font_family;
}

describe("font_application — apply_font", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    const root = document.documentElement;
    root.style.removeProperty("--font-body");
    root.style.removeProperty("--font-mono");
    root.style.fontSize = "";
  });

  it("with no font preference stored, sets the body font, the mono font, and the font size to their defaults", () => {
    apply_font();
    const root = document.documentElement;
    expect(root.style.getPropertyValue("--font-body")).toBe(reading_font_css("sans_default"));
    expect(root.style.getPropertyValue("--font-mono")).toBe(code_font_css("mono_default"));
    expect(root.style.fontSize).toBe("100%");
  });

  it('with the reading font entry holding "dejavu_serif", sets the body font to that entry\'s css_font_family', () => {
    window.localStorage.setItem("otis_dio_reading_font", "dejavu_serif");
    apply_font();
    expect(document.documentElement.style.getPropertyValue("--font-body")).toBe(reading_font_css("dejavu_serif"));
  });

  it('with the code font entry holding "fira_code", sets the mono font to that entry\'s css_font_family', () => {
    window.localStorage.setItem("otis_dio_code_font", "fira_code");
    apply_font();
    expect(document.documentElement.style.getPropertyValue("--font-mono")).toBe(code_font_css("fira_code"));
  });

  it('with the font size entry holding "large", sets the root\'s font size to "120%"', () => {
    window.localStorage.setItem("otis_dio_font_size", "large");
    apply_font();
    expect(document.documentElement.style.fontSize).toBe("120%");
  });
});
