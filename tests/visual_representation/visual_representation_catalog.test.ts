import { describe, it, expect } from "vitest";

import {
  resolve_visual_representation,
  visual_representations,
} from "@src/visual_representation/visual_representation_catalog";

// The visual representation is stored as the label onboarding recorded; resolution maps that label
// back to its entry, and the no-avatar choice carries no scene images so the renderer shows none.
describe("visual_representation_catalog — resolve_visual_representation", () => {
  it("maps each stored label to its representation", () => {
    expect(resolve_visual_representation("Soki")?.id).toBe("soki");
    expect(resolve_visual_representation("Hypa")?.id).toBe("hypa");
    expect(resolve_visual_representation("None")?.id).toBe("none");
  });

  it("treats None as a representation with no scene images", () => {
    expect(resolve_visual_representation("None")?.has_scene_images).toBe(false);
    expect(resolve_visual_representation("Soki")?.has_scene_images).toBe(true);
  });

  it("has no representation for an unset or unrecognised label", () => {
    expect(resolve_visual_representation(null)).toBeUndefined();
    expect(resolve_visual_representation("")).toBeUndefined();
  });

  it("uses lower-case ids that match the served folder names", () => {
    for (const representation of visual_representations) {
      expect(representation.id).toBe(representation.id.toLowerCase());
    }
  });
});
