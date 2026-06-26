import { describe, it, expect } from "vitest";

import { thinking_visuals } from "@src/thinking_visuals/thinking_visual_catalog";

// The catalog is what the conversation page builds its buttons from and where new visuals are
// registered. Each entry must carry a button face and an accessible name, and create an instance
// that honours the start / run / finish / stop contract.
describe("thinking_visual_catalog — thinking_visuals", () => {
  it("is non-empty and includes clouds in the sky", () => {
    expect(thinking_visuals.length).toBeGreaterThan(0);
    const clouds = thinking_visuals.find((visual) => visual.id === "clouds_in_the_sky");
    expect(clouds).toBeDefined();
    expect(clouds?.hint_icon).toBeTruthy();
    expect(clouds?.accessible_name).toBeTruthy();
  });

  it("every visual creates an instance with an element and the three phases", () => {
    for (const visual of thinking_visuals) {
      const instance = visual.create();
      expect(instance.element).toBeInstanceOf(HTMLElement);
      expect(typeof instance.start).toBe("function");
      expect(typeof instance.run).toBe("function");
      expect(typeof instance.finish).toBe("function");
      expect(typeof instance.stop).toBe("function");
    }
  });
});
