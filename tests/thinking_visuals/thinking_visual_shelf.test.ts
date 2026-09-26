import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("@src/thinking_visuals/custom_styles", async (import_original) => {
  const actual = await import_original<typeof import("@src/thinking_visuals/custom_styles")>();
  return { ...actual, all_custom_styles: vi.fn(() => []) };
});

import { build_thinking_visual_shelf, shipped_buttons_for_world } from "@src/thinking_visuals/thinking_visual_shelf";
import { thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";
import { all_custom_styles, type Custom_style_entry } from "@src/thinking_visuals/custom_styles";
import type { Thinking_visual, Thinking_visual_context } from "@src/thinking_visuals/thinking_visual";

const all_custom_styles_mock = vi.mocked(all_custom_styles);

const empty_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

function world(world_id: string): Thinking_visual {
  const found = thinking_visuals.find((candidate) => candidate.world_id === world_id);
  if (!found) throw new Error(`Missing world: ${world_id}`);
  return found;
}

describe("thinking_visual_shelf — shipped_buttons_for_world", () => {
  it("ships the styles of the cloud worlds in their fixed order", () => {
    expect(shipped_buttons_for_world(world("clouds_in_the_sky")).map((button) => button.caption)).toEqual([
      "Cartoon",
      "Fluffy",
      "Turbulent",
      "Gooey",
    ]);
    expect(shipped_buttons_for_world(world("fractal_clouds")).map((button) => button.caption)).toEqual(["Natural"]);
    expect(shipped_buttons_for_world(world("fractal_clouds_WebGL")).map((button) => button.caption)).toEqual([
      "Natural (WebGL)",
    ]);
  });

  it("carries world_id and a style_id on every styled button", () => {
    for (const button of shipped_buttons_for_world(world("clouds_in_the_sky"))) {
      expect(button.world_id).toBe("clouds_in_the_sky");
      expect(button.style_id).toBeTruthy();
    }
  });

  it("gives the blank screen a single button named after the world, with no style_id and a swatch image", () => {
    const buttons = shipped_buttons_for_world(world("blank_screen"));
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.caption).toBe("Blank screen");
    expect(buttons[0]?.world_id).toBe("blank_screen");
    expect(buttons[0]?.style_id).toBeUndefined();
    expect(buttons[0]?.image_url.startsWith("data:image/svg+xml,")).toBe(true);
  });

  it("carries the fixed hotkey of every shipped button", () => {
    const hotkeys = thinking_visuals.flatMap((world_entry) =>
      shipped_buttons_for_world(world_entry).map((button) => [button.caption, button.hotkey]),
    );
    expect(hotkeys).toEqual([
      ["Blank screen", "b"],
      ["Cartoon", "c"],
      ["Fluffy", "f"],
      ["Turbulent", "t"],
      ["Gooey", "g"],
      ["Natural", "n"],
      ["Natural (WebGL)", "w"],
    ]);
  });

  it("every button carries an image and creates a working visual", () => {
    for (const world_entry of thinking_visuals) {
      for (const definition of shipped_buttons_for_world(world_entry)) {
        expect(definition.image_url).toBeTruthy();
        const instance = definition.visual.create(empty_visual_context);
        expect(instance.element).toBeInstanceOf(HTMLElement);
        expect(typeof instance.start).toBe("function");
        expect(typeof instance.finish).toBe("function");
        expect(typeof instance.dispose).toBe("function");
        instance.dispose();
      }
    }
  });
});

function custom_style(style_id: string, display_name: string, hotkey: string | undefined): Custom_style_entry {
  return {
    style_id,
    world_id: "clouds_in_the_sky",
    display_name,
    hotkey,
    created_at: "2026-01-01T00:00:00.000Z",
    origin: "custom",
    image_url: "",
    settings: {},
  };
}

function shelf_button_captioned(shelf: HTMLElement, caption_text: string): HTMLButtonElement {
  const button = Array.from(shelf.querySelectorAll<HTMLButtonElement>(".thinking-visual-shelf__button")).find(
    (candidate) => candidate.querySelector(".thinking-visual-shelf__caption")?.textContent === caption_text,
  );
  if (!button) throw new Error(`no shelf button captioned ${caption_text}`);
  return button;
}

describe("thinking_visual_shelf — the hotkey on the buttons", () => {
  afterEach(() => {
    all_custom_styles_mock.mockReturnValue([]);
  });

  it("marks the hotkey inside a shipped caption and carries it on the button", () => {
    const shelf = build_thinking_visual_shelf(() => {});
    const cartoon = shelf_button_captioned(shelf, "Cartoon");
    expect(cartoon.dataset.thinkingVisualHotkey).toBe("c");
    const caption = cartoon.querySelector(".thinking-visual-shelf__caption")!;
    const marked = caption.querySelector(".thinking-visual-shelf__hotkey");
    expect(marked?.tagName).toBe("SPAN");
    expect(marked?.textContent).toBe("C");
    expect(marked?.nextSibling?.textContent).toBe("artoon");
    expect(shelf_button_captioned(shelf, "Blank screen").dataset.thinkingVisualHotkey).toBe("b");
  });

  it("appends the hotkey to a custom style's name that lacks it", () => {
    all_custom_styles_mock.mockReturnValue([custom_style("s1", "Cool", "x")]);
    const shelf = build_thinking_visual_shelf(() => {});
    const cool = shelf_button_captioned(shelf, "Cool (X)");
    expect(cool.dataset.thinkingVisualHotkey).toBe("x");
    expect(cool.querySelector(".thinking-visual-shelf__hotkey-suffix")?.textContent).toBe(" (X)");
  });

  it("shows a custom style without a hotkey as its plain name, with no hotkey on the button", () => {
    all_custom_styles_mock.mockReturnValue([custom_style("s2", "Plain", undefined)]);
    const shelf = build_thinking_visual_shelf(() => {});
    const plain = shelf_button_captioned(shelf, "Plain");
    expect(plain.dataset.thinkingVisualHotkey).toBeUndefined();
    const caption = plain.querySelector(".thinking-visual-shelf__caption")!;
    expect(caption.children).toHaveLength(0);
  });
});
