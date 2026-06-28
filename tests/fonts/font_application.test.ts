import { describe, it, expect, beforeEach } from "vitest";

import { create_user, update_current_user } from "@src/storage/user_store";
import { apply_current_user_font } from "@src/fonts/font_application";

describe("fonts — apply_current_user_font", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.documentElement.removeAttribute("style");
  });

  it("applies sensible defaults when nothing is chosen", () => {
    apply_current_user_font();
    const root = document.documentElement;
    expect(root.style.getPropertyValue("--font-body")).toContain("sans-serif");
    expect(root.style.getPropertyValue("--font-mono")).toContain("monospace");
    expect(root.style.fontSize).toBe("100%");
  });

  it("applies the current user's reading font, code font, and size to the document root", () => {
    create_user("Ada");
    update_current_user({ reading_font: "atkinson", code_font: "fira_code", font_size: "jumbo" });
    apply_current_user_font();
    const root = document.documentElement;
    expect(root.style.getPropertyValue("--font-body")).toContain("Atkinson Hyperlegible");
    expect(root.style.getPropertyValue("--font-mono")).toContain("Fira Code");
    expect(root.style.fontSize).toBe("150%");
  });
});
