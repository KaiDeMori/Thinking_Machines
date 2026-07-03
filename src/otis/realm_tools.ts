import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_result_payload } from "../anthropic/anthropic_client_seam";
import type { Tool_bundle } from "./tool_composition";

import tender_realm_file from "../../otis/realms/tender.realm.md?raw";
import scaffold_yield_realm_file from "../../otis/realms/scaffold_yield.realm.md?raw";
import enough_realm_file from "../../otis/realms/enough.realm.md?raw";
import pirates_realm_file from "../../otis/realms/pirates.realm.md?raw";

export const read_realm_tool_name = "read_realm";

export interface Realm_entry {
  name: string;
  description: string;
  body: string;
}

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

export const realm_registry: Realm_entry[] = build_realm_registry([
  tender_realm_file,
  scaffold_yield_realm_file,
  enough_realm_file,
  // Temporary in-vivo smoke-test realm; remove this line and the file when realm testing is done.
  pirates_realm_file,
]);

export const read_realm_tool: Anthropic.Tool = build_read_realm_tool(realm_registry);

export const realm_tool_bundle: Tool_bundle = {
  tools: [read_realm_tool],
  dispatch: async (tool_use) => evaluate_read_realm(realm_registry, tool_use),
};
