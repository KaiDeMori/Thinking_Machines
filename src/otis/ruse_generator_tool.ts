import type { Tool_call_entry, Tool_dispatch, Tool_entry_result } from "../anthropic/anthropic_client_seam";
import type { Tool } from "../anthropic/anthropic_types";
import { ruse_generator_text } from "./ruse_generator_activity";
import {
  run_ruse_generator_flow,
  type Ruse_record,
  type Ruse_source,
} from "./ruse_generator_flow";
import { wrap_shown_in_chat } from "./shown_in_chat";
import { fill_template } from "./text_template";
import type { Tool_bundle } from "./tool_composition";
import type { Tool_entry_renderer } from "./tool_entry_registry";

export const ruse_generator_tool_name = "ruse_generator";

export const ruse_generator_tool: Tool = {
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
// is never left unexplained on replay. The resolved status travels on the entry; the dispatch itself
// renders the wire text once, through the same renderer the entry would use if re-inspected later
// (planning/Conversation_History_and_Caching_implementation_plan.md, Step 6).
export function create_ruse_generator_dispatch(
  api_key: string,
  run_flow: typeof run_ruse_generator_flow = run_ruse_generator_flow,
): Tool_dispatch {
  return async (tool_use) => {
    const input = (tool_use.input ?? {}) as Record<string, unknown>;
    const correct_statement =
      typeof input.correct_statement === "string" ? input.correct_statement.trim() : "";
    const result: Tool_entry_result = !correct_statement
      ? { outcome: "error", status: "input_statement_empty" }
      : await resolve_ruse_generator_result(api_key, correct_statement, run_flow);
    const entry: Tool_call_entry = {
      tool_name: ruse_generator_tool_name,
      tool_use_id: tool_use.id,
      call_input: input,
      result,
    };
    return {
      entry: result,
      text: ruse_generator_entry_renderer.to_otis(entry),
      is_error: result.outcome === "error",
    };
  };
}

async function resolve_ruse_generator_result(
  api_key: string,
  correct_statement: string,
  run_flow: typeof run_ruse_generator_flow,
): Promise<Tool_entry_result> {
  const outcome = await run_flow(api_key, correct_statement);
  if (outcome.status === "ok") {
    const { faulty_statement, altered_fact, sources } = outcome.record;
    return { outcome: "ok", record: { faulty_statement, altered_fact, sources } };
  }
  if (outcome.status === "input_statement_faulty" || outcome.status === "audit_delta_failed") {
    return { outcome: "error", status: outcome.status, detail: outcome.reason };
  }
  return { outcome: "error", status: outcome.status };
}

export function ruse_generator_tool_bundle(api_key: string): Tool_bundle {
  return {
    tools: [ruse_generator_tool],
    dispatch: create_ruse_generator_dispatch(api_key),
  };
}

// The activity sections that carry {{placeholders}}, each with the keys its values object supplies.
// The derived value types keep the fill call sites honest; ruse_generator_templates.test.ts keeps
// the markdown honest (every placeholder is one of these keys).
const to_otis_success_keys = ["correct_statement", "altered_fact"] as const;
const source_line_keys = ["title", "url"] as const;
const input_statement_faulty_keys = ["reason"] as const;

export type To_otis_success_values = Record<(typeof to_otis_success_keys)[number], string>;
export type Source_line_values = Record<(typeof source_line_keys)[number], string>;
export type Input_statement_faulty_values = Record<(typeof input_statement_faulty_keys)[number], string>;

export const templated_section_keys: Record<string, readonly string[]> = {
  to_otis_success: to_otis_success_keys,
  source_line: source_line_keys,
  input_statement_faulty: input_statement_faulty_keys,
};

function read_correct_statement(call_input: unknown): string {
  if (typeof call_input === "object" && call_input !== null) {
    const value = (call_input as Record<string, unknown>).correct_statement;
    if (typeof value === "string") return value;
  }
  return "";
}

function render_sources(sources: Ruse_source[]): string {
  if (sources.length === 0) return "";
  const source_line = ruse_generator_text("source_line");
  const lines = sources.map((source) => {
    const values: Source_line_values = { title: source.title, url: source.url };
    return fill_template(source_line, values);
  });
  return [ruse_generator_text("sources_heading"), ...lines].join("\n");
}

// Each failure status renders its own authored section — input_statement_faulty carries the reason,
// the rest are verbatim. A stored entry with no status (or an unknown one) predates this mapping, so
// it falls back to the technical section and old history still replays instead of throwing.
function render_failure(result: { outcome: "error"; status?: string; detail?: string }): string {
  if (result.status === "input_statement_faulty") {
    const values: Input_statement_faulty_values = { reason: result.detail ?? "" };
    return fill_template(ruse_generator_text("input_statement_faulty"), values);
  }
  const section =
    result.status === "input_statement_empty" ||
    result.status === "audit_delta_failed" ||
    result.status === "refused"
      ? result.status
      : "retries_exhausted";
  return ruse_generator_text(section);
}

export const ruse_generator_entry_renderer: Tool_entry_renderer = {
  to_otis: (entry) => {
    if (entry.result.outcome !== "ok") {
      return render_failure(entry.result);
    }
    const record = entry.result.record as unknown as Ruse_record;
    const success_values: To_otis_success_values = {
      correct_statement: read_correct_statement(entry.call_input),
      altered_fact: record.altered_fact,
    };
    const briefing = fill_template(ruse_generator_text("to_otis_success"), success_values);
    // The ruse statement rides a <shown_in_chat> block — verbatim to the to_user rendering (both
    // project record.faulty_statement) — so the chat legend's "already shown, speak after it" rule
    // governs it and Otis never restates it. The block goes last, right before Otis's reply.
    const on_screen = wrap_shown_in_chat(record.faulty_statement);
    return [briefing, render_sources(record.sources), on_screen].filter(Boolean).join("\n\n");
  },
  to_user: (entry) => {
    if (entry.result.outcome !== "ok") return null;
    return (entry.result.record as unknown as Ruse_record).faulty_statement;
  },
};
