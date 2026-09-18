import { describe, it, expect, beforeEach } from "vitest";

import { create_user } from "@src/storage/user_store";
import {
  blank_screen_swatch_image_url,
  create_blank_screen,
  read_blank_screen_color,
} from "@src/thinking_visuals/visuals/blank_screen";

function veil_of(element: HTMLElement): HTMLElement {
  return element.querySelector<HTMLElement>(".blank-screen-veil")!;
}

function color_input_of(element: HTMLElement): HTMLInputElement {
  return element.querySelector<HTMLInputElement>('input[type="color"]')!;
}

describe("blank_screen — create_blank_screen", () => {
  beforeEach(() => {
    localStorage.clear();
    create_user("tester");
  });

  it("starts transparent, veils on start, and lifts on finish", () => {
    const visual = create_blank_screen();
    document.body.append(visual.element);
    expect(visual.element.dataset.phase).toBeUndefined();
    visual.start();
    expect(visual.element.dataset.phase).toBe("veiled");
    visual.finish();
    expect(visual.element.dataset.phase).toBe("lifted");
    visual.dispose();
    expect(visual.element.isConnected).toBe(false);
  });

  it("keeps the colour control inside the veil, so it fades with it", () => {
    const visual = create_blank_screen();
    expect(color_input_of(visual.element).closest(".blank-screen-veil")).toBe(veil_of(visual.element));
  });

  it("paints the veil in black until the person chooses a colour", () => {
    const visual = create_blank_screen();
    expect(read_blank_screen_color()).toBe("#000000");
    expect(color_input_of(visual.element).value).toBe("#000000");
    expect(veil_of(visual.element).style.backgroundColor).toBe("rgb(0, 0, 0)");
  });

  it("applies a chosen colour live and persists it on change for the next visual", () => {
    const visual = create_blank_screen();
    const input = color_input_of(visual.element);
    input.value = "#112233";
    input.dispatchEvent(new Event("input"));
    expect(veil_of(visual.element).style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(read_blank_screen_color()).toBe("#000000");
    input.dispatchEvent(new Event("change"));
    expect(read_blank_screen_color()).toBe("#112233");
    expect(veil_of(create_blank_screen().element).style.backgroundColor).toBe("rgb(17, 34, 51)");
  });
});

describe("blank_screen — blank_screen_swatch_image_url", () => {
  it("is an inline SVG swatch carrying the colour", () => {
    const url = blank_screen_swatch_image_url("#abcdef");
    expect(url.startsWith("data:image/svg+xml,")).toBe(true);
    expect(decodeURIComponent(url)).toContain('fill="#abcdef"');
  });
});
