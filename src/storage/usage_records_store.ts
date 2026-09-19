import type { Usage } from "../anthropic/anthropic_types";

const usage_records_storage_key = "thinking_machines.usage_records";

export interface Usage_record {
  recorded_at: string;
  purpose: string;
  conversation_id?: string;
  round: number;
  model: string;
  message_id: string;
  usage: Usage;
}

export function append_usage_record(record: Usage_record): void {
  const records = read_usage_records();
  records.push(record);
  window.localStorage.setItem(usage_records_storage_key, JSON.stringify(records));
}

export function read_usage_records(): Usage_record[] {
  const raw = window.localStorage.getItem(usage_records_storage_key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Usage_record[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clear_usage_records(): void {
  window.localStorage.removeItem(usage_records_storage_key);
}
