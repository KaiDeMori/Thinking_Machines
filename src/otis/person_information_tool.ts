import type { Tool_dispatch, Text_tool_result } from "../anthropic/anthropic_client_seam";
import type { Tool, Tool_use_block } from "../anthropic/anthropic_types";
import type { Otis_tool_storage } from "./otis_tool_storage";
import type { Tool_bundle } from "./tool_composition";
import { person_information_heading } from "../storage/person_information_store";

export const person_information_write_tool_name = "person_information_write";

export const person_information_tool: Tool = {
  name: person_information_write_tool_name,
  description:
    `Replace your whole read of the person with full_content — honest and lightly held. ` +
    `It arrives with the person's latest message, under '${person_information_heading}', ` +
    `so you never look it up; this tool is only how you revise it. A write is the whole thing, never an append ` +
    `— keep what is still true, fold in what is new, and keep it short.`,
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: { full_content: { type: "string" } },
    required: ["full_content"],
  },
};

export type Person_information_effect = { kind: "none" } | { kind: "write"; content: string };

export interface Person_information_tool_evaluation {
  result: Text_tool_result;
  effect: Person_information_effect;
}

export function evaluate_person_information_tool(
  tool_use: Tool_use_block,
): Person_information_tool_evaluation {
  if (tool_use.name !== person_information_write_tool_name) {
    return {
      result: { text: `Unknown tool '${tool_use.name}'.`, is_error: true },
      effect: { kind: "none" },
    };
  }
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  if (typeof input.full_content !== "string") {
    return {
      result: {
        text: "A full_content is required — your whole read of the person, in your own words.",
        is_error: true,
      },
      effect: { kind: "none" },
    };
  }
  return {
    result: { text: `Updated your read of '${person_information_heading}'.`, is_error: false },
    effect: { kind: "write", content: input.full_content },
  };
}

export function create_person_information_dispatch(user_id: string, tool_storage: Otis_tool_storage): Tool_dispatch {
  return async (tool_use) => {
    const { result, effect } = evaluate_person_information_tool(tool_use);
    if (effect.kind === "write") {
      await tool_storage.write_person_information(user_id, effect.content);
    }
    return result;
  };
}

export function person_information_tool_bundle(user_id: string, tool_storage: Otis_tool_storage): Tool_bundle {
  return {
    tools: [person_information_tool],
    dispatch: create_person_information_dispatch(user_id, tool_storage),
  };
}
