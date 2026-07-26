import { build_usage_report, type Usage_report } from "../anthropic/usage_analysis";
import { clear_usage_records, read_usage_records } from "../storage/usage_records_store";
import { register_otis_console } from "./otis_console";

function usage_report(): Usage_report {
  const report = build_usage_report(read_usage_records());

  console.log("Overall:");
  console.table([report.overall]);

  const topic_ids = Object.keys(report.by_topic);
  if (topic_ids.length > 0) {
    console.log("By topic:");
    console.table(topic_ids.map((topic_id) => ({ topic_id, ...report.by_topic[topic_id] })));
  }

  return report;
}

function usage_export(): string {
  return JSON.stringify(read_usage_records(), null, 2);
}

function usage_reset(): void {
  clear_usage_records();
  console.log("usage records cleared");
}

export function install_usage_report_console_helper(): void {
  register_otis_console({ usage_report, usage_export, usage_reset });
}
