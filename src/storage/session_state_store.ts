import {
  mutate_JSON_entry,
  read_JSON_entry,
  remove_entry,
  write_JSON_entry,
} from "./seam/local_storage_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_optional_array,
  expect_optional_non_empty_string,
  expect_optional_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
import { read_current_user_id } from "./user_store";

// localStorage, not IndexedDB, because both reads must be synchronous: the router reads the active-conversation pointer at boot before any async work runs, and the draft must survive a crash mid-keystroke.
export const session_state_key_prefix = "thinking_machines.session_state.";

export interface Stored_session_state {
  active_conversation_id?: string;
  turn_draft?: string;
  onboarding_resume_step?: string;
  folded_category_ids?: string[];
}

function session_state_key(user_id: string): string {
  return session_state_key_prefix + user_id;
}

export const validate_stored_session_state: Record_validator<Stored_session_state> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const folded_category_ids_path = join_field_path(field_path_prefix, "folded_category_ids");
  const active_conversation_id = expect_optional_non_empty_string(
    record.active_conversation_id,
    join_field_path(field_path_prefix, "active_conversation_id"),
  );
  const turn_draft = expect_optional_string(record.turn_draft, join_field_path(field_path_prefix, "turn_draft"));
  const onboarding_resume_step = expect_optional_non_empty_string(
    record.onboarding_resume_step,
    join_field_path(field_path_prefix, "onboarding_resume_step"),
  );
  const folded_category_ids = expect_optional_array(record.folded_category_ids, folded_category_ids_path)?.map(
    (entry, index) => expect_non_empty_string(entry, `${folded_category_ids_path}[${index}]`),
  );
  return {
    // An optional field is added only when the stored value carries it: the seam's mutate persists the object this function builds, so a key written here holding undefined would become an own property of the stored value and would change the persisted shape on every write.
    ...(active_conversation_id === undefined ? {} : { active_conversation_id }),
    ...(turn_draft === undefined ? {} : { turn_draft }),
    ...(onboarding_resume_step === undefined ? {} : { onboarding_resume_step }),
    ...(folded_category_ids === undefined ? {} : { folded_category_ids }),
  };
};

function read_session_state(user_id: string): Stored_session_state {
  return read_JSON_entry({ key: session_state_key(user_id), validate: validate_stored_session_state }) ?? {};
}

function update_current_session_state(change: (state: Stored_session_state) => void): void {
  const user_id = read_current_user_id();
  if (!user_id) return;
  const key = session_state_key(user_id);
  const outcome = mutate_JSON_entry({
    key,
    validate: validate_stored_session_state,
    change: (state) => {
      const serialised_before_change = JSON.stringify(state);
      change(state);
      if (Object.keys(state).length === 0) return "remove";
      // The change works on the state in place, so the serialised value is the only thing that separates a real change from a rewrite of what is already stored.
      return JSON.stringify(state) === serialised_before_change ? "unchanged" : "changed";
    },
  });
  if (outcome !== "absent") return;
  // The seam writes whatever its create callback built, regardless of the change's answer, so the first entry for a user is written here instead: a clearing call for a user with no session state must leave the key absent rather than plant an empty object.
  const created_state: Stored_session_state = {};
  change(created_state);
  if (Object.keys(created_state).length === 0) return;
  write_JSON_entry({ key, value: created_state, validate: validate_stored_session_state });
}

// Takes the id explicitly, unlike every other function here, because the user whose state goes is not necessarily the current one.
export function delete_session_state(user_id: string): void {
  remove_entry({ area: "local_storage", key: session_state_key(user_id) });
}

export function read_active_conversation_pointer(): string | null {
  const user_id = read_current_user_id();
  if (!user_id) return null;
  return read_session_state(user_id).active_conversation_id ?? null;
}

export function set_active_conversation_pointer(conversation_id: string): void {
  update_current_session_state((state) => {
    state.active_conversation_id = conversation_id;
  });
}

export function clear_active_conversation_pointer(): void {
  update_current_session_state((state) => {
    delete state.active_conversation_id;
  });
}

export function read_onboarding_resume_step(): string | null {
  const user_id = read_current_user_id();
  if (!user_id) return null;
  return read_session_state(user_id).onboarding_resume_step ?? null;
}

export function save_onboarding_resume_step(step: string): void {
  update_current_session_state((state) => {
    state.onboarding_resume_step = step;
  });
}

export function clear_onboarding_resume_step(): void {
  update_current_session_state((state) => {
    delete state.onboarding_resume_step;
  });
}

export function read_turn_draft(): string | null {
  const user_id = read_current_user_id();
  if (!user_id) return null;
  return read_session_state(user_id).turn_draft ?? null;
}

export function save_turn_draft(text: string): void {
  update_current_session_state((state) => {
    state.turn_draft = text;
  });
}

export function clear_turn_draft(): void {
  update_current_session_state((state) => {
    delete state.turn_draft;
  });
}

export function read_folded_category_ids(): string[] {
  const user_id = read_current_user_id();
  if (!user_id) return [];
  return read_session_state(user_id).folded_category_ids ?? [];
}

// Categories are open by default, so only the folded ones are stored and the field goes with the last of them.
export function set_category_folded(category_id: string, folded: boolean): void {
  update_current_session_state((state) => {
    const folded_ids = (state.folded_category_ids ?? []).filter((id) => id !== category_id);
    if (folded) folded_ids.push(category_id);
    if (folded_ids.length === 0) {
      delete state.folded_category_ids;
    } else {
      state.folded_category_ids = folded_ids;
    }
  });
}
