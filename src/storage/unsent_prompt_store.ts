import { read_string_entry, remove_entry, write_string_entry } from "./seam/local_storage_seam";
import type { Prefixed_storage_identifier } from "./storage_prefix";

// localStorage, not IndexedDB, and synchronous: the save on `pagehide` has to complete before the page is gone, and a conversation record carries every transcript and must not be rewritten on every keystroke.
// One string entry per conversation, because every operation concerns one conversation, and a string entry cannot fail to parse.
const unsent_prompt_key_prefix: Prefixed_storage_identifier = "otis_dio_unsent_prompt_";

function unsent_prompt_key(conversation_id: string): Prefixed_storage_identifier {
  return `${unsent_prompt_key_prefix}${conversation_id}`;
}

export function read_unsent_prompt(conversation_id: string): string | null {
  return read_string_entry({ area: "local_storage", key: unsent_prompt_key(conversation_id) });
}

export function save_unsent_prompt(conversation_id: string, text: string): void {
  if (text.trim() === "") {
    remove_unsent_prompt(conversation_id);
    return;
  }
  write_string_entry({ area: "local_storage", key: unsent_prompt_key(conversation_id), value: text });
}

export function remove_unsent_prompt(conversation_id: string): void {
  remove_entry({ area: "local_storage", key: unsent_prompt_key(conversation_id) });
}
