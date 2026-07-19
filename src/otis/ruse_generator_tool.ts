import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_dispatch } from "../anthropic/anthropic_client_seam";
import { ruse_generator_text } from "./ruse_generator_activity";
import {
  run_ruse_generator_flow,
  type Ruse_record,
  type Ruse_source,
} from "./ruse_generator_flow";
import type { Tool_bundle } from "./tool_composition";
import type { Tool_entry_renderer } from "./tool_entry_registry";

export const ruse_generator_tool_name = "ruse_generator";

export const ruse_generator_tool: Anthropic.Tool = {
  name: ruse_generator_tool_name,
  description: ruse_generator_text("tool_description"),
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
      return { entry: { outcome: "error", detail: ruse_generator_text("missing_input") } };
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

// Fills each {name} placeholder from the values map in a single pass, leaving unknown placeholders
// untouched and never re-scanning substituted text.
function fill_template(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
}

function render_sources(sources: Ruse_source[]): string {
  if (sources.length === 0) return "";
  const source_line = ruse_generator_text("source_line");
  const rendered = sources.map((source) =>
    fill_template(source_line, { title: source.title, url: source.url }),
  );
  return [ruse_generator_text("sources_heading"), ...rendered].join("\n");
}

export const ruse_generator_entry_renderer: Tool_entry_renderer = {
  to_otis: (entry) => {
    if (entry.result.outcome === "error") {
      return fill_template(ruse_generator_text("to_otis_failure"), { reason: entry.result.detail });
    }
    const record = entry.result.record as unknown as Ruse_record;
    return fill_template(ruse_generator_text("to_otis_success"), {
      correct_statement: read_correct_statement(entry.call_input),
      faulty_statement: record.faulty_statement,
      altered_fact: record.altered_fact,
      sources: render_sources(record.sources),
      ruse_instructions: ruse_generator_text("ruse_instructions"),
    })
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  },
  to_user: (entry) => {
    if (entry.result.outcome === "error") return null;
    return (entry.result.record as unknown as Ruse_record).faulty_statement;
  },
};
