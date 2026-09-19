import { describe, it, expect } from "vitest";

import {
  aggregate_usage_records,
  build_usage_report,
  compute_record_cost,
  weighted_cache_creation_tokens,
} from "@src/anthropic/usage_analysis";
import type { Usage } from "@src/anthropic/anthropic_types";
import type { Usage_record } from "@src/storage/usage_records_store";

function usage_record(
  overrides: Partial<Omit<Usage_record, "usage">> & { usage: Partial<Usage> },
): Usage_record {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "conversation_turn",
    round: 0,
    model: "claude-sonnet-5",
    message_id: "msg_1",
    ...overrides,
    usage: {
      input_tokens: 0,
      output_tokens: 0,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 0,
      ...overrides.usage,
    } as Usage,
  };
}

describe("compute_record_cost", () => {
  it("prices the input side at 1x for fresh input, 2x for a 1h cache write, 0.1x for a cache read, output at the output rate", () => {
    const record = usage_record({
      model: "claude-sonnet-5",
      usage: { input_tokens: 1000, cache_read_input_tokens: 8000, cache_creation_input_tokens: 2000, output_tokens: 500 },
    });
    const cost = compute_record_cost(record);
    expect(cost.priced).toBe(true);
    if (!cost.priced) throw new Error("unreachable");
    // (1000*1 + 2000*2 + 8000*0.1) tokens billed at $2/million
    expect(cost.actual_input_usd).toBeCloseTo((1000 + 4000 + 800) * (2 / 1_000_000), 10);
    // (1000 + 8000 + 2000) tokens at $2/million — the uncached counterfactual
    expect(cost.baseline_input_usd).toBeCloseTo(11000 * (2 / 1_000_000), 10);
    expect(cost.output_usd).toBeCloseTo(500 * (10 / 1_000_000), 10);
  });

  it("matches a model id by prefix, the same convention the model catalog uses", () => {
    const record = usage_record({
      model: "claude-haiku-4-5-20251001",
      usage: { input_tokens: 1_000_000, output_tokens: 1_000_000 },
    });
    const cost = compute_record_cost(record);
    expect(cost.priced).toBe(true);
    if (!cost.priced) throw new Error("unreachable");
    expect(cost.actual_input_usd).toBeCloseTo(1, 10);
    expect(cost.output_usd).toBeCloseTo(5, 10);
  });

  it("reports unpriced for a model absent from the price table, without throwing", () => {
    const record = usage_record({ model: "some-future-model", usage: { input_tokens: 100 } });
    expect(compute_record_cost(record)).toEqual({ priced: false });
  });

  it("splits a cache write's cost by its own TTL bucket when the response gives a breakdown, not a flat 1h assumption", () => {
    const record = usage_record({
      model: "claude-sonnet-5",
      usage: {
        input_tokens: 1000,
        cache_creation_input_tokens: 6000,
        cache_creation: { ephemeral_1h_input_tokens: 2000, ephemeral_5m_input_tokens: 4000 },
      },
    });
    const cost = compute_record_cost(record);
    expect(cost.priced).toBe(true);
    if (!cost.priced) throw new Error("unreachable");
    // 1000*1 + 2000*2 + 4000*1.25 tokens billed at $2/million — not 6000*2, the flat-1h assumption this replaces
    expect(cost.actual_input_usd).toBeCloseTo((1000 + 4000 + 5000) * (2 / 1_000_000), 10);
    // the baseline (uncached counterfactual) is unaffected by the TTL split — still the flat total at 1x
    expect(cost.baseline_input_usd).toBeCloseTo(7000 * (2 / 1_000_000), 10);
  });
});

describe("weighted_cache_creation_tokens — TTL-aware cache-write pricing", () => {
  it("prices the 1h and 5m buckets at their own multipliers when the response gives a breakdown", () => {
    const usage = {
      cache_creation: { ephemeral_1h_input_tokens: 2000, ephemeral_5m_input_tokens: 4000 },
    } as Usage;
    expect(weighted_cache_creation_tokens(usage)).toBeCloseTo(2000 * 2.0 + 4000 * 1.25, 10);
  });

  it("falls back to treating the flat cache_creation_input_tokens as a 1h write when no breakdown is present", () => {
    const usage = { cache_creation: null, cache_creation_input_tokens: 2000 } as Usage;
    expect(weighted_cache_creation_tokens(usage)).toBeCloseTo(2000 * 2.0, 10);
  });

  it("treats a missing cache_creation_input_tokens as zero when there is also no breakdown", () => {
    const usage = { cache_creation: null } as Usage;
    expect(weighted_cache_creation_tokens(usage)).toBe(0);
  });
});

describe("aggregate_usage_records", () => {
  it("sums hit rate across the cache-relevant token types, excluding output", () => {
    const records = [
      usage_record({ usage: { input_tokens: 1000, cache_read_input_tokens: 8000, cache_creation_input_tokens: 1000 } }),
    ];
    const aggregate = aggregate_usage_records(records);
    // 8000 / (1000 + 8000 + 1000)
    expect(aggregate.hit_rate).toBeCloseTo(8000 / 10000, 10);
  });

  it("includes output tokens and their cost in total_usd, but keeps the savings verdict input-only", () => {
    const records = [
      usage_record({
        usage: { input_tokens: 1000, cache_read_input_tokens: 8000, cache_creation_input_tokens: 1000, output_tokens: 500 },
      }),
    ];
    const aggregate = aggregate_usage_records(records);
    const expected_actual_input_usd = (1000 + 1000 * 2 + 8000 * 0.1) * (2 / 1_000_000);
    const expected_baseline_input_usd = 10000 * (2 / 1_000_000);
    const expected_output_usd = 500 * (10 / 1_000_000);
    expect(aggregate.actual_input_usd).toBeCloseTo(expected_actual_input_usd, 10);
    expect(aggregate.baseline_input_usd).toBeCloseTo(expected_baseline_input_usd, 10);
    expect(aggregate.total_usd).toBeCloseTo(expected_actual_input_usd + expected_output_usd, 10);
    expect(aggregate.savings_percentage).toBeCloseTo(
      ((expected_baseline_input_usd - expected_actual_input_usd) / expected_baseline_input_usd) * 100,
      10,
    );
  });

  it("counts an unpriced record's tokens but not its USD, and flags it as unpriced", () => {
    const records = [
      usage_record({ model: "claude-sonnet-5", usage: { input_tokens: 100, output_tokens: 10 } }),
      usage_record({ model: "some-future-model", usage: { input_tokens: 200, output_tokens: 20 } }),
    ];
    const aggregate = aggregate_usage_records(records);
    expect(aggregate.request_count).toBe(2);
    expect(aggregate.unpriced_request_count).toBe(1);
    expect(aggregate.input_tokens).toBe(300);
    expect(aggregate.output_tokens).toBe(30);
    expect(aggregate.total_usd).toBeCloseTo(100 * (2 / 1_000_000) + 10 * (10 / 1_000_000), 10);
  });

  it("returns zeroed, non-throwing aggregates for an empty record set", () => {
    const aggregate = aggregate_usage_records([]);
    expect(aggregate.request_count).toBe(0);
    expect(aggregate.hit_rate).toBe(0);
    expect(aggregate.savings_percentage).toBe(0);
    expect(aggregate.total_usd).toBe(0);
  });
});

describe("build_usage_report — per-conversation grouping", () => {
  it("groups records by conversation_id, leaving conversation-less records (side calls, meet_otis) out of by_conversation but in overall", () => {
    const conversation_a_record = usage_record({ conversation_id: "conversation-a", usage: { input_tokens: 100 } });
    const conversation_b_record = usage_record({ conversation_id: "conversation-b", usage: { input_tokens: 200 } });
    const conversation_less_record = usage_record({ purpose: "meet_otis", usage: { input_tokens: 300 } });

    const report = build_usage_report([conversation_a_record, conversation_b_record, conversation_less_record]);

    expect(Object.keys(report.by_conversation).sort()).toEqual(["conversation-a", "conversation-b"]);
    expect(report.by_conversation["conversation-a"].input_tokens).toBe(100);
    expect(report.by_conversation["conversation-b"].input_tokens).toBe(200);
    expect(report.overall.input_tokens).toBe(600);
    expect(report.overall.request_count).toBe(3);
  });

  it("keeps two turns of the same conversation together under one aggregate", () => {
    const first_turn = usage_record({ conversation_id: "conversation-a", usage: { input_tokens: 100 } });
    const second_turn = usage_record({ conversation_id: "conversation-a", usage: { input_tokens: 50 } });

    const report = build_usage_report([first_turn, second_turn]);

    expect(report.by_conversation["conversation-a"].request_count).toBe(2);
    expect(report.by_conversation["conversation-a"].input_tokens).toBe(150);
  });
});
