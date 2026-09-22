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
  expect_boolean,
  expect_non_empty_string,
  expect_number,
  expect_object,
  expect_string,
  expectation_allowing_null,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export const users_storage_key = "thinking_machines.users";
const current_user_id_storage_key = "thinking_machines.current_user_id";
const onboarding_user_id_storage_key = "thinking_machines.onboarding_user_id";

export interface Stored_user {
  user_id: string;
  username: string;
  language: string | null;
  theme: string | null;
  visual_representation: string | null;
  reading_font: string | null;
  code_font: string | null;
  font_size: string | null;
  expert_world_ids: string[];
  watch_time_by_world: Record<string, number>;
  blank_screen_color: string | null;
  wide_column: boolean;
  prompt_box_maximized: boolean;
}

const expect_string_or_null = expectation_allowing_null(expect_string);

export const validate_stored_user: Record_validator<Stored_user> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const expert_world_ids_path = join_field_path(field_path_prefix, "expert_world_ids");
  const watch_time_by_world_path = join_field_path(field_path_prefix, "watch_time_by_world");
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    username: expect_string(record.username, join_field_path(field_path_prefix, "username")),
    language: expect_string_or_null(record.language, join_field_path(field_path_prefix, "language")),
    theme: expect_string_or_null(record.theme, join_field_path(field_path_prefix, "theme")),
    visual_representation: expect_string_or_null(
      record.visual_representation,
      join_field_path(field_path_prefix, "visual_representation"),
    ),
    reading_font: expect_string_or_null(record.reading_font, join_field_path(field_path_prefix, "reading_font")),
    code_font: expect_string_or_null(record.code_font, join_field_path(field_path_prefix, "code_font")),
    font_size: expect_string_or_null(record.font_size, join_field_path(field_path_prefix, "font_size")),
    expert_world_ids: expect_array(record.expert_world_ids, expert_world_ids_path).map((entry, index) =>
      expect_non_empty_string(entry, `${expert_world_ids_path}[${index}]`),
    ),
    watch_time_by_world: Object.fromEntries(
      Object.entries(expect_object(record.watch_time_by_world, watch_time_by_world_path)).map(
        ([world_id, milliseconds]): [string, number] => [
          world_id,
          expect_number(milliseconds, join_field_path(watch_time_by_world_path, world_id)),
        ],
      ),
    ),
    blank_screen_color: expect_string_or_null(
      record.blank_screen_color,
      join_field_path(field_path_prefix, "blank_screen_color"),
    ),
    wide_column: expect_boolean(record.wide_column, join_field_path(field_path_prefix, "wide_column")),
    prompt_box_maximized: expect_boolean(
      record.prompt_box_maximized,
      join_field_path(field_path_prefix, "prompt_box_maximized"),
    ),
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

export function read_effective_current_user(): Stored_user | null {
  return read_onboarding_user() ?? read_current_user();
}

export function update_effective_current_user(changes: Partial<Omit<Stored_user, "user_id">>): void {
  const onboarding_user_id = read_onboarding_user_id();
  if (onboarding_user_id) {
    update_user_by_id(onboarding_user_id, changes);
    return;
  }
  const current_user = read_current_user();
  if (current_user) update_user_by_id(current_user.user_id, changes);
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
  const user: Stored_user = {
    user_id: crypto.randomUUID(),
    username,
    language: null,
    theme: null,
    visual_representation: null,
    reading_font: null,
    code_font: null,
    font_size: null,
    expert_world_ids: [],
    watch_time_by_world: {},
    blank_screen_color: null,
    wide_column: false,
    prompt_box_maximized: false,
  };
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

export function read_expert_world_ids(): string[] {
  const user = read_effective_current_user();
  return user === null ? [] : user.expert_world_ids;
}

export function write_expert_world_membership(world_id: string, is_member: boolean): void {
  const current = read_expert_world_ids();
  const next = is_member
    ? current.includes(world_id)
      ? current
      : [...current, world_id]
    : current.filter((id) => id !== world_id);
  update_effective_current_user({ expert_world_ids: next });
}

/** Returns the same reference when the duration is non-positive (an interrupted or zero-length watch), so callers can skip writes via reference-equality checks. */
export function accumulate_watch_time(
  totals: Record<string, number>,
  world_id: string,
  milliseconds: number,
): Record<string, number> {
  if (milliseconds <= 0) return totals;
  return { ...totals, [world_id]: (totals[world_id] ?? 0) + milliseconds };
}

export function read_watch_time_by_world(): Record<string, number> {
  const user = read_effective_current_user();
  return user === null ? {} : user.watch_time_by_world;
}

export function add_watch_time(world_id: string, milliseconds: number): void {
  const current = read_watch_time_by_world();
  const next = accumulate_watch_time(current, world_id, milliseconds);
  if (next !== current) update_effective_current_user({ watch_time_by_world: next });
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

export function delete_unnamed_user_records(): void {
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    change: (users) => remove_users(users, (user) => user.username === ""),
  });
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
