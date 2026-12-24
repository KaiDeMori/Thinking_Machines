import type { Usage } from "./anthropic_types";
import type { Usage_record } from "../storage/usage_records_store";

// A cache read is billed at a tenth of the input rate on most models, and cheaper on the newest (the price table below carries each model's own read price); the token-equivalent of the console line uses this one. A cache write's rate depends on its own TTL — the response's cache_creation breakdown says how many of a record's write tokens went to each bucket; see weighted_cache_creation_tokens, below.
export const cache_read_multiplier = 0.1;
export const cache_creation_1h_multiplier = 2.0;
export const cache_creation_5m_multiplier = 1.25;

// The breakdown is the source of truth for which multiplier applies; a record with no breakdown at all (cache_creation absent) falls back to treating its whole flat cache_creation_input_tokens as a 1h write — every request this app has ever sent fixes that TTL, so this is exact today and only a fallback once the TTL becomes configurable.
export function weighted_cache_creation_tokens(usage: Usage): number {
  if (usage.cache_creation) {
    return (
      (usage.cache_creation.ephemeral_1h_input_tokens ?? 0) * cache_creation_1h_multiplier +
      (usage.cache_creation.ephemeral_5m_input_tokens ?? 0) * cache_creation_5m_multiplier
    );
  }
  return (usage.cache_creation_input_tokens ?? 0) * cache_creation_1h_multiplier;
}

interface Model_price {
  input_usd_per_million: number;
  output_usd_per_million: number;
  // A cache read's price, which the pricing page states per model, since its share of the input price differs between versions.
  cache_read_usd_per_million: number;
}

// USD per million tokens, from the pricing page as read on 2026-12-24, matched against a record's model id by prefix — the same convention anthropic_models.ts uses for catalog lookups. The longer id stands before the shorter one it begins with. Updated by hand as pricing changes; this table is the only place that happens.
const model_prices: Record<string, Model_price> = {
  "claude-fable-5-2": { input_usd_per_million: 8, output_usd_per_million: 40, cache_read_usd_per_million: 0.2 },
  "claude-fable-5-1": { input_usd_per_million: 10, output_usd_per_million: 50, cache_read_usd_per_million: 0.25 },
  "claude-opus-5-6": { input_usd_per_million: 4, output_usd_per_million: 20, cache_read_usd_per_million: 0.2 },
  "claude-opus-5-5": { input_usd_per_million: 4, output_usd_per_million: 20, cache_read_usd_per_million: 0.2 },
  "claude-opus-5": { input_usd_per_million: 5, output_usd_per_million: 25, cache_read_usd_per_million: 0.5 },
  "claude-sonnet-5-6": { input_usd_per_million: 2, output_usd_per_million: 10, cache_read_usd_per_million: 0.1 },
  "claude-sonnet-5-5": { input_usd_per_million: 2, output_usd_per_million: 10, cache_read_usd_per_million: 0.1 },
  "claude-sonnet-5": { input_usd_per_million: 2, output_usd_per_million: 10, cache_read_usd_per_million: 0.2 },
  "claude-haiku-4-5": { input_usd_per_million: 1, output_usd_per_million: 5, cache_read_usd_per_million: 0.1 },
};

function find_model_price(model: string): Model_price | null {
  const matched_id = Object.keys(model_prices).find((id) => model.startsWith(id));
  return matched_id ? model_prices[matched_id] : null;
}

interface Usage_token_counts {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_creation_tokens: number;
}

function token_counts_of(record: Usage_record): Usage_token_counts {
  return {
    input_tokens: record.usage.input_tokens ?? 0,
    output_tokens: record.usage.output_tokens ?? 0,
    cache_read_tokens: record.usage.cache_read_input_tokens ?? 0,
    cache_creation_tokens: record.usage.cache_creation_input_tokens ?? 0,
  };
}

// The input-side counterfactual (baseline) and the input-side actual bill, kept apart from output cost: output is identical either way and excluded from the caching verdict, per the plan this implements.
export type Record_cost =
  | { priced: false }
  | { priced: true; actual_input_usd: number; baseline_input_usd: number; output_usd: number };

export function compute_record_cost(record: Usage_record): Record_cost {
  const price = find_model_price(record.model);
  if (!price) return { priced: false };

  const counts = token_counts_of(record);
  const input_rate = price.input_usd_per_million / 1_000_000;
  const cache_read_rate = price.cache_read_usd_per_million / 1_000_000;
  return {
    priced: true,
    actual_input_usd:
      (counts.input_tokens + weighted_cache_creation_tokens(record.usage)) * input_rate +
      counts.cache_read_tokens * cache_read_rate,
    baseline_input_usd:
      (counts.input_tokens + counts.cache_read_tokens + counts.cache_creation_tokens) * input_rate,
    output_usd: counts.output_tokens * (price.output_usd_per_million / 1_000_000),
  };
}

export interface Usage_aggregate {
  request_count: number;
  unpriced_request_count: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_creation_tokens: number;
  hit_rate: number;
  actual_input_usd: number;
  baseline_input_usd: number;
  savings_percentage: number;
  total_usd: number;
}

export function aggregate_usage_records(records: Usage_record[]): Usage_aggregate {
  let input_tokens = 0;
  let output_tokens = 0;
  let cache_read_tokens = 0;
  let cache_creation_tokens = 0;
  let unpriced_request_count = 0;
  let actual_input_usd = 0;
  let baseline_input_usd = 0;
  let total_usd = 0;

  for (const record of records) {
    const counts = token_counts_of(record);
    input_tokens += counts.input_tokens;
    output_tokens += counts.output_tokens;
    cache_read_tokens += counts.cache_read_tokens;
    cache_creation_tokens += counts.cache_creation_tokens;

    const cost = compute_record_cost(record);
    if (!cost.priced) {
      unpriced_request_count += 1;
      continue;
    }
    actual_input_usd += cost.actual_input_usd;
    baseline_input_usd += cost.baseline_input_usd;
    total_usd += cost.actual_input_usd + cost.output_usd;
  }

  const cache_denominator = input_tokens + cache_read_tokens + cache_creation_tokens;
  const hit_rate = cache_denominator === 0 ? 0 : cache_read_tokens / cache_denominator;
  const savings_percentage =
    baseline_input_usd === 0 ? 0 : ((baseline_input_usd - actual_input_usd) / baseline_input_usd) * 100;

  return {
    request_count: records.length,
    unpriced_request_count,
    input_tokens,
    output_tokens,
    cache_read_tokens,
    cache_creation_tokens,
    hit_rate,
    actual_input_usd,
    baseline_input_usd,
    savings_percentage,
    total_usd,
  };
}

export interface Usage_report {
  overall: Usage_aggregate;
  by_conversation: Record<string, Usage_aggregate>;
}

export function build_usage_report(records: Usage_record[]): Usage_report {
  const conversation_ids = [
    ...new Set(records.flatMap((record) => (record.conversation_id ? [record.conversation_id] : []))),
  ];
  const by_conversation: Record<string, Usage_aggregate> = {};
  for (const conversation_id of conversation_ids) {
    by_conversation[conversation_id] = aggregate_usage_records(
      records.filter((record) => record.conversation_id === conversation_id),
    );
  }
  return { overall: aggregate_usage_records(records), by_conversation };
}
