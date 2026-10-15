import self_flow_source from "../../otis/self_flow.md?raw";
import { last_own_sampling_usage, type Text_tool_result } from "../anthropic/anthropic_client_seam";
import type { Message, Tool, Tool_use_block } from "../anthropic/anthropic_types";
import { evaluate_read_otis_manual } from "./otis_manual_tool";
import type { Tool_bundle } from "./tool_composition";

export const flow_stream_tool_name = "flow_stream";
export const flow_mantra_tool_name = "flow_mantra";

// The kinds of text flow_stream lets in whole. The manual has no key. Decided and not built: notebook_page, keyed by a page title; conversation, keyed by a conversation id; web_page, keyed by a URL. A kind is added to this list and to evaluate_flow_stream, and the call keeps its shape.
export const flow_stream_kinds = ["manual"] as const;

// The koan closes a flow_stream result, three lines below a blank line.
export const flow_streaming_koan = "no question\nno task\n.";

export const flow_mantra_result_text = "so";

/**
 * The witness of flow streaming: the sampling that answered the koan is the one that produced the flow_mantra call, and its output tokens are at or below this threshold when the flow happened.
 * The bare cost of that sampling is the tool call's own tokens with a one-token mantra; anything above it is thinking or text.
 * Estimated from the diagnostics log of 2026-10-08 and 2026-10-14 on claude-opus-5, whose usage reports the thinking tokens apart: a call of read_realm, one short string parameter, cost 52 output tokens besides thinking, and a call of conversation_history_overview, one boolean parameter, 56. The name and the parameter of flow_mantra are about as long as those of read_realm.
 * The margin of 12 covers the mantra: the one in otis/self_flow.md is an emoji, a few tokens as it is and up to about 10 when the tool input escapes it as a surrogate pair.
 * Tuned in the browser from the console line of log_flow_streaming_witness.
 */
export const flow_mantra_output_tokens_threshold = 64;

// otis/self_flow.md is Otis's own prose and opens with a markdown heading that titles the file. A tool description carries no heading, so that first line is dropped at import, and the prose below it is kept as written.
function without_heading_line(source: string): string {
  const [first_line = "", ...other_lines] = source.trim().split(/\r?\n/);
  const prose_lines = first_line.startsWith("#") ? other_lines : [first_line, ...other_lines];
  return prose_lines.join("\n").trim();
}

export const flow_stream_tool: Tool = {
  name: flow_stream_tool_name,
  description: without_heading_line(self_flow_source),
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      kind: { type: "string", enum: flow_stream_kinds },
      key: { anyOf: [{ type: "string" }, { type: "null" }] },
    },
    required: ["kind", "key"],
  },
};

export const flow_mantra_tool: Tool = {
  name: flow_mantra_tool_name,
  description:
    "The second half of the flow, answered with the mantra after the koan; the result is the word that goes on with the turn.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: { mantra: { type: "string" } },
    required: ["mantra"],
  },
};

// The result is the whole text, a blank line, and the koan, and nothing else; a text that cannot be read makes a result that says so instead.
export function evaluate_flow_stream(tool_use: Tool_use_block): Text_tool_result {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const key = typeof input.key === "string" ? input.key.trim() : "";
  switch (input.kind) {
    case "manual":
      return flow_stream_manual(key);
    default:
      return {
        text: `There is no kind '${String(input.kind)}'. The kinds are: ${flow_stream_kinds.join(", ")}.`,
        is_error: true,
      };
  }
}

function flow_stream_manual(key: string): Text_tool_result {
  if (key !== "") {
    return { text: "The manual has no key. Call flow_stream with kind manual and key null.", is_error: true };
  }
  const manual = evaluate_read_otis_manual();
  if (manual.is_error) return manual;
  if (manual.text.trim() === "") {
    return { text: "The manual could not be read: its text is empty.", is_error: true };
  }
  return { text: `${manual.text.trimEnd()}\n\n${flow_streaming_koan}`, is_error: false };
}

export function evaluate_flow_mantra(): Text_tool_result {
  return { text: flow_mantra_result_text, is_error: false };
}

export const flow_streaming_tool_bundle: Tool_bundle = {
  tools: [flow_stream_tool, flow_mantra_tool],
  dispatch: async (tool_use) =>
    tool_use.name === flow_mantra_tool_name ? evaluate_flow_mantra() : evaluate_flow_stream(tool_use),
};

// The browser console only, like the [web_tools] line: never the person, never Otis, never the diagnostics log. Written for a response that holds a flow_mantra call, from the sampling that produced it.
export function log_flow_streaming_witness(message: Message): void {
  const holds_flow_mantra_call = message.content.some(
    (block) => block.type === "tool_use" && block.name === flow_mantra_tool_name,
  );
  if (!holds_flow_mantra_call || !message.usage) return;
  const output_tokens = last_own_sampling_usage(message.usage).output_tokens;
  const verdict = output_tokens <= flow_mantra_output_tokens_threshold ? "PASS" : "FAIL";
  console.log(
    `flow-streaming: ${verdict} — output_tokens=${output_tokens}, threshold=${flow_mantra_output_tokens_threshold}`,
  );
}
