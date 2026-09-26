import { mutate_JSON_entry, read_JSON_entry, remove_entry, write_JSON_entry } from "./seam/local_storage_seam";
import { expect_object, expect_string, join_field_path, type Record_validator } from "./seam/record_validation";
import type { Prefixed_storage_identifier } from "./storage_prefix";

// localStorage, not IndexedDB, and synchronous like the session state: the save on `pagehide` has to complete before the page is gone, and a conversation record carries every transcript and must not be rewritten on every keystroke.
// Every function takes the user id explicitly, unlike session_state_store.ts: a debounced save or the post-commit removal can run after the person has navigated elsewhere, so it must not depend on whichever user is current at that moment.
export const unsent_prompts_key_prefix: Prefixed_storage_identifier = "otis_dio_unsent_prompts.";

// One entry per user, conversation_id to text.
export type Stored_unsent_prompts = Record<string, string>;

function unsent_prompts_key(user_id: string): Prefixed_storage_identifier {
  return `${unsent_prompts_key_prefix}${user_id}`;
}

export const validate_stored_unsent_prompts: Record_validator<Stored_unsent_prompts> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return Object.fromEntries(
    Object.entries(record).map(([conversation_id, text]): [string, string] => [
      conversation_id,
      expect_string(text, join_field_path(field_path_prefix, conversation_id)),
    ]),
  );
};

function update_unsent_prompts(user_id: string, change: (prompts: Stored_unsent_prompts) => void): void {
  const key = unsent_prompts_key(user_id);
  const outcome = mutate_JSON_entry({
    key,
    validate: validate_stored_unsent_prompts,
    change: (prompts) => {
      const serialised_before_change = JSON.stringify(prompts);
      change(prompts);
      if (Object.keys(prompts).length === 0) return "remove";
      // The change works on the map in place, so the serialised value is the only thing that separates a real change from a rewrite of what is already stored.
      return JSON.stringify(prompts) === serialised_before_change ? "unchanged" : "changed";
    },
  });
  if (outcome !== "absent") return;
  // The seam writes whatever its create callback built regardless of the change's answer, so the first entry for a user is written here instead: a call that leaves nothing behind for a user with no stored prompts must leave the key absent rather than plant an empty object.
  const created_prompts: Stored_unsent_prompts = {};
  change(created_prompts);
  if (Object.keys(created_prompts).length === 0) return;
  write_JSON_entry({ key, value: created_prompts, validate: validate_stored_unsent_prompts });
}

export function read_unsent_prompt(user_id: string, conversation_id: string): string | null {
  const stored = read_JSON_entry({ key: unsent_prompts_key(user_id), validate: validate_stored_unsent_prompts });
  if (stored === null || !Object.prototype.hasOwnProperty.call(stored, conversation_id)) return null;
  return stored[conversation_id];
}

export function save_unsent_prompt(user_id: string, conversation_id: string, text: string): void {
  if (text.trim() === "") {
    remove_unsent_prompt(user_id, conversation_id);
    return;
  }
  update_unsent_prompts(user_id, (prompts) => {
    prompts[conversation_id] = text;
  });
}

export function remove_unsent_prompt(user_id: string, conversation_id: string): void {
  update_unsent_prompts(user_id, (prompts) => {
    delete prompts[conversation_id];
  });
}

// Takes the id explicitly, like delete_session_state: the user being deleted is not necessarily the current one.
export function delete_unsent_prompts(user_id: string): void {
  remove_entry({ area: "local_storage", key: unsent_prompts_key(user_id) });
}
