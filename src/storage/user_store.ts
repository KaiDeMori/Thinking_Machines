import {
  mutate_JSON_entry,
  read_JSON_entry,
  read_string_entry,
  remove_entry,
  write_string_entry,
  type Entry_change_answer,
} from "./seam/local_storage_seam";
import {
  expect_array,
  expect_non_empty_string,
  expect_object,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
import type { Prefixed_storage_identifier } from "./storage_prefix";

export const users_storage_key: Prefixed_storage_identifier = "otis_dio_users";
const current_user_id_storage_key: Prefixed_storage_identifier = "otis_dio_current_user_id";
const onboarding_user_id_storage_key: Prefixed_storage_identifier = "otis_dio_onboarding_user_id";

export interface Stored_user {
  user_id: string;
  username: string;
}

export const validate_stored_user: Record_validator<Stored_user> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    username: expect_string(record.username, join_field_path(field_path_prefix, "username")),
  };
};

export const validate_stored_user_roster: Record_validator<Stored_user[]> = (value, field_path_prefix = "") =>
  expect_array(value, field_path_prefix === "" ? "record" : field_path_prefix).map((entry, index) =>
    validate_stored_user(entry, `${field_path_prefix}[${index}]`),
  );

export function read_all_users(): Stored_user[] {
  return read_JSON_entry({ key: users_storage_key, validate: validate_stored_user_roster }) ?? [];
}

/** Throws when the stored user records cannot be read, so the caller can stop before anything writes. */
export function assert_user_records_readable(): void {
  read_all_users();
}

export function read_named_users(): Stored_user[] {
  return read_all_users().filter((user) => user.username !== "");
}

export function read_current_user_id(): string | null {
  return read_string_entry({ area: "local_storage", key: current_user_id_storage_key });
}

export function read_current_user(): Stored_user | null {
  const current_user_id = read_current_user_id();
  if (!current_user_id) return null;
  return read_all_users().find((user) => user.user_id === current_user_id) ?? null;
}

export function set_current_user(user_id: string): void {
  write_string_entry({ area: "local_storage", key: current_user_id_storage_key, value: user_id });
}

export function create_user(username: string): Stored_user {
  const user = append_new_user(username);
  set_current_user(user.user_id);
  return user;
}

export function update_current_user(changes: Partial<Omit<Stored_user, "user_id">>): void {
  const current_user = read_current_user();
  if (current_user) update_user_by_id(current_user.user_id, changes);
}

export function read_onboarding_user_id(): string | null {
  return read_string_entry({ area: "session_storage", key: onboarding_user_id_storage_key });
}

export function clear_onboarding_user_id(): void {
  remove_entry({ area: "session_storage", key: onboarding_user_id_storage_key });
}

export function read_onboarding_user(): Stored_user | null {
  const onboarding_user_id = read_onboarding_user_id();
  if (!onboarding_user_id) return null;
  return read_all_users().find((user) => user.user_id === onboarding_user_id) ?? null;
}

function create_onboarding_user(): Stored_user {
  const user = append_new_user("");
  write_string_entry({ area: "session_storage", key: onboarding_user_id_storage_key, value: user.user_id });
  return user;
}

export function begin_or_resume_onboarding_user(): Stored_user {
  return read_onboarding_user() ?? create_onboarding_user();
}

export function update_onboarding_user(changes: Partial<Omit<Stored_user, "user_id">>): void {
  const onboarding_user_id = read_onboarding_user_id();
  if (onboarding_user_id) update_user_by_id(onboarding_user_id, changes);
}

export function promote_onboarding_user_to_current(): void {
  const onboarding_user_id = read_onboarding_user_id();
  if (!onboarding_user_id) return;
  set_current_user(onboarding_user_id);
  clear_onboarding_user_id();
}

function append_new_user(username: string): Stored_user {
  const user: Stored_user = { user_id: crypto.randomUUID(), username };
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    create: () => [],
    change: (users) => {
      users.push(user);
      return "changed";
    },
  });
  return user;
}

// The array the seam hands the change callback is the array it validates and serialises afterwards, so a deletion edits it in place rather than handing back a new one.
function remove_users(users: Stored_user[], should_remove: (user: Stored_user) => boolean): Entry_change_answer {
  const kept = users.filter((user) => !should_remove(user));
  if (kept.length === users.length) return "unchanged";
  users.splice(0, users.length, ...kept);
  return "changed";
}

export function delete_user_record(user_id: string): void {
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    change: (users) => remove_users(users, (user) => user.user_id === user_id),
  });
}

export function clear_current_user_id(): void {
  remove_entry({ area: "local_storage", key: current_user_id_storage_key });
}

function update_user_by_id(user_id: string, changes: Partial<Omit<Stored_user, "user_id">>): void {
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    change: (users) => {
      const index = users.findIndex((user) => user.user_id === user_id);
      if (index === -1) return "unchanged";
      users[index] = { ...users[index], ...changes };
      return "changed";
    },
  });
}
