import { assert_archived_state_valid } from "./archive_validation";
import { parse_backup_archive } from "./backup_archive";
import {
  assert_store_sets_match,
  read_live_object_store_names,
  replace_all_object_stores,
  replace_backed_up_local_storage,
} from "./persisted_state_transfer";

export type Restore_outcome = "restored" | "cancelled";

/**
 * The archive is parsed, checked against the live schema, and run through the store validators before the person is asked anything, so neither a broken file nor an archive holding a record the app could not read afterwards ever reaches the overwrite question.
 * Storage is untouched until the confirmation; the object stores are replaced first, in one transaction, and localStorage only once that has landed.
 */
export async function restore_from_backup_file(
  file: File,
  confirm_overwrite: (created_at: Date) => boolean,
): Promise<Restore_outcome> {
  const parsed = parse_backup_archive(new Uint8Array(await file.arrayBuffer()));
  assert_store_sets_match(await read_live_object_store_names(), Object.keys(parsed.state.object_stores));
  assert_archived_state_valid(parsed.state);
  if (!confirm_overwrite(parsed.created_at)) return "cancelled";
  await replace_all_object_stores(parsed.state.object_stores);
  replace_backed_up_local_storage(parsed.state.local_storage);
  return "restored";
}
