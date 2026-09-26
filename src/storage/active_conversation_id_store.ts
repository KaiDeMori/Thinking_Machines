import { read_string_entry, remove_entry, write_string_entry } from "./seam/local_storage_seam";
import type { Prefixed_storage_identifier } from "./storage_prefix";

// localStorage, not IndexedDB: the router reads the active conversation's id at boot, before any async work runs, so the read must be synchronous.
const active_conversation_id_storage_key: Prefixed_storage_identifier = "otis_dio_active_conversation_id";

export function read_active_conversation_id(): string | null {
  return read_string_entry({ area: "local_storage", key: active_conversation_id_storage_key });
}

export function set_active_conversation_id(conversation_id: string): void {
  write_string_entry({ area: "local_storage", key: active_conversation_id_storage_key, value: conversation_id });
}

export function clear_active_conversation_id(): void {
  remove_entry({ area: "local_storage", key: active_conversation_id_storage_key });
}
