import { append_turn_step, type Stored_turn } from "./conversation_store";
import {
  conversation_categories_store_name,
  conversations_store_name,
  notebooks_store_name,
  person_information_store_name,
  tool_results_store_name,
} from "./indexed_db";
import { run_storage_transaction_steps, type Storage_transaction_step } from "./seam/database_seam";
import { put_tool_results_step, type Stored_tool_result } from "./tool_result_store";

/**
 * Commits a whole conversation turn as one transaction: the turn record, every write the tools staged during the turn, and its tool_results rows. Either everything lands or nothing does.
 *
 * The turn goes first so a conversation deleted while the turn was running aborts the commit before anything else is issued.
 *
 * The staged writes are replayed here as change steps against the stored records, never as records already computed during the turn: a conversation deleted mid-turn makes a replayed mutate report absent and abort the commit, while a put of a precomputed record would silently bring the deleted conversation back.
 */
export async function commit_conversation_turn(parts: {
  conversation_id: string;
  turn: Stored_turn;
  tool_results: Stored_tool_result[];
  staged_steps: readonly Storage_transaction_step[];
}): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [
      conversations_store_name,
      conversation_categories_store_name,
      notebooks_store_name,
      person_information_store_name,
      tool_results_store_name,
    ],
    steps: [
      append_turn_step(parts.conversation_id, parts.turn),
      ...parts.staged_steps,
      put_tool_results_step(parts.tool_results),
    ],
  });
}
