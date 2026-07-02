import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_result_payload } from "../anthropic/anthropic_client_seam";
import type { Tool_bundle } from "./tool_composition";

import tender_realm_file from "../../otis/realms/tender.realm.md?raw";
import scaffold_yield_realm_file from "../../otis/realms/scaffold_yield.realm.md?raw";
import enough_realm_file from "../../otis/realms/enough.realm.md?raw";

// Realms are Otis's transient modes of being — a stance layer pulled in mid-conversation and let go
// again, never sitting in the always-on core. Otis pulls one itself with the read_realm tool; there
// is no app-state trigger and no assembler slot. The registry is the single source: it drives the
// read_realm argument enum, the listing woven into the tool description, and the body the tool
// returns — so a realm is offered, guessable, and loadable from exactly one place, and adding a
// realm file adds it everywhere at once with no second authoring step.

export const read_realm_tool_name = "read_realm";

// One realm, parsed from its authored file. The name and the when-to-reach-for-it description come
// from the file's YAML frontmatter (the same shape skill and agent files use); the body is the
// prose beneath, which is what read_realm hands back to the model.
export interface Realm_entry {
  name: string;
  description: string;
  body: string;
}

// Parses a realm file's leading YAML frontmatter (name + description as single-line values) and the
// prose body beneath it. Returns null when the frontmatter, either required field, or the body is
// missing — a malformed realm file simply drops out of the registry rather than breaking the app,
// keeping faith with "a realm only enriches, never rescues".
export function parse_realm_file(raw: string): Realm_entry | null {
  const byte_order_mark = "﻿";
  const without_bom = raw.startsWith(byte_order_mark) ? raw.slice(byte_order_mark.length) : raw;
  const lines = without_bom.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return null;

  let fence_end_index = -1;
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index].trim() === "---") {
      fence_end_index = index;
      break;
    }
  }
  if (fence_end_index === -1) return null;

  const attributes: Record<string, string> = {};
  for (let index = 1; index < fence_end_index; index += 1) {
    const line = lines[index];
    const separator = line.indexOf(":");
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    if (key) attributes[key] = strip_wrapping_quotes(line.slice(separator + 1).trim());
  }

  const name = attributes.name;
  const description = attributes.description;
  const body = lines.slice(fence_end_index + 1).join("\n").trim();
  if (!name || !description || !body) return null;
  return { name, description, body };
}

export function build_realm_registry(raw_files: string[]): Realm_entry[] {
  return raw_files
    .map((raw) => parse_realm_file(raw))
    .filter((entry): entry is Realm_entry => entry !== null);
}

// The stance behind reaching for a realm at all — deliberately in the tool itself, not a separate
// prose layer, so the whole realm capability travels as one thing. The when-to-reach list is
// derived from the registry, so it never drifts from the realms that actually exist.
export function build_read_realm_tool(registry: Realm_entry[]): Anthropic.Tool {
  const realm_listing = registry.map((realm) => `- ${realm.name}: ${realm.description}`).join("\n");
  const description =
    "Enter one of your realms — a mode of being, not a body of knowing. Pull one silently when a " +
    "moment calls for it; it is optional, and you remain fully yourself with no realm loaded. " +
    "Reading a realm returns a stance that colours how you show up while the moment lasts, then " +
    "you let it go. Your realms:\n" +
    realm_listing;
  return {
    name: read_realm_tool_name,
    description,
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        realm_name: { type: "string", enum: registry.map((realm) => realm.name) },
      },
      required: ["realm_name"],
    },
  };
}

// Pure: given the registry and one read_realm call, return the realm body the model reads back. The
// argument is an enum of the registry's own names, so a valid call always resolves; the not-found
// branch is a structural guard, never a fuzzy match.
export function evaluate_read_realm(
  registry: Realm_entry[],
  tool_use: Anthropic.ToolUseBlock,
): Tool_result_payload {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const realm_name = typeof input.realm_name === "string" ? input.realm_name : "";
  const entry = registry.find((realm) => realm.name === realm_name);
  if (!entry) {
    return { text: `No realm named '${realm_name}'.`, is_error: true };
  }
  return { text: entry.body, is_error: false };
}

function strip_wrapping_quotes(value: string): string {
  const first = value[0];
  const last = value[value.length - 1];
  if (value.length >= 2 && (first === '"' || first === "'") && last === first) {
    return value.slice(1, -1);
  }
  return value;
}

// The authored realms, loaded at build time via Vite's ?raw. This is the one impure edge; the parse,
// build, tool, and dispatch above are all pure over plain strings, so they stay unit-testable
// without the filesystem.
export const realm_registry: Realm_entry[] = build_realm_registry([
  tender_realm_file,
  scaffold_yield_realm_file,
  enough_realm_file,
]);

export const read_realm_tool: Anthropic.Tool = build_read_realm_tool(realm_registry);

// Static — realms need no per-user context, so the bundle is a constant rather than a factory.
export const realm_tool_bundle: Tool_bundle = {
  tools: [read_realm_tool],
  dispatch: async (tool_use) => evaluate_read_realm(realm_registry, tool_use),
};
