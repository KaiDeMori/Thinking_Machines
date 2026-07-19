import type Anthropic from "@anthropic-ai/sdk";

import type { Text_tool_result } from "../anthropic/anthropic_client_seam";
import { enable_online_mode, online_native_tools } from "../anthropic/anthropic_models";
import { create_logger } from "../diagnostics/otis_log";
import type { Tool_bundle } from "./tool_composition";

const realm_log = create_logger("realms");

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
): Text_tool_result {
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

// Every realm file directly in otis/realms/ is gathered at build time, so authoring a new
// `<name>.realm.md` needs no registration here. Sorted by path for a stable, platform-independent
// order. The glob is flat and does not recurse, so a realm kept in a subfolder is excluded
// automatically.
const realm_files = import.meta.glob<string>("../../otis/realms/*.realm.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const realm_registry: Realm_entry[] = build_realm_registry(
  Object.keys(realm_files)
    .sort()
    .map((path) => realm_files[path]),
);

export function find_realm_body(name: string): string | null {
  return realm_registry.find((realm) => realm.name === name)?.body ?? null;
}

realm_log.log(
  `registry built — ${realm_registry.length} realm(s): ${realm_registry
    .map((realm) => realm.name)
    .join(", ")}`,
);

export const read_realm_tool: Anthropic.Tool = build_read_realm_tool(realm_registry);

export function build_realm_tool_bundle(registry: Realm_entry[]): Tool_bundle {
  return {
    tools: [build_read_realm_tool(registry)],
    dispatch: async (tool_use) => evaluate_read_realm(registry, tool_use),
  };
}

// The online realm is the one realm that carries tools: reading it is only worth anything
// alongside the native web_search/web_fetch specs, so the two are composed as a single unit —
// never one without the other — rather than left for the base glob to treat as pure prose.
const online_realm_name = "online";

export function split_online_realm(
  registry: Realm_entry[],
): { prose_realms: Realm_entry[]; online_realm: Realm_entry | undefined } {
  return {
    prose_realms: registry.filter((realm) => realm.name !== online_realm_name),
    online_realm: registry.find((realm) => realm.name === online_realm_name),
  };
}

export function build_online_coupled_bundle(
  prose_realms: Realm_entry[],
  online_realm: Realm_entry | undefined,
): Tool_bundle {
  const registry = online_realm ? [...prose_realms, online_realm] : prose_realms;
  const bundle = build_realm_tool_bundle(registry);
  if (!online_realm) return bundle;
  return { tools: [...bundle.tools, ...online_native_tools], dispatch: bundle.dispatch };
}

const { prose_realms, online_realm } = split_online_realm(realm_registry);
const gated_online_realm = enable_online_mode ? online_realm : undefined;

realm_log.log(
  `online coupling — enabled=${enable_online_mode} present=${online_realm !== undefined} composed=${gated_online_realm !== undefined}`,
);

export const realm_tool_bundle: Tool_bundle = build_online_coupled_bundle(
  prose_realms,
  gated_online_realm,
);

// Realms reachable only on one dynamic topic's turn, never through the base bundle above. Kept in
// their own subfolder so the base glob's non-recursion excludes them without a manual exclude list.
const dynamic_realm_files = import.meta.glob<string>("../../otis/realms/dynamic/*.realm.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const dynamic_realm_registry: Realm_entry[] = build_realm_registry(
  Object.keys(dynamic_realm_files)
    .sort()
    .map((path) => dynamic_realm_files[path]),
);

realm_log.log(
  `dynamic registry built — ${dynamic_realm_registry.length} realm(s): ${dynamic_realm_registry
    .map((realm) => realm.name)
    .join(", ")}`,
);

export const clouds_realm_tool_bundle: Tool_bundle = build_online_coupled_bundle(
  [...prose_realms, ...dynamic_realm_registry],
  gated_online_realm,
);
