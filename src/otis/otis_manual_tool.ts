import otis_manual_markdown from "../../documentation/Otis_Manual.md?raw";
import type { Text_tool_result } from "../anthropic/anthropic_client_seam";
import type { Tool } from "../anthropic/anthropic_types";
import type { Tool_bundle } from "./tool_composition";

export const read_otis_manual_tool_name = "read_otis_manual";

const no_tool_input = { type: "object", additionalProperties: false, properties: {}, required: [] } as const;

export const read_otis_manual_tool: Tool = {
  name: read_otis_manual_tool_name,
  description:
    "Read the manual for this app — the end-user manual the person can open for themselves. " +
    "Reach for it when the app itself is the question: a page, a control, a setting, where " +
    "something is stored, what happens when. It returns the whole manual as text, in English " +
    "whatever language you are speaking in. It is optional — reach for it only when the app is " +
    "what they are asking about — and the person sees nothing of it.",
  strict: true,
  input_schema: { ...no_tool_input },
};

export function evaluate_read_otis_manual(): Text_tool_result {
  return { text: otis_manual_markdown, is_error: false };
}

export const otis_manual_tool_bundle: Tool_bundle = {
  tools: [read_otis_manual_tool],
  dispatch: async () => evaluate_read_otis_manual(),
};
