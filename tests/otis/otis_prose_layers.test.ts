import { describe, it, expect } from "vitest";

import { available_intents, find_intent_by_id } from "@src/otis/otis_prose_layers";

describe("otis_prose_layers — known vs rendered intents", () => {
  it("renders exactly the six static intents", () => {
    expect(available_intents.map((intent) => intent.intent_id)).toEqual([
      "learn_about",
      "interests",
      "on_your_mind",
      "discuss",
      "soundscape",
      "help_with_this_place",
    ]);
  });

  it("carries help_with_this_place last, with a non-empty intent layer", () => {
    const last = available_intents[available_intents.length - 1];
    expect(last.intent_id).toBe("help_with_this_place");
    expect(last.intent_layer.length).toBeGreaterThan(0);
  });

  it("resolves every static intent by id", () => {
    for (const intent of available_intents) {
      expect(find_intent_by_id(intent.intent_id)?.intent_id).toBe(intent.intent_id);
    }
  });

  it("resolves the clouds-in-the-sky intent even though it has no static button", () => {
    expect(find_intent_by_id("clouds_in_the_sky")?.intent_id).toBe("clouds_in_the_sky");
    expect(available_intents.map((intent) => intent.intent_id)).not.toContain("clouds_in_the_sky");
  });

  it("resolves the talked_about intent even though it has no static button", () => {
    expect(find_intent_by_id("talked_about")?.intent_id).toBe("talked_about");
    expect(find_intent_by_id("talked_about")?.intent_layer.length).toBeGreaterThan(0);
    expect(available_intents.map((intent) => intent.intent_id)).not.toContain("talked_about");
  });

  it("returns undefined for an unknown id", () => {
    expect(find_intent_by_id("not_a_real_intent")).toBeUndefined();
  });
});
