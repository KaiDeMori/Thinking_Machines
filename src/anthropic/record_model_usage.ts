import { cache_read_multiplier, weighted_cache_creation_tokens } from "./usage_analysis";
import type { Message } from "./anthropic_types";
import { append_usage_record, type Usage_record } from "../storage/usage_records_store";

// The caller-facing shape: what a seam entry function accepts from its caller. The round is not the caller's to supply — it is threaded in by the seam call site that already tracks it.
export interface Usage_context {
  purpose: string;
  conversation_id?: string;
}

// Records a response's usage verbatim and prints the one-line cache verdict. Guarded end to end — including the storage write — so a recording failure never affects the turn it observes. The returned promise settles when the record is stored, and never rejects.
export function record_model_usage(message: Message, usage_context: Usage_context & { round: number }): Promise<void> {
  try {
    const usage = message.usage;
    if (!usage) return Promise.resolve();

    const record: Usage_record = {
      recorded_at: new Date().toISOString(),
      purpose: usage_context.purpose,
      ...(usage_context.conversation_id ? { conversation_id: usage_context.conversation_id } : {}),
      round: usage_context.round,
      model: message.model,
      message_id: message.id,
      usage,
    };
    console.log(format_usage_line(record));

    return append_usage_record(record).catch((caught_error: unknown) => {
      console.warn("record_model_usage failed", caught_error);
    });
  } catch (caught_error) {
    console.warn("record_model_usage failed", caught_error);
    return Promise.resolve();
  }
}

function format_usage_line(record: Usage_record): string {
  const input_tokens = record.usage.input_tokens ?? 0;
  const output_tokens = record.usage.output_tokens ?? 0;
  const cache_read_tokens = record.usage.cache_read_input_tokens ?? 0;
  const cache_creation_tokens = record.usage.cache_creation_input_tokens ?? 0;

  // The counterfactual (uncached, billed at 1x) versus the actual bill (input x1, creation at its own TTL's rate, read x0.1) — see the plan's opening framing.
  const baseline = input_tokens + cache_read_tokens + cache_creation_tokens;
  const actual_equivalent =
    input_tokens + weighted_cache_creation_tokens(record.usage) + cache_read_tokens * cache_read_multiplier;
  const hit_rate = baseline === 0 ? 0 : cache_read_tokens / baseline;
  const delta = actual_equivalent - baseline;

  return [
    `[usage] ${record.purpose}`,
    record.conversation_id ? `conversation=${record.conversation_id}` : null,
    `round=${record.round}`,
    record.model,
    `in=${input_tokens} out=${output_tokens} cache_read=${cache_read_tokens} cache_creation=${cache_creation_tokens}`,
    `hit_rate=${(hit_rate * 100).toFixed(1)}%`,
    `Δinput=${delta >= 0 ? "+" : ""}${delta.toFixed(1)} token-equiv vs uncached`,
    cache_read_tokens === 0 ? "cold" : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}
