import { describe, it, expect, vi } from "vitest";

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
    id: world_id,
    world_id,
    hint_icon: "x",
    accessible_name: world_id,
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
