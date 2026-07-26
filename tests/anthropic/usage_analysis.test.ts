import { describe, it, expect } from "vitest";

import {
  aggregate_usage_records,
  build_usage_report,
  compute_record_cost,
} from "@src/anthropic/usage_analysis";
import type { Usage } from "@src/anthropic/anthropic_types";
import type { Usage_record } from "@src/storage/usage_records_store";

function usage_record(
  overrides: Partial<Omit<Usage_record, "usage">> & { usage: Partial<Usage> },
): Usage_record {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "topic_turn",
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

describe("build_usage_report — per-topic grouping", () => {
  it("groups records by topic_id, leaving topic-less records (side calls, meet_otis) out of by_topic but in overall", () => {
    const topic_a_record = usage_record({ topic_id: "topic-a", usage: { input_tokens: 100 } });
    const topic_b_record = usage_record({ topic_id: "topic-b", usage: { input_tokens: 200 } });
    const topic_less_record = usage_record({ purpose: "meet_otis", usage: { input_tokens: 300 } });

    const report = build_usage_report([topic_a_record, topic_b_record, topic_less_record]);

    expect(Object.keys(report.by_topic).sort()).toEqual(["topic-a", "topic-b"]);
    expect(report.by_topic["topic-a"].input_tokens).toBe(100);
    expect(report.by_topic["topic-b"].input_tokens).toBe(200);
    expect(report.overall.input_tokens).toBe(600);
    expect(report.overall.request_count).toBe(3);
  });

  it("keeps two turns of the same topic together under one aggregate", () => {
    const first_turn = usage_record({ topic_id: "topic-a", usage: { input_tokens: 100 } });
    const second_turn = usage_record({ topic_id: "topic-a", usage: { input_tokens: 50 } });

    const report = build_usage_report([first_turn, second_turn]);

    expect(report.by_topic["topic-a"].request_count).toBe(2);
    expect(report.by_topic["topic-a"].input_tokens).toBe(150);
  });
});
