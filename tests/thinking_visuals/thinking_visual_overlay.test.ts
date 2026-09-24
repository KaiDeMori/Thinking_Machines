import { describe, it, expect, vi, afterEach } from "vitest";

import { create_thinking_visual_overlay } from "@src/thinking_visuals/thinking_visual_overlay";
import type {
  Active_thinking_visual,
  Thinking_visual,
  Thinking_visual_context,
} from "@src/thinking_visuals/thinking_visual";

const empty_visual_context: Thinking_visual_context = {
  request_salient_words: async () => [],
  request_away_hint: async () => "",
  request_soundscape: async () => "",
};

function stub_visual(world_id: string): Thinking_visual {
  return {
    world_id,
    hint_icon: "x",
    display_name: world_id,
    create: (): Active_thinking_visual => ({
      element: document.createElement("div"),
      start: () => {},
      finish: () => {},
      dispose: () => {},
    }),
  };
}

describe("thinking_visual_overlay — on_visual_watched", () => {
  it("fires once at deactivate with the watched world and elapsed time", () => {
    const events: unknown[] = [];
    const overlay = create_thinking_visual_overlay({
      reveal_label: "Reveal",
      on_reveal: () => {},
      visual_context: empty_visual_context,
      on_visual_watched: (event) => events.push(event),
    });

    const now = vi.spyOn(Date, "now");
    now.mockReturnValueOnce(1_000);
    overlay.activate(stub_visual("clouds_in_the_sky"));
    now.mockReturnValueOnce(4_000);
    overlay.deactivate();
    now.mockRestore();

    expect(events).toEqual([{ world_id: "clouds_in_the_sky", shown_at: 1_000, disposed_at: 4_000 }]);
  });

  it("does not fire when deactivating with nothing active", () => {
    const events: unknown[] = [];
    const overlay = create_thinking_visual_overlay({
      reveal_label: "Reveal",
      on_reveal: () => {},
      visual_context: empty_visual_context,
      on_visual_watched: (event) => events.push(event),
    });

    overlay.deactivate();

    expect(events).toEqual([]);
  });

  it("fires once per switch when a new visual replaces one already showing", () => {
    const events: unknown[] = [];
    const overlay = create_thinking_visual_overlay({
      reveal_label: "Reveal",
      on_reveal: () => {},
      visual_context: empty_visual_context,
      on_visual_watched: (event) => events.push(event),
    });

    const now = vi.spyOn(Date, "now");
    now.mockReturnValueOnce(1_000); // shown_at, clouds_in_the_sky
    overlay.activate(stub_visual("clouds_in_the_sky"));
    now.mockReturnValueOnce(2_500); // disposed_at, clouds_in_the_sky
    now.mockReturnValueOnce(2_500); // shown_at, fractal_clouds
    overlay.activate(stub_visual("fractal_clouds"));
    now.mockReturnValueOnce(5_000); // disposed_at, fractal_clouds
    overlay.deactivate();
    now.mockRestore();

    expect(events).toEqual([
      { world_id: "clouds_in_the_sky", shown_at: 1_000, disposed_at: 2_500 },
      { world_id: "fractal_clouds", shown_at: 2_500, disposed_at: 5_000 },
    ]);
  });
});

describe("thinking_visual_overlay — focus", () => {
  afterEach(() => {
    document.body.replaceChildren();
    document.documentElement.style.overflow = "";
    delete document.documentElement.dataset.thinkingVisualActive;
    vi.restoreAllMocks();
  });

  function mount_overlay(return_focus?: (previously_focused_element: HTMLElement | null) => void) {
    const overlay = create_thinking_visual_overlay({
      reveal_label: "Reveal",
      on_reveal: () => {},
      visual_context: empty_visual_context,
      return_focus,
    });
    document.body.append(overlay.element);
    return overlay;
  }

  function build_focused_button(): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    document.body.append(button);
    button.focus();
    return button;
  }

  function reveal_button_of(overlay: { element: HTMLElement }): HTMLButtonElement {
    return overlay.element.querySelector<HTMLButtonElement>(".thinking-visual-overlay-reveal")!;
  }

  function next_timer_tick(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  it("hands the element focused before the visual to return_focus, once, and focuses nothing itself", () => {
    const opener = build_focused_button();
    const return_focus = vi.fn();
    const overlay = mount_overlay(return_focus);
    overlay.activate(stub_visual("clouds_in_the_sky"));
    const focus_spy = vi.spyOn(opener, "focus");

    overlay.deactivate();

    expect(return_focus).toHaveBeenCalledTimes(1);
    expect(return_focus).toHaveBeenCalledWith(opener);
    expect(focus_spy).not.toHaveBeenCalled();
  });

  it("restores the element focused before the visual when no return_focus is given", () => {
    const opener = build_focused_button();
    const overlay = mount_overlay();
    overlay.activate(stub_visual("clouds_in_the_sky"));
    const focus_spy = vi.spyOn(opener, "focus");

    overlay.deactivate();

    expect(focus_spy).toHaveBeenCalledTimes(1);
  });

  it("takes focus back to Show me after a blur into nothing", async () => {
    const overlay = mount_overlay();
    overlay.activate(stub_visual("clouds_in_the_sky"));
    overlay.finish();
    const reveal_button = reveal_button_of(overlay);
    expect(document.activeElement).toBe(reveal_button);

    reveal_button.blur();
    expect(document.activeElement).not.toBe(reveal_button);
    await next_timer_tick();

    expect(document.activeElement).toBe(reveal_button);
  });

  it("leaves focus on a control that took it from Show me", async () => {
    const overlay = mount_overlay();
    overlay.activate(stub_visual("clouds_in_the_sky"));
    overlay.finish();
    const control = document.createElement("button");
    control.type = "button";
    overlay.element.append(control);

    control.focus();
    await next_timer_tick();

    expect(document.activeElement).toBe(control);
  });
});
