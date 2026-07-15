const users_storage_key = "thinking_machines.users";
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
}

export function read_all_users(): Stored_user[] {
  const raw = window.localStorage.getItem(users_storage_key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Stored_user[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function read_named_users(): Stored_user[] {
  return read_all_users().filter((user) => user.username !== "");
}

export function read_current_user_id(): string | null {
  return window.localStorage.getItem(current_user_id_storage_key);
}

export function read_current_user(): Stored_user | null {
  const current_user_id = read_current_user_id();
  if (!current_user_id) return null;
  return read_all_users().find((user) => user.user_id === current_user_id) ?? null;
}

export function set_current_user(user_id: string): void {
  window.localStorage.setItem(current_user_id_storage_key, user_id);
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
  return window.sessionStorage.getItem(onboarding_user_id_storage_key);
}

export function clear_onboarding_user_id(): void {
  window.sessionStorage.removeItem(onboarding_user_id_storage_key);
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
  window.sessionStorage.setItem(onboarding_user_id_storage_key, user.user_id);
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
  };
  write_all_users([...read_all_users(), user]);
  return user;
}

export function read_expert_world_ids(): string[] {
  return read_effective_current_user()?.expert_world_ids ?? [];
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

/** Pure add: returns totals with the given world's milliseconds increased by the duration,
 *  or the same reference when the duration is non-positive (an interrupted or zero-length watch). */
export function accumulate_watch_time(
  totals: Record<string, number>,
  world_id: string,
  milliseconds: number,
): Record<string, number> {
  if (milliseconds <= 0) return totals;
  return { ...totals, [world_id]: (totals[world_id] ?? 0) + milliseconds };
}

/** Pure group sum: the combined watched milliseconds across the given worlds. */
export function sum_watch_time(totals: Record<string, number>, world_ids: readonly string[]): number {
  return world_ids.reduce((sum, world_id) => sum + (totals[world_id] ?? 0), 0);
}

export function read_watch_time_by_world(): Record<string, number> {
  return read_effective_current_user()?.watch_time_by_world ?? {};
}

export function add_watch_time(world_id: string, milliseconds: number): void {
  const current = read_watch_time_by_world();
  const next = accumulate_watch_time(current, world_id, milliseconds);
  if (next !== current) update_effective_current_user({ watch_time_by_world: next });
}

function update_user_by_id(user_id: string, changes: Partial<Omit<Stored_user, "user_id">>): void {
  const updated = read_all_users().map((user) =>
    user.user_id === user_id ? { ...user, ...changes } : user,
  );
  write_all_users(updated);
}

function write_all_users(users: Stored_user[]): void {
  window.localStorage.setItem(users_storage_key, JSON.stringify(users));
}
