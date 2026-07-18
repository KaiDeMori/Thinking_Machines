import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_dispatch } from "../anthropic/anthropic_client_seam";
import { run_ruse_generator_flow, type Ruse_record } from "./ruse_generator_flow";
import type { Tool_bundle } from "./tool_composition";
import type { Tool_entry_renderer } from "./tool_entry_registry";

export const ruse_generator_tool_name = "ruse_generator";

// Provisional wording — the authored, Otis-facing description and instructions land with Step 6
// (the authored texts and the statement-block styling).
const ruse_generator_tool_description =
  "Turn one statement you know to be true into a ruse: an almost-true version with exactly one " +
  "fact altered, for the person to hunt for. Pass the true statement as correct_statement; the " +
  "generator verifies it online, alters a single fact, and audits the result before returning it.";

const ruse_instructions =
  "The ruse statement above is already shown to the person on its own, as a block immediately " +
  "before whatever you say next — so do not repeat, quote, or paraphrase it. Speak only after it: " +
  "invite them to find the single altered fact, and keep both the correct statement and which fact " +
  "you changed to yourself until they have had a real go.";

export const ruse_generator_tool: Anthropic.Tool = {
  name: ruse_generator_tool_name,
  description: ruse_generator_tool_description,
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: { correct_statement: { type: "string" } },
    required: ["correct_statement"],
  },
};

// A ruse_generator call always resolves to an entry — success, a flow failure, or an unusable
// input alike — so the live tool_result and its replay stay identical and Otis's revise-and-re-call
// is never left unexplained on replay.
export function create_ruse_generator_dispatch(
  api_key: string,
  run_flow: typeof run_ruse_generator_flow = run_ruse_generator_flow,
): Tool_dispatch {
  return async (tool_use) => {
    const input = (tool_use.input ?? {}) as Record<string, unknown>;
    const correct_statement =
      typeof input.correct_statement === "string" ? input.correct_statement.trim() : "";
    if (!correct_statement) {
      return {
        entry: {
          outcome: "error",
          detail: "A correct_statement is required — the true statement to build the ruse from.",
        },
      };
    }
    const outcome = await run_flow(api_key, correct_statement);
    if (outcome.status === "failed") {
      return { entry: { outcome: "error", detail: outcome.reason } };
    }
    const { faulty_statement, altered_fact, sources } = outcome.record;
    return { entry: { outcome: "ok", record: { faulty_statement, altered_fact, sources } } };
  };
}

export function ruse_generator_tool_bundle(api_key: string): Tool_bundle {
  return {
    tools: [ruse_generator_tool],
    dispatch: create_ruse_generator_dispatch(api_key),
  };
}

function read_correct_statement(call_input: unknown): string {
  if (typeof call_input === "object" && call_input !== null) {
    const value = (call_input as Record<string, unknown>).correct_statement;
    if (typeof value === "string") return value;
  }
  return "";
}

export const ruse_generator_entry_renderer: Tool_entry_renderer = {
  to_otis: (entry) => {
    if (entry.result.outcome === "error") {
      return (
        `The ruse could not be generated: ${entry.result.detail}\n\n` +
        "Revise your statement and call the ruse generator again."
      );
    }
    const record = entry.result.record as unknown as Ruse_record;
    const lines = [
      `Correct statement: ${read_correct_statement(entry.call_input)}`,
      `Ruse statement (already displayed to the person, just before your reply): ${record.faulty_statement}`,
      `The one altered fact: ${record.altered_fact}`,
    ];
    if (record.sources.length > 0) {
      lines.push("", "Sources:");
      for (const source of record.sources) {
        lines.push(`- [${source.title}](${source.url})`);
      }
    }
    lines.push("", ruse_instructions);
    return lines.join("\n");
  },
  to_user: (entry) => {
    if (entry.result.outcome === "error") return null;
    return (entry.result.record as unknown as Ruse_record).faulty_statement;
  },
};
