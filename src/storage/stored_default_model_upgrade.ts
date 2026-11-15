import { register_upgrade_handler, type Upgrade_handler } from "./indexed_db";
import { read_string_entry, write_string_entry } from "./seam/local_storage_seam";
import { otis_model_storage_key } from "./technical_config_storage";

const stored_default_model_upgrade_version = 3;

// The stored default sets only what a new conversation starts with, so a stored model that new conversations no longer offer becomes the model that replaced it; the conversations stored with it keep it (stored_only_otis_model_ids). The ids are plain strings rather than Online_model_id, since they name data of earlier builds and outlast a deletion from the union.
export function upgraded_stored_default_model(stored_model: string): string {
  return stored_model === "claude-fable-5-1" ? "claude-fable-5-2" : stored_model;
}

const stored_default_model_upgrade_handler: Upgrade_handler = (parts) => {
  const stored_model = read_string_entry({ key: otis_model_storage_key });
  if (stored_model !== null) {
    write_string_entry({ key: otis_model_storage_key, value: upgraded_stored_default_model(stored_model) });
  }
  parts.continue_with();
};

// Called once before the first open of the personal data database (src/main.ts).
export function install_stored_default_model_upgrade_handler(): void {
  register_upgrade_handler({
    version: stored_default_model_upgrade_version,
    handler: stored_default_model_upgrade_handler,
  });
}
