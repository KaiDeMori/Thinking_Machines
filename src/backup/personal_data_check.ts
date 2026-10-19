import { log_uncaught_error } from "../diagnostics/file_log";
import { describe_thrown_value } from "../diagnostics/uncaught_error_logging";
import { count_records } from "../storage/seam/database_seam";
import { technical_config_storage_keys } from "../storage/technical_config_storage";
import { backed_up_local_storage_keys, read_live_object_store_names } from "./persisted_state_transfer";

/**
 * Personal data is every localStorage key the Backup takes, other than the keys of the technical configuration, and every record in any object store of the personal data database.
 * The check looks for emptiness only and validates nothing: the existence of the database says nothing, because booting an install that holds nothing creates it.
 */
export async function is_any_personal_data_stored(): Promise<boolean> {
  if (backed_up_local_storage_keys().some((key) => !technical_config_storage_keys.includes(key))) return true;
  // read_live_object_store_names logs its own failure and halts on a refused upgrade.
  const store_names = await read_live_object_store_names();
  try {
    for (const store_name of store_names) {
      if ((await count_records({ store_name })) > 0) return true;
    }
  } catch (error) {
    // Every caller catches the failure, the pages and determine_initial_route alike, so it never reaches the global unhandled-rejection logging and would otherwise go unlogged.
    log_uncaught_error({ source: "is_any_personal_data_stored", detail: describe_thrown_value(error) });
    throw error;
  }
  return false;
}
