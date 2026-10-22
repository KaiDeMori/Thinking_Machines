import type { Tool_call_entry, Tool_dispatch, Tool_entry_result } from "../anthropic/anthropic_client_seam";
import type { Online_model_id } from "../anthropic/anthropic_models";
import type { Tool } from "../anthropic/anthropic_types";
import { ruse_generator_sections, ruse_generator_text } from "./ruse_generator_activity";
import {
  run_ruse_generator_flow,
  type Ruse_record,
  type Ruse_source,
} from "./ruse_generator_flow";
import { wrap_on_screen } from "./on_screen";
import { assert_template_keys, fill_template } from "./text_template";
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

// Every outcome resolves to an entry rendered once through the shared renderer, so a live call and its replay render identically and Otis's revise-and-re-call stays explained.
export function create_ruse_generator_dispatch(
  api_key: string,
  model: Online_model_id,
  run_flow: typeof run_ruse_generator_flow = run_ruse_generator_flow,
): Tool_dispatch {
  return async (tool_use) => {
    const input = (tool_use.input ?? {}) as Record<string, unknown>;
    const correct_statement =
      typeof input.correct_statement === "string" ? input.correct_statement.trim() : "";
    const result: Tool_entry_result = !correct_statement
      ? { outcome: "error", status: "input_statement_empty", detail: ruse_generator_text("input_statement_empty") }
      : await resolve_ruse_generator_result(api_key, model, correct_statement, run_flow);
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
  model: Online_model_id,
  correct_statement: string,
  run_flow: typeof run_ruse_generator_flow,
): Promise<Tool_entry_result> {
  const outcome = await run_flow(api_key, model, correct_statement);
  switch (outcome.status) {
    case "ok": {
      const { faulty_statement, altered_fact, sources } = outcome.record;
      return { outcome: "ok", record: { faulty_statement, altered_fact, sources } };
    }
    case "input_statement_faulty": {
      const values: Input_statement_faulty_values = { reason: outcome.reason };
      return {
        outcome: "error",
        status: outcome.status,
        detail: fill_template(ruse_generator_text("input_statement_faulty"), values),
      };
    }
    case "audit_delta_failed": {
      const values: Audit_delta_failed_values = { reason: outcome.reason };
      return {
        outcome: "error",
        status: outcome.status,
        detail: fill_template(ruse_generator_text("audit_delta_failed"), values),
      };
    }
    case "refused":
    case "retries_exhausted":
      return { outcome: "error", status: outcome.status, detail: ruse_generator_text(outcome.status) };
  }
}

export function ruse_generator_tool_bundle(api_key: string, model: Online_model_id): Tool_bundle {
  return {
    tools: [ruse_generator_tool],
    dispatch: create_ruse_generator_dispatch(api_key, model),
  };
}

// Each array enumerates the {{placeholders}} an activity section's template expects, and the derived value types keep fill_template call sites honest to those keys.
const to_otis_success_keys = ["correct_statement", "altered_fact"] as const;
const source_line_keys = ["title", "url"] as const;
const input_statement_faulty_keys = ["reason"] as const;
const audit_delta_failed_keys = ["reason"] as const;

export type To_otis_success_values = Record<(typeof to_otis_success_keys)[number], string>;
export type Source_line_values = Record<(typeof source_line_keys)[number], string>;
export type Input_statement_faulty_values = Record<(typeof input_statement_faulty_keys)[number], string>;
export type Audit_delta_failed_values = Record<(typeof audit_delta_failed_keys)[number], string>;

export const templated_section_keys: Record<string, readonly string[]> = {
  to_otis_success: to_otis_success_keys,
  source_line: source_line_keys,
  input_statement_faulty: input_statement_faulty_keys,
  audit_delta_failed: audit_delta_failed_keys,
};

assert_template_keys(ruse_generator_sections(), templated_section_keys, "otis/activities/ruse_generator.activity.md");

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

export const ruse_generator_entry_renderer: Tool_entry_renderer = {
  to_otis: (entry) => {
    if (entry.result.outcome !== "ok") return entry.result.detail;
    const record = entry.result.record as unknown as Ruse_record;
    const success_values: To_otis_success_values = {
      correct_statement: read_correct_statement(entry.call_input),
      altered_fact: record.altered_fact,
    };
    const briefing = fill_template(ruse_generator_text("to_otis_success"), success_values);
    // The ruse statement rides an <on_screen> block — matching the to_person rendering verbatim, since both render record.faulty_statement — so the chat legend's already-shown rule governs it and Otis never restates it.
    const on_screen = wrap_on_screen(record.faulty_statement);
    return [briefing, render_sources(record.sources), on_screen].filter(Boolean).join("\n\n");
  },
  to_person: (entry) => {
    if (entry.result.outcome !== "ok") return null;
    return (entry.result.record as unknown as Ruse_record).faulty_statement;
  },
};
