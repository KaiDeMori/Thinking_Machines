import { meetings_store_name, notebooks_store_name, person_information_store_name } from "./indexed_db";
import { append_meeting_turn_step, type Complete_meeting_turn, type Meeting_kind } from "./meeting_store";
import { run_storage_transaction_steps, type Storage_transaction_step } from "./seam/database_seam";

/**
 * Commits a whole meeting turn as one transaction: the complete turn first, then every write the tools staged during the turn, in staging order. Either everything lands or nothing does.
 */
export async function commit_meeting_turn(parts: {
  user_id: string;
  meeting_kind: Meeting_kind;
  turn: Complete_meeting_turn;
  closes_meeting: boolean;
  staged_steps: readonly Storage_transaction_step[];
}): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [meetings_store_name, notebooks_store_name, person_information_store_name],
    steps: [
      append_meeting_turn_step({
        user_id: parts.user_id,
        meeting_kind: parts.meeting_kind,
        turn: parts.turn,
        closes_meeting: parts.closes_meeting,
      }),
      ...parts.staged_steps,
    ],
  });
}
