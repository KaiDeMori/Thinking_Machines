import { tool_results_by_turn_index_name, tool_results_store_name } from "./indexed_db";
import { run_storage_transaction } from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_one_of,
  expect_optional_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export type Stored_tool_result_outcome =
  | { outcome: "ok"; record: Record<string, unknown> }
  | { outcome: "error"; status?: string; detail?: string };

// The structured record behind a tool call that never crossed the wire — everything else (tool_name, call_input) is already recoverable, verbatim, from the turn's own transcript.
// Keyed by the model's own tool_use_id, not a synthetic index.
export interface Stored_tool_result {
  turn_id: string;
  tool_use_id: string;
  tool_name: string;
  result: Stored_tool_result_outcome;
}

export function to_stored_tool_results(
  turn_id: string,
  entries: Array<{ tool_use_id: string; tool_name: string; result: Stored_tool_result_outcome }>,
): Stored_tool_result[] {
  return entries.map((entry) => ({
    turn_id,
    tool_use_id: entry.tool_use_id,
    tool_name: entry.tool_name,
    result: entry.result,
  }));
}

const stored_tool_result_outcomes: readonly Stored_tool_result_outcome["outcome"][] = ["ok", "error"];

export const validate_stored_tool_result_outcome: Record_validator<Stored_tool_result_outcome> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const outcome = expect_one_of(
    record.outcome,
    stored_tool_result_outcomes,
    join_field_path(field_path_prefix, "outcome"),
  );
  switch (outcome) {
    case "ok":
      return { outcome, record: expect_object(record.record, join_field_path(field_path_prefix, "record")) };
    default: {
      const status = expect_optional_string(record.status, join_field_path(field_path_prefix, "status"));
      const detail = expect_optional_string(record.detail, join_field_path(field_path_prefix, "detail"));
      return {
        outcome,
        // An optional field is added only when the stored record carries it: the seam puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
        ...(status === undefined ? {} : { status }),
        ...(detail === undefined ? {} : { detail }),
      };
    }
  }
};

export const validate_stored_tool_result: Record_validator<Stored_tool_result> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    tool_use_id: expect_non_empty_string(record.tool_use_id, join_field_path(field_path_prefix, "tool_use_id")),
    tool_name: expect_non_empty_string(record.tool_name, join_field_path(field_path_prefix, "tool_name")),
    result: validate_stored_tool_result_outcome(record.result, join_field_path(field_path_prefix, "result")),
  };
};

export async function write_tool_results_for_turn(
  turn_id: string,
  entries: Array<{ tool_use_id: string; tool_name: string; result: Stored_tool_result_outcome }>,
): Promise<void> {
  const records = to_stored_tool_results(turn_id, entries);
  if (records.length === 0) return;
  await run_storage_transaction({
    store_names: [tool_results_store_name],
    operate: (handle) => {
      for (const record of records) {
        handle.put_record({ store_name: tool_results_store_name, record, validate: validate_stored_tool_result });
      }
    },
  });
}

export async function read_tool_results_for_turns(
  turn_ids: string[],
): Promise<Map<string, Stored_tool_result[]>> {
  const by_turn = new Map<string, Stored_tool_result[]>();
  if (turn_ids.length === 0) return by_turn;
  await run_storage_transaction({
    store_names: [tool_results_store_name],
    // One transaction for the whole list: every request is issued before any continuation runs, so the map holds one point in time and the database is opened once however many turns are asked for.
    operate: (handle) => {
      for (const turn_id of turn_ids) {
        handle.get_records_by_index_key({
          store_name: tool_results_store_name,
          index_name: tool_results_by_turn_index_name,
          index_key: turn_id,
          validate: validate_stored_tool_result,
          receive_records: (rows) => {
            if (rows.length > 0) by_turn.set(turn_id, rows);
          },
        });
      }
    },
  });
  return by_turn;
}
