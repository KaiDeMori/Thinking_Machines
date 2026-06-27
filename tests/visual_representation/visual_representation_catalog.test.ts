import { describe, it, expect } from "vitest";

import {
  resolve_visual_representation,
  visual_representations,
} from "@src/visual_representation/visual_representation_catalog";

// The visual representation is now stored as a stable id; resolution maps that id back to its entry
// and still accepts the legacy display label for records written before the split. "none"/"None" is
// not a representation, so it resolves to nothing and the renderer shows no image — the same path as
// an unset choice, with no special-casing.
describe("visual_representation_catalog — resolve_visual_representation", () => {
  it("maps each representation's stored id to its entry", () => {
    expect(resolve_visual_representation("soki")?.id).toBe("soki");
    expect(resolve_visual_representation("hypa")?.id).toBe("hypa");
  });

  it("still accepts the legacy display label for back-compat", () => {
    expect(resolve_visual_representation("Soki")?.id).toBe("soki");
    expect(resolve_visual_representation("Hypa")?.id).toBe("hypa");
  });

  it("has no representation for none/None, an unset choice, or an unrecognised value", () => {
    expect(resolve_visual_representation("none")).toBeUndefined();
    expect(resolve_visual_representation("None")).toBeUndefined();
    expect(resolve_visual_representation(null)).toBeUndefined();
    expect(resolve_visual_representation("")).toBeUndefined();
  });

  it("uses lower-case ids that match the served folder names", () => {
    for (const representation of visual_representations) {
      expect(representation.id).toBe(representation.id.toLowerCase());
    }
  });
});
