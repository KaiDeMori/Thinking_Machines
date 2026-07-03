import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import {
  parse_realm_file,
  build_realm_registry,
  build_read_realm_tool,
  evaluate_read_realm,
  realm_registry,
  read_realm_tool,
  type Realm_entry,
} from "@src/otis/realm_tools";

function call(name: string, input: Record<string, unknown> = {}): Anthropic.ToolUseBlock {
  return { type: "tool_use", id: "t", name, input } as unknown as Anthropic.ToolUseBlock;
}

function realm_name_enum(tool: Anthropic.Tool): string[] {
  const schema = tool.input_schema as { properties?: { realm_name?: { enum?: string[] } } };
  return schema.properties?.realm_name?.enum ?? [];
}

const sample_file = `---
name: tender
description: something painful surfaces
---
# Realm — tender

The tender stance prose.
`;

describe("parse_realm_file", () => {
  it("parses name and description from frontmatter and strips it from the body", () => {
    const entry = parse_realm_file(sample_file);
    expect(entry?.name).toBe("tender");
    expect(entry?.description).toBe("something painful surfaces");
    expect(entry?.body.startsWith("# Realm — tender")).toBe(true);
    expect(entry?.body).not.toContain("name:");
  });

  it("returns null when the frontmatter, a required field, or the body is missing", () => {
    expect(parse_realm_file("# no frontmatter\n\nbody")).toBeNull();
    expect(parse_realm_file("---\nname: x\n---\nbody")).toBeNull();
    expect(parse_realm_file("---\nname: x\ndescription: y\n---\n\n")).toBeNull();
    expect(parse_realm_file("---\nname: x\ndescription: y\nno closing fence")).toBeNull();
  });

  it("strips wrapping quotes and keeps a colon inside the value", () => {
    const entry = parse_realm_file("---\nname: \"x\"\ndescription: 'y: z'\n---\nbody");
    expect(entry?.name).toBe("x");
    expect(entry?.description).toBe("y: z");
  });

  it("tolerates CRLF line endings", () => {
    expect(parse_realm_file(sample_file.replace(/\n/g, "\r\n"))?.name).toBe("tender");
  });
});

describe("build_realm_registry", () => {
  it("keeps the well-formed realms and drops a malformed one", () => {
    const registry = build_realm_registry([sample_file, "not a realm file"]);
    expect(registry.map((realm) => realm.name)).toEqual(["tender"]);
  });
});

describe("build_read_realm_tool", () => {
  it("derives the argument enum and the when-to-reach listing from the registry", () => {
    const registry: Realm_entry[] = [
      { name: "tender", description: "pain surfaces", body: "b1" },
      { name: "enough", description: "session ripened", body: "b2" },
    ];
    const tool = build_read_realm_tool(registry);
    expect(tool.name).toBe("read_realm");
    expect(tool.strict).toBe(true);
    expect(realm_name_enum(tool)).toEqual(["tender", "enough"]);
    expect(tool.description).toContain("tender: pain surfaces");
    expect(tool.description).toContain("enough: session ripened");
  });
});

describe("evaluate_read_realm", () => {
  const registry: Realm_entry[] = [{ name: "tender", description: "d", body: "the tender stance" }];

  it("returns the realm body for a known name", () => {
    expect(evaluate_read_realm(registry, call("read_realm", { realm_name: "tender" }))).toEqual({
      text: "the tender stance",
      is_error: false,
    });
  });

  it("errors on an unknown realm name — a structural guard, never a fuzzy match", () => {
    const result = evaluate_read_realm(registry, call("read_realm", { realm_name: "ghost" }));
    expect(result.is_error).toBe(true);
    expect(result.text).toContain("No realm named 'ghost'");
  });
});

describe("the authored realm registry", () => {
  // This list is the manual guard on realm discovery — update it whenever a realm file is added or
  // removed. "pirates" is the in-vivo smoke-test realm, kept in the roster on purpose.
  const expected_names = ["enough", "pirates", "scaffold_yield", "tender"];

  it("loads the authored realms with non-empty descriptions and bodies", () => {
    expect(realm_registry.map((realm) => realm.name).sort()).toEqual(expected_names);
    for (const realm of realm_registry) {
      expect(realm.description.length).toBeGreaterThan(0);
      expect(realm.body.length).toBeGreaterThan(0);
    }
  });

  it("offers exactly the authored realms as read_realm's argument enum", () => {
    expect(realm_name_enum(read_realm_tool).sort()).toEqual(expected_names);
  });
});
