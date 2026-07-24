import { call_model, extract_structured_output } from "../anthropic/call_model";
import { otis_model, type Otis_reasoning_effort } from "../anthropic/anthropic_models";
import type { Message } from "../anthropic/anthropic_types";
import { create_logger } from "../diagnostics/otis_log";

const ruse_generator_log = create_logger("ruse-generator");

export interface Ruse_source {
  title: string;
  url: string;
}

export interface Ruse_record {
  faulty_statement: string;
  altered_fact: string;
  sources: Ruse_source[];
}

export type Ruse_generator_outcome =
  | { status: "ok"; record: Ruse_record }
  | { status: "input_statement_faulty"; reason: string }
  | { status: "audit_delta_failed"; reason: string }
  | { status: "retries_exhausted" }
  | { status: "refused" };

// Mirrors run_otis_turn's injected Tool_turn_runner — unexported, only the shape matters to callers.
type Call_model_fn = typeof call_model;

// A step attempt's outcome: "ok", "semantic_failure", and "refused" all stop the retry loop
// immediately — re-asking the same input won't flip a truth verdict or a deterministic decline.
// Only "transient_failure" (malformed output, a non-final response, or call_model's own
// request_failed) is retried.
type Step_outcome<T> =
  | { kind: "ok"; value: T }
  | { kind: "semantic_failure"; reason: string }
  | { kind: "transient_failure"; reason: string }
  | { kind: "refused"; category?: string; explanation?: string };

const max_step_attempts = 3;

async function run_step_with_retries<T>(
  step_name: string,
  run_once: () => Promise<Step_outcome<T>>,
): Promise<Step_outcome<T>> {
  let last: Step_outcome<T> = { kind: "transient_failure", reason: "no attempt ran" };
  for (let attempt = 1; attempt <= max_step_attempts; attempt += 1) {
    last = await run_once();
    const detail = last.kind === "refused" ? { category: last.category, explanation: last.explanation } : undefined;
    ruse_generator_log.log(`${step_name} — attempt ${attempt}: ${last.kind}`, detail);
    if (last.kind !== "transient_failure") return last;
  }
  return last;
}

// audit_input — is correct_statement entirely true? Doubles as the sources harvest.

interface Audit_input_result {
  entirely_true: boolean;
  reason: string;
}

const audit_input_schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    entirely_true: { type: "boolean" },
    reason: { type: "string" },
  },
  required: ["entirely_true", "reason"],
};

const audit_input_effort: Otis_reasoning_effort = "high";
const audit_input_max_tokens = 2048;
const audit_input_instruction =
  "You are fact-checking one statement for an online audit. Use web search and fetch as needed to verify every claim in the statement is true, then report your verdict.";

function is_audit_input_result(value: unknown): value is Audit_input_result {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.entirely_true === "boolean" && typeof record.reason === "string";
}

async function attempt_audit_input(
  call: Call_model_fn,
  api_key: string,
  correct_statement: string,
): Promise<Step_outcome<{ sources: Ruse_source[] }>> {
  const outcome = await call(api_key, {
    model: otis_model,
    online: true,
    effort: audit_input_effort,
    max_tokens: audit_input_max_tokens,
    instruction: audit_input_instruction,
    context: correct_statement,
    output_format: { type: "json_schema", schema: audit_input_schema },
  });
  if (outcome.status === "request_failed") {
    return { kind: "transient_failure", reason: outcome.detail };
  }
  if (outcome.status === "refused") {
    return { kind: "refused", category: outcome.category, explanation: outcome.explanation };
  }
  const parsed = extract_structured_output(outcome.message);
  if (!is_audit_input_result(parsed)) {
    return { kind: "transient_failure", reason: "audit_input returned no parseable verdict" };
  }
  if (!parsed.entirely_true) {
    return { kind: "semantic_failure", reason: parsed.reason };
  }
  return { kind: "ok", value: { sources: harvest_sources(outcome.message) } };
}

function harvest_sources(message: Message): Ruse_source[] {
  const sources: Ruse_source[] = [];
  for (const block of message.content) {
    if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
      for (const result of block.content) {
        sources.push({ title: result.title, url: result.url });
      }
    } else if (block.type === "web_fetch_tool_result" && block.content.type === "web_fetch_result") {
      const { url, content } = block.content;
      sources.push({ title: content.title ?? url, url });
    }
  }
  const seen_urls = new Set<string>();
  return sources.filter((source) => {
    if (!source.url || seen_urls.has(source.url)) return false;
    seen_urls.add(source.url);
    return true;
  });
}

// manipulate — alter exactly one fact in correct_statement.

interface Manipulate_result {
  faulty_statement: string;
  altered_fact: string;
}

const manipulate_schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    faulty_statement: { type: "string" },
    altered_fact: { type: "string" },
  },
  required: ["faulty_statement", "altered_fact"],
};

const manipulate_effort: Otis_reasoning_effort = "high";
const manipulate_max_tokens = 1024;
const manipulate_instruction =
  "Rewrite the given true statement, altering exactly one fact so the result is almost — but not entirely — true. Keep every other detail unchanged; sentence restructuring is fine. Name the fact you altered.";

function is_manipulate_result(value: unknown): value is Manipulate_result {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.faulty_statement === "string" && typeof record.altered_fact === "string";
}

async function attempt_manipulate(
  call: Call_model_fn,
  api_key: string,
  correct_statement: string,
): Promise<Step_outcome<Manipulate_result>> {
  const outcome = await call(api_key, {
    model: otis_model,
    effort: manipulate_effort,
    max_tokens: manipulate_max_tokens,
    instruction: manipulate_instruction,
    context: correct_statement,
    output_format: { type: "json_schema", schema: manipulate_schema },
  });
  if (outcome.status === "request_failed") {
    return { kind: "transient_failure", reason: outcome.detail };
  }
  if (outcome.status === "refused") {
    return { kind: "refused", category: outcome.category, explanation: outcome.explanation };
  }
  const parsed = extract_structured_output(outcome.message);
  if (!is_manipulate_result(parsed)) {
    return { kind: "transient_failure", reason: "manipulate returned no parseable statement" };
  }
  return { kind: "ok", value: parsed };
}

// audit_delta — exactly the declared fact differs; the faulty version is false; no secondary
// inconsistencies.

interface Audit_delta_result {
  fact_differs_only: boolean;
  faulty_statement_is_false: boolean;
  no_secondary_inconsistencies: boolean;
  notes: string;
}

const audit_delta_schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    fact_differs_only: { type: "boolean" },
    faulty_statement_is_false: { type: "boolean" },
    no_secondary_inconsistencies: { type: "boolean" },
    notes: { type: "string" },
  },
  required: [
    "fact_differs_only",
    "faulty_statement_is_false",
    "no_secondary_inconsistencies",
    "notes",
  ],
};

const audit_delta_effort: Otis_reasoning_effort = "high";
const audit_delta_max_tokens = 2048;
const audit_delta_instruction =
  "You are auditing an altered statement against its true original for an online fact-check. Verify: exactly the declared fact differs between the two statements, the altered statement is actually false, and no other detail was accidentally changed. Use web search and fetch as needed.";

function is_audit_delta_result(value: unknown): value is Audit_delta_result {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.fact_differs_only === "boolean" &&
    typeof record.faulty_statement_is_false === "boolean" &&
    typeof record.no_secondary_inconsistencies === "boolean" &&
    typeof record.notes === "string"
  );
}

function audit_delta_context(
  correct_statement: string,
  faulty_statement: string,
  altered_fact: string,
): string {
  return [
    `Original true statement: ${correct_statement}`,
    `Altered statement: ${faulty_statement}`,
    `Declared altered fact: ${altered_fact}`,
  ].join("\n");
}

async function attempt_audit_delta(
  call: Call_model_fn,
  api_key: string,
  correct_statement: string,
  faulty_statement: string,
  altered_fact: string,
): Promise<Step_outcome<null>> {
  const outcome = await call(api_key, {
    model: otis_model,
    online: true,
    effort: audit_delta_effort,
    max_tokens: audit_delta_max_tokens,
    instruction: audit_delta_instruction,
    context: audit_delta_context(correct_statement, faulty_statement, altered_fact),
    output_format: { type: "json_schema", schema: audit_delta_schema },
  });
  if (outcome.status === "request_failed") {
    return { kind: "transient_failure", reason: outcome.detail };
  }
  if (outcome.status === "refused") {
    return { kind: "refused", category: outcome.category, explanation: outcome.explanation };
  }
  const parsed = extract_structured_output(outcome.message);
  if (!is_audit_delta_result(parsed)) {
    return { kind: "transient_failure", reason: "audit_delta returned no parseable verdict" };
  }
  if (!parsed.fact_differs_only || !parsed.faulty_statement_is_false || !parsed.no_secondary_inconsistencies) {
    return {
      kind: "semantic_failure",
      reason: parsed.notes || "The altered statement failed the delta audit.",
    };
  }
  return { kind: "ok", value: null };
}

// The flow — audit_input -> manipulate -> audit_delta -> Ruse_record.

// The two audits resolve a real verdict to a step-specific status; the technical kinds resolve the
// same way for every step. manipulate has no verdict of its own, so it maps its failures inline.
function step_failure(
  outcome: Exclude<Step_outcome<unknown>, { kind: "ok" }>,
  semantic_status: "input_statement_faulty" | "audit_delta_failed",
): Ruse_generator_outcome {
  switch (outcome.kind) {
    case "semantic_failure":
      return { status: semantic_status, reason: outcome.reason };
    case "refused":
      return { status: "refused" };
    case "transient_failure":
      return { status: "retries_exhausted" };
  }
}

export async function run_ruse_generator_flow(
  api_key: string,
  correct_statement: string,
  call: Call_model_fn = call_model,
): Promise<Ruse_generator_outcome> {
  const audit_input_outcome = await run_step_with_retries("audit_input", () =>
    attempt_audit_input(call, api_key, correct_statement),
  );
  if (audit_input_outcome.kind !== "ok") {
    return step_failure(audit_input_outcome, "input_statement_faulty");
  }

  const manipulate_outcome = await run_step_with_retries("manipulate", () =>
    attempt_manipulate(call, api_key, correct_statement),
  );
  if (manipulate_outcome.kind !== "ok") {
    // manipulate has no verdict of its own; only a technical exhaustion or a refusal reach here.
    return manipulate_outcome.kind === "refused"
      ? { status: "refused" }
      : { status: "retries_exhausted" };
  }
  const { faulty_statement, altered_fact } = manipulate_outcome.value;

  const audit_delta_outcome = await run_step_with_retries("audit_delta", () =>
    attempt_audit_delta(call, api_key, correct_statement, faulty_statement, altered_fact),
  );
  if (audit_delta_outcome.kind !== "ok") {
    return step_failure(audit_delta_outcome, "audit_delta_failed");
  }

  return {
    status: "ok",
    record: { faulty_statement, altered_fact, sources: audit_input_outcome.value.sources },
  };
}
