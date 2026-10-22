import type { Text_tool_result } from "../anthropic/anthropic_client_seam";
import { enable_online_mode, web_search_native_tool, type Online_model_id } from "../anthropic/anthropic_models";
import type { Tool, Tool_use_block } from "../anthropic/anthropic_types";
import { create_logger } from "../diagnostics/otis_log";
import type { Tool_bundle } from "./tool_composition";
import { web_fetch_tool_bundle, web_fetch_tool_name } from "./web_fetch_tool";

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

export function build_read_realm_tool(registry: Realm_entry[]): Tool {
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
  tool_use: Tool_use_block,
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

// Every realm file directly in otis/realms/ is gathered and sorted by path at build time, so a new `<name>.realm.md` needs no registration here.
// The glob is flat and does not recurse, so a realm kept in a subfolder is silently excluded.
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

export const read_realm_tool: Tool = build_read_realm_tool(realm_registry);

export function build_realm_tool_bundle(registry: Realm_entry[]): Tool_bundle {
  return {
    tools: [build_read_realm_tool(registry)],
    dispatch: async (tool_use) => evaluate_read_realm(registry, tool_use),
  };
}

// The online realm's prose is only meaningful paired with its tools, the native web_search and the custom web_fetch, so they always compose as a single unit.
const online_realm_name = "online";

export function split_online_realm(
  registry: Realm_entry[],
): { prose_realms: Realm_entry[]; online_realm: Realm_entry | undefined } {
  return {
    prose_realms: registry.filter((realm) => realm.name !== online_realm_name),
    online_realm: registry.find((realm) => realm.name === online_realm_name),
  };
}

// With the online realm, one bundle holds read_realm, the native web_search, and the custom web_fetch of web_fetch_tool_bundle, whose fetch request runs with the turn's API key and on the conversation's model; its dispatch serves read_realm and web_fetch, and hands web_fetch the conversation so far for the URL guard. Without it, the bundle is the prose realms' alone.
export function build_online_coupled_bundle(
  prose_realms: Realm_entry[],
  online_realm: Realm_entry | undefined,
  api_key: string,
  model: Online_model_id,
): Tool_bundle {
  if (!online_realm) return build_realm_tool_bundle(prose_realms);
  const registry = [...prose_realms, online_realm];
  const fetch_bundle = web_fetch_tool_bundle(api_key, model);
  return {
    tools: [build_read_realm_tool(registry), web_search_native_tool, ...fetch_bundle.tools],
    dispatch: async (tool_use, conversation_so_far) =>
      tool_use.name === web_fetch_tool_name
        ? fetch_bundle.dispatch(tool_use, conversation_so_far)
        : evaluate_read_realm(registry, tool_use),
  };
}

const { prose_realms, online_realm } = split_online_realm(realm_registry);

// Whether the conversation turn couples the online realm with its tools: enable_online_mode is on and the online realm is registered. The conversation turn's realm bundle carries the online realm while it holds, and the web_page kind of flow_stream fetches only while it holds (flow_streaming_tools.ts).
export function online_realm_is_coupled(): boolean {
  return enable_online_mode && online_realm !== undefined;
}

const gated_online_realm = online_realm_is_coupled() ? online_realm : undefined;

realm_log.log(
  `online coupling — enabled=${enable_online_mode} present=${online_realm !== undefined} composed=${gated_online_realm !== undefined}`,
);

// The meeting turn's realm bundle: every realm except the online realm, so a meeting carries no online tool.
export const realm_tool_bundle: Tool_bundle = build_realm_tool_bundle(prose_realms);

// The conversation turn's realm bundle, built per turn for the turn's API key and the conversation's model: every realm, with the online realm and its tools while enable_online_mode is on.
export function online_coupled_realm_tool_bundle(api_key: string, model: Online_model_id): Tool_bundle {
  return build_online_coupled_bundle(prose_realms, gated_online_realm, api_key, model);
}
