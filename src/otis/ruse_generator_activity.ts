import activity_source from "../../otis/activities/ruse_generator.activity.md?raw";

// Otis-facing text for the ruse_generator lives in the authored activity markdown, never in TypeScript, mirroring how the prose layers keep Otis-facing content in markdown loaded at build time.
export function parse_activity_sections(raw: string): Record<string, string> {
  const byte_order_mark = "﻿";
  const without_bom = raw.startsWith(byte_order_mark) ? raw.slice(byte_order_mark.length) : raw;
  const sections: Record<string, string> = {};
  let current_name: string | null = null;
  let current_lines: string[] = [];
  const commit = () => {
    if (current_name !== null) sections[current_name] = current_lines.join("\n").trim();
  };
  for (const line of without_bom.split(/\r?\n/)) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      commit();
      current_name = heading[1];
      current_lines = [];
    } else if (current_name !== null) {
      current_lines.push(line);
    }
  }
  commit();
  return sections;
}

const activity_sections = parse_activity_sections(activity_source);

// Every section by name, for the key check of the placeholders.
export function ruse_generator_sections(): Readonly<Record<string, string>> {
  return activity_sections;
}

export function ruse_generator_text(section_name: string): string {
  const text = activity_sections[section_name];
  if (text === undefined) {
    throw new Error(`The ruse_generator activity is missing a '${section_name}' section.`);
  }
  return text;
}
