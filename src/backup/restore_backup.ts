import {
  assert_archived_state_valid,
  backfill_conversation_settings_of_archived_state,
  move_native_fetch_pairs_of_archived_state,
} from "./archive_validation";
import { parse_backup_archive } from "./backup_archive";
import {
  assert_store_sets_match,
  read_live_object_store_names,
  replace_all_object_stores,
  replace_backed_up_local_storage,
} from "./persisted_state_transfer";

export type Restore_outcome = "restored" | "cancelled";

/** The question the restore asks the person, answered by the control that runs it. */
export interface Restore_dialogs {
  confirm_overwrite: (created_at: Date) => boolean;
}

/**
 * The archive is parsed, checked against the live schema, backfilled, moved, and run through the store validators before the overwrite question, so neither a broken file nor an archive holding a record the app could not read afterwards ever reaches it.
 * The conversation settings backfill is the one the upgrade handler of database version 2 runs on the stores first: every archived conversation without settings gains the model the archived entry of the model key gives.
 * The move is the one the upgrade handler of database version 2 runs on the stores, with its backfill: every native fetch pair of the archived conversations and of the archived meeting becomes a custom fetch pair, and the user message of every turn stored without the message timestamp block gains it, so a Backup from before that version lands in its shape. A record the move or the backfill cannot read refuses the archive as a record its validator cannot read does, and nothing is written.
 * Storage is untouched until the confirmation; the object stores are replaced first, in one transaction, and localStorage only once that has landed.
 */
export async function restore_from_backup_file(file: File, dialogs: Restore_dialogs): Promise<Restore_outcome> {
  const parsed = parse_backup_archive(new Uint8Array(await file.arrayBuffer()));
  let state = parsed.state;
  assert_store_sets_match(await read_live_object_store_names(), Object.keys(state.object_stores));
  state = backfill_conversation_settings_of_archived_state(state);
  state = move_native_fetch_pairs_of_archived_state(state);
  assert_archived_state_valid(state);
  if (!dialogs.confirm_overwrite(parsed.created_at)) return "cancelled";
  await replace_all_object_stores(state.object_stores);
  replace_backed_up_local_storage(state.local_storage);
  return "restored";
}
