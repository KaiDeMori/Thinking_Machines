import {
  await_request,
  open_thinking_machines_database,
  run_write_transaction,
  tool_results_by_turn_index_name,
  tool_results_store_name,
} from "./indexed_db";

// Mirrors Tool_entry_result in anthropic_client_seam.ts.
export type Stored_tool_result_outcome =
  | { outcome: "ok"; record: Record<string, unknown> }
  | { outcome: "error"; status?: string; detail?: string };

// The structured record behind a tool call that never crossed the wire — everything else
// (tool_name, call_input) is already recoverable, verbatim, from the turn's own transcript
// (planning/Conversation_History_and_Caching_implementation_plan.md, Step 6). Keyed by the
// model's own tool_use_id, not a synthetic index.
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

export async function write_tool_results_for_turn(
  turn_id: string,
  entries: Array<{ tool_use_id: string; tool_name: string; result: Stored_tool_result_outcome }>,
): Promise<void> {
  const records = to_stored_tool_results(turn_id, entries);
  if (records.length === 0) return;
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, tool_results_store_name, (store) => {
      for (const record of records) store.put(record);
    });
  } finally {
    database.close();
  }
}

export async function read_tool_results_for_turns(
  turn_ids: string[],
): Promise<Map<string, Stored_tool_result[]>> {
  const by_turn = new Map<string, Stored_tool_result[]>();
  if (turn_ids.length === 0) return by_turn;
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(tool_results_store_name, "readonly");
    const index = transaction.objectStore(tool_results_store_name).index(tool_results_by_turn_index_name);
    // Every request is issued synchronously, before the first await, so the transaction always has
    // a pending request outstanding and cannot auto-commit mid-loop.
    const requests = turn_ids.map((turn_id) => ({
      turn_id,
      request: index.getAll(IDBKeyRange.only(turn_id)) as IDBRequest<Stored_tool_result[]>,
    }));
    for (const { turn_id, request } of requests) {
      const rows = await await_request(request);
      if (rows.length > 0) by_turn.set(turn_id, rows);
    }
    return by_turn;
  } finally {
    database.close();
  }
}
