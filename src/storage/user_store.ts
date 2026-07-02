// Users are personalisation, not security: people sharing one browser each keep their own Topics
// and notebook. The user record holds only small config — a chosen name plus the appearance picks —
// so it lives in localStorage as a JSON list, alongside a pointer to whoever is currently chosen.
// Heavy per-user data (Topics, notebook, conversations) is namespaced by user_id in IndexedDB.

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

// Only completed users — those that finished onboarding and earned a name. A user mid-creation has
// an empty username and stays out of the list until promoted.
export function read_named_users(): Stored_user[] {
  return read_all_users().filter((user) => user.username !== "");
}

// The chosen user's id alone, without loading the full record — the cheap per-user namespacing key.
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

// Create a complete named user and make them current — the one-shot form. The onboarding flow
// instead stages a user so language and theme can be set before the name exists.
export function create_user(username: string): Stored_user {
  const user = append_new_user(username);
  set_current_user(user.user_id);
  return user;
}

export function update_current_user(changes: Partial<Omit<Stored_user, "user_id">>): void {
  const current_user = read_current_user();
  if (current_user) update_user_by_id(current_user.user_id, changes);
}

// The new user being built right now, before they have a name. Created up front so language and
// theme can be set on a real record, and held by a per-tab pointer in sessionStorage rather than
// made current immediately — so an in-progress or abandoned flow never disturbs whoever is chosen,
// here or in another tab. It becomes current only when the name step promotes it.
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

// The user the interface is presenting right now: the in-progress onboarding user while a new-user
// flow runs in this tab, otherwise the chosen user. Locale and theme resolve through this, so a new
// user's picks take effect immediately.
export function read_effective_current_user(): Stored_user | null {
  return read_onboarding_user() ?? read_current_user();
}

// Write-side twin of read_effective_current_user: writes land on whichever user the interface is
// presenting, so an onboarding pick lands on the right record regardless of step order.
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

// Reuse this tab's in-progress user if it still exists (so stepping back and forth keeps one draft),
// otherwise start a fresh one.
export function begin_or_resume_onboarding_user(): Stored_user {
  return read_onboarding_user() ?? create_onboarding_user();
}

export function update_onboarding_user(changes: Partial<Omit<Stored_user, "user_id">>): void {
  const onboarding_user_id = read_onboarding_user_id();
  if (onboarding_user_id) update_user_by_id(onboarding_user_id, changes);
}

// The new user has a name now: make them the chosen user and end the in-progress flow.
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
  };
  write_all_users([...read_all_users(), user]);
  return user;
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
