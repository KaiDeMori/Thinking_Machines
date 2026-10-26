import { build_usage_report, type Usage_aggregate, type Usage_report } from "../anthropic/usage_analysis";
import { clear_usage_records, read_usage_records } from "../storage/usage_records_store";
import { register_otis_console } from "./otis_console";

// The genuine counts (request_count, the four token sums) print as-is; these are the fields that carry a fractional rate, percentage, or USD amount, rounded to 2 decimal places for a readable table. The returned summary object is untouched — full precision, for anything that reads it programmatically.
const decimal_display_fields: (keyof Usage_aggregate)[] = [
  "hit_rate",
  "actual_input_usd",
  "baseline_input_usd",
  "savings_percentage",
  "total_usd",
];

function formatted_for_display(aggregate: Usage_aggregate): Record<string, unknown> {
  const formatted: Record<string, unknown> = { ...aggregate };
  for (const field of decimal_display_fields) {
    formatted[field] = Number(aggregate[field].toFixed(2));
  }
  return formatted;
}

async function usage_report(): Promise<Usage_report> {
  const report = build_usage_report(await read_usage_records());

  console.log("Overall:");
  console.table([formatted_for_display(report.overall)]);

  const conversation_ids = Object.keys(report.by_conversation);
  if (conversation_ids.length > 0) {
    console.log("By conversation:");
    console.table(
      conversation_ids.map((conversation_id) => ({
        conversation_id,
        ...formatted_for_display(report.by_conversation[conversation_id]),
      })),
    );
  }

  return report;
}

async function usage_export(): Promise<string> {
  return JSON.stringify(await read_usage_records(), null, 2);
}

async function usage_reset(): Promise<void> {
  await clear_usage_records();
  console.log("usage records cleared");
}

export function install_usage_report_console_helper(): void {
  register_otis_console({ usage_report, usage_export, usage_reset });
}
