import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import {
  parse_realm_file,
  build_realm_registry,
  build_read_realm_tool,
  build_realm_tool_bundle,
  build_online_coupled_bundle,
  evaluate_read_realm,
  find_realm_body,
  realm_registry,
  read_realm_tool,
  realm_tool_bundle,
  dynamic_realm_registry,
  clouds_realm_tool_bundle,
  split_online_realm,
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
  const expected_names = ["enough", "online", "pirates", "scaffold_yield", "soundscape", "tender"];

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

  it("excludes the dynamic subfolder — the base glob does not recurse", () => {
    expect(realm_registry.map((realm) => realm.name)).not.toContain("clouds_in_the_sky");
  });
});

describe("find_realm_body", () => {
  it("returns the body of a known realm from the real registry", () => {
    expect(find_realm_body("tender")).toBe(
      realm_registry.find((realm) => realm.name === "tender")?.body,
    );
  });

  it("returns the body of the soundscape realm from the real registry", () => {
    expect(find_realm_body("soundscape")).toBe(
      realm_registry.find((realm) => realm.name === "soundscape")?.body,
    );
  });

  it("returns null for an unknown realm name", () => {
    expect(find_realm_body("ghost")).toBeNull();
  });
});

describe("build_realm_tool_bundle", () => {
  it("builds a bundle whose tool and dispatch both reflect the given registry", async () => {
    const registry: Realm_entry[] = [{ name: "tender", description: "d", body: "the tender stance" }];
    const bundle = build_realm_tool_bundle(registry);
    expect(realm_name_enum(bundle.tools[0] as Anthropic.Tool)).toEqual(["tender"]);
    expect(await bundle.dispatch!(call("read_realm", { realm_name: "tender" }))).toEqual({
      text: "the tender stance",
      is_error: false,
    });
  });
});

describe("split_online_realm", () => {
  it("pulls the online entry out of a registry, leaving the rest as prose realms", () => {
    const registry: Realm_entry[] = [
      { name: "tender", description: "d1", body: "b1" },
      { name: "online", description: "d2", body: "b2" },
      { name: "pirates", description: "d3", body: "b3" },
    ];
    const { prose_realms, online_realm } = split_online_realm(registry);
    expect(prose_realms.map((realm) => realm.name)).toEqual(["tender", "pirates"]);
    expect(online_realm?.name).toBe("online");
  });

  it("returns undefined for online_realm when no realm is named 'online'", () => {
    const registry: Realm_entry[] = [{ name: "tender", description: "d", body: "b" }];
    const { prose_realms, online_realm } = split_online_realm(registry);
    expect(prose_realms).toEqual(registry);
    expect(online_realm).toBeUndefined();
  });
});

describe("build_online_coupled_bundle — the online realm's tool coupling", () => {
  const prose_realms: Realm_entry[] = [{ name: "tender", description: "d", body: "the tender stance" }];
  const online_realm: Realm_entry = { name: "online", description: "reach the web", body: "the online stance" };

  it("composes the realm entry and the native tools together when the online realm is present", async () => {
    const bundle = build_online_coupled_bundle(prose_realms, online_realm);
    const tool_names = bundle.tools.map((tool) => tool.name);
    expect(tool_names).toEqual(["read_realm", "web_search", "web_fetch"]);
    expect(realm_name_enum(bundle.tools[0] as Anthropic.Tool)).toEqual(["tender", "online"]);
    expect(await bundle.dispatch!(call("read_realm", { realm_name: "online" }))).toEqual({
      text: "the online stance",
      is_error: false,
    });
  });

  it("carries neither the realm entry nor the native tools when the online realm is absent", () => {
    const bundle = build_online_coupled_bundle(prose_realms, undefined);
    expect(bundle.tools.map((tool) => tool.name)).toEqual(["read_realm"]);
    expect(realm_name_enum(bundle.tools[0] as Anthropic.Tool)).toEqual(["tender"]);
  });
});

describe("realm_tool_bundle — the real, online-mode-enabled export", () => {
  it("carries the native online tools alongside read_realm", () => {
    expect(realm_tool_bundle.tools.map((tool) => tool.name)).toEqual([
      "read_realm",
      "web_search",
      "web_fetch",
    ]);
    expect(realm_name_enum(realm_tool_bundle.tools[0] as Anthropic.Tool)).toContain("online");
  });
});

describe("the dynamic realm registry and the clouds-turn bundle", () => {
  it("loads exactly the clouds_in_the_sky realm from otis/realms/dynamic/", () => {
    expect(dynamic_realm_registry.map((realm) => realm.name)).toEqual(["clouds_in_the_sky"]);
    for (const realm of dynamic_realm_registry) {
      expect(realm.description.length).toBeGreaterThan(0);
      expect(realm.body.length).toBeGreaterThan(0);
    }
  });

  it("unions the base and dynamic registries into the clouds-turn bundle's enum", () => {
    expect(realm_name_enum(clouds_realm_tool_bundle.tools[0] as Anthropic.Tool).sort()).toEqual(
      ["clouds_in_the_sky", "enough", "online", "pirates", "scaffold_yield", "soundscape", "tender"],
    );
  });

  it("resolves both a base realm and the clouds realm through the same dispatch", async () => {
    const tender = await clouds_realm_tool_bundle.dispatch!(call("read_realm", { realm_name: "tender" }));
    if ("entry" in tender) throw new Error("expected a plain result");
    expect(tender.is_error).toBe(false);
    const clouds = await clouds_realm_tool_bundle.dispatch!(
      call("read_realm", { realm_name: "clouds_in_the_sky" }),
    );
    if ("entry" in clouds) throw new Error("expected a plain result");
    expect(clouds.is_error).toBe(false);
  });
});
