import { describe, it, expect, vi } from "vitest";

import { build_visual_representation_choices } from "@src/pages/visual_representation_choice";

const none_label = "None";

function buttons_of(group: HTMLElement): HTMLButtonElement[] {
  return Array.from(group.querySelectorAll("button"));
}

describe("visual_representation_choice — build_visual_representation_choices", () => {
  it("renders one button per representation plus the none option, in catalog order", () => {
    const buttons = buttons_of(build_visual_representation_choices(none_label, null, () => {}));
    expect(buttons.map((button) => button.textContent)).toEqual(["Soki", "Hypa", "Anacron", none_label]);
  });

  it("shows each representation's mugshot and an empty frame for none", () => {
    const [soki, hypa, anacron, none] = buttons_of(build_visual_representation_choices(none_label, null, () => {}));
    expect(soki!.querySelector("img")?.src.endsWith("/visual_representations/soki/Mugshot.avif")).toBe(true);
    expect(hypa!.querySelector("img")?.src.endsWith("/visual_representations/hypa/Mugshot.avif")).toBe(true);
    expect(anacron!.querySelector("img")?.src.endsWith("/visual_representations/anacron/Mugshot.avif")).toBe(true);
    expect(none!.querySelector("img")).toBeNull();
    expect(none!.querySelector(".visual-representation-mugshot-none")).not.toBeNull();
  });

  it("marks the selected option and moves the mark on click", () => {
    const [soki, hypa] = buttons_of(build_visual_representation_choices(none_label, "hypa", () => {}));
    expect(hypa!.classList.contains("selected")).toBe(true);
    expect(soki!.classList.contains("selected")).toBe(false);
    soki!.click();
    expect(soki!.classList.contains("selected")).toBe(true);
    expect(hypa!.classList.contains("selected")).toBe(false);
  });

  it("reports the chosen representation id", () => {
    const on_choose = vi.fn();
    const [, , , none] = buttons_of(build_visual_representation_choices(none_label, null, on_choose));
    none!.click();
    expect(on_choose).toHaveBeenCalledWith("none");
  });
});
