import { describe, it, expect } from "vitest";

import {
  resolve_visual_representation,
  visual_representations,
} from "@src/visual_representation/visual_representation_catalog";

describe("visual_representation_catalog — resolve_visual_representation", () => {
  it("maps each representation's stored id to its entry", () => {
    expect(resolve_visual_representation("soki")?.id).toBe("soki");
    expect(resolve_visual_representation("hypa")?.id).toBe("hypa");
    expect(resolve_visual_representation("anacron")?.id).toBe("anacron");
  });

  it("still accepts the legacy display label for back-compat", () => {
    expect(resolve_visual_representation("Soki")?.id).toBe("soki");
    expect(resolve_visual_representation("Hypa")?.id).toBe("hypa");
    expect(resolve_visual_representation("Anacron")?.id).toBe("anacron");
  });

  it("offers Soki, Hypa, and Anacron in that order", () => {
    expect(visual_representations.map((representation) => representation.display_label)).toEqual([
      "Soki",
      "Hypa",
      "Anacron",
    ]);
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
