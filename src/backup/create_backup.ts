import { build_download_filename, trigger_file_download } from "../ui/file_download";
import { build_backup_archive, type Persisted_state } from "./backup_archive";
import { read_all_object_stores, read_backed_up_local_storage } from "./persisted_state_transfer";

const backup_filename_subject = "backup";
const backup_file_extension = "zip";
const backup_media_type = "application/zip";

/** Gathers everything the app stores, builds the archive, and hands it to the browser; returns the filename the download was given. */
export async function create_backup_download(): Promise<string> {
  const now = new Date();
  const state: Persisted_state = {
    local_storage: read_backed_up_local_storage(),
    object_stores: await read_all_object_stores(),
  };
  const archive_bytes = await build_backup_archive(state, now);
  const filename = build_download_filename(backup_filename_subject, backup_file_extension, now);
  trigger_file_download(filename, new Blob([new Uint8Array(archive_bytes)], { type: backup_media_type }));
  return filename;
}
