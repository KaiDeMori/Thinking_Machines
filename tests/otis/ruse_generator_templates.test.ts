import { describe, it, expect } from "vitest";

import activity_source from "../../otis/activities/ruse_generator.activity.md?raw";
import { parse_activity_sections } from "@src/otis/ruse_generator_activity";
import { templated_section_keys } from "@src/otis/ruse_generator_tool";

const sections = parse_activity_sections(activity_source);

function placeholders_in(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
}

describe("ruse_generator activity — templating", () => {
  it("every placeholder is supplied by its section's declared keys", () => {
    for (const [name, text] of Object.entries(sections)) {
      const placeholders = placeholders_in(text);
      if (placeholders.length === 0) continue;
      const keys = templated_section_keys[name];
      if (!keys) {
        throw new Error(`section '${name}' has placeholders but no declared keys`);
      }
      for (const placeholder of placeholders) {
        expect(
          keys.includes(placeholder),
          `section '${name}' uses {{${placeholder}}} with no matching key`,
        ).toBe(true);
      }
    }
  });
});
