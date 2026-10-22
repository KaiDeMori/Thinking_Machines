import { assert_archived_state_valid, move_native_fetch_pairs_of_archived_state } from "./archive_validation";
import { parse_backup_archive } from "./backup_archive";
import {
  convert_from_otis_1_backup,
  otis_1_backup_format_version,
  read_otis_1_roster,
  type Conversion_notice,
  type Otis_1_user_record,
} from "./otis_1_converter";
import {
  assert_store_sets_match,
  read_live_object_store_names,
  replace_all_object_stores,
  replace_backed_up_local_storage,
} from "./persisted_state_transfer";
import { read_default_conversation_settings } from "../storage/technical_config_storage";

export type Restore_outcome = "restored" | "cancelled";

/** The questions the restore asks the person, answered by the control that runs it. */
export interface Restore_dialogs {
  confirm_overwrite: (created_at: Date) => boolean;
  /** Asked for an Otis 1 Backup whose roster holds more than one named Otis 1 user record: the picked `user_id`, or null to cancel. */
  pick_otis_1_user: (roster: readonly Otis_1_user_record[]) => Promise<string | null>;
  /** Shown for an Otis 1 Backup once its converted state has passed the validators and before the overwrite question; false cancels. */
  review_conversion_notice: (conversion_notice: Conversion_notice) => Promise<boolean>;
}

/**
 * The archive is parsed, checked against the live schema, moved, and run through the store validators before the overwrite question, so neither a broken file nor an archive holding a record the app could not read afterwards ever reaches it.
 * The move is the one the upgrade handler of database version 2 runs on the stores, with its backfill: every native fetch pair of the archived conversations and of the archived meeting becomes a custom fetch pair, and the user message of every turn stored without the message timestamp block gains it, so a Backup from before that version lands in its shape. A record the move or the backfill cannot read refuses the archive as a record its validator cannot read does, and nothing is written.
 * An archive of the Otis 1 format version is converted first: the roster decides whether the person picks an Otis 1 user record, the converted state is what the move and the validators take, and the conversion notice is read before the overwrite question.
 * Storage is untouched until the confirmation; the object stores are replaced first, in one transaction, and localStorage only once that has landed.
 */
export async function restore_from_backup_file(file: File, dialogs: Restore_dialogs): Promise<Restore_outcome> {
  const parsed = parse_backup_archive(new Uint8Array(await file.arrayBuffer()));
  let state = parsed.state;
  let conversion_notice: Conversion_notice | null = null;
  if (parsed.format_version === otis_1_backup_format_version) {
    const roster = read_otis_1_roster(state);
    const only_record = roster.length === 1 ? roster[0] : undefined;
    const user_id = only_record === undefined ? await dialogs.pick_otis_1_user(roster) : only_record.user_id;
    if (user_id === null) return "cancelled";
    const conversion = convert_from_otis_1_backup(state, user_id, { model: read_default_conversation_settings().model });
    state = conversion.state;
    conversion_notice = conversion.conversion_notice;
  }
  assert_store_sets_match(await read_live_object_store_names(), Object.keys(state.object_stores));
  state = move_native_fetch_pairs_of_archived_state(state);
  assert_archived_state_valid(state);
  if (conversion_notice !== null && !(await dialogs.review_conversion_notice(conversion_notice))) return "cancelled";
  if (!dialogs.confirm_overwrite(parsed.created_at)) return "cancelled";
  await replace_all_object_stores(state.object_stores);
  replace_backed_up_local_storage(state.local_storage);
  return "restored";
}
