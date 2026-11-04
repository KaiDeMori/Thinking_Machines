import { build_download_filename, trigger_file_download } from "../ui/file_download";
import { build_backup_archive, type Persisted_state } from "./backup_archive";
import {
  read_all_object_stores_with_database_version,
  read_backed_up_local_storage,
  type Version_read_at,
} from "./persisted_state_transfer";

const backup_filename_subject = "backup";
const backup_file_extension = "zip";
const backup_media_type = "application/zip";

/**
 * Gathers everything the app stores, builds the archive, and hands it to the browser; returns the filename the download was given.
 * The Backup page reads the personal data database at the version of this build. The update reads it at the version the browser holds, before the first open at a raised version, so its Backup holds the records as the earlier build stored them. The manifest names the version the records were read at.
 */
export async function create_backup_download(parts: { read_at?: Version_read_at } = {}): Promise<string> {
  const now = new Date();
  const local_storage = read_backed_up_local_storage();
  const { object_stores, database_version } = await read_all_object_stores_with_database_version(parts.read_at);
  const state: Persisted_state = { local_storage, object_stores };
  const archive_bytes = await build_backup_archive(state, now, database_version);
  const filename = build_download_filename(backup_filename_subject, backup_file_extension, now);
  trigger_file_download(filename, new Blob([new Uint8Array(archive_bytes)], { type: backup_media_type }));
  return filename;
}
