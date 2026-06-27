// Users are personalisation, not security: friends and family share one browser and each
// keep their own Topics and character sheet (see planning/data_and_storage.md). The user
// record holds only small config — a freely-chosen name plus the onboarding choices — so it
// lives in localStorage as a single JSON list, alongside a pointer to whoever is currently
// chosen. Heavy per-user data (Topics, the character sheet) is namespaced by user_id in IndexedDB.

const users_storage_key = "thinking_machines.users";
const current_user_id_storage_key = "thinking_machines.current_user_id";
const pending_onboarding_language_storage_key = "thinking_machines.pending_onboarding_language";

export interface Stored_user {
  user_id: string;
  username: string;
  language: string | null;
  theme: string | null;
  visual_representation: string | null;
}

export function read_all_users(): Stored_user[] {
  const raw = window.localStorage.getItem(users_storage_key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(normalise_stored_user) : [];
  } catch {
    return [];
  }
}

// Reads one stored user, accepting the legacy `nickname` field (renamed to `username`) so records
// written before the rename keep their name.
function normalise_stored_user(record: Partial<Stored_user> & { nickname?: string }): Stored_user {
  return {
    user_id: record.user_id ?? "",
    username: record.username ?? record.nickname ?? "",
    language: record.language ?? null,
    theme: record.theme ?? null,
    visual_representation: record.visual_representation ?? null,
  };
}

export function read_current_user(): Stored_user | null {
  const current_user_id = window.localStorage.getItem(current_user_id_storage_key);
  if (!current_user_id) return null;
  return read_all_users().find((user) => user.user_id === current_user_id) ?? null;
}

export function set_current_user(user_id: string): void {
  window.localStorage.setItem(current_user_id_storage_key, user_id);
}

export function create_user(username: string): Stored_user {
  const user: Stored_user = {
    user_id: crypto.randomUUID(),
    username,
    language: null,
    theme: null,
    visual_representation: null,
  };
  write_all_users([...read_all_users(), user]);
  set_current_user(user.user_id);
  return user;
}

// Merges partial config into the current user — used by onboarding to record the language,
// theme, and visual-representation choices as they are made.
export function update_current_user(changes: Partial<Omit<Stored_user, "user_id">>): void {
  const current_user = read_current_user();
  if (!current_user) return;
  const updated = read_all_users().map((user) =>
    user.user_id === current_user.user_id ? { ...user, ...changes } : user,
  );
  write_all_users(updated);
}

function write_all_users(users: Stored_user[]): void {
  window.localStorage.setItem(users_storage_key, JSON.stringify(users));
}

// The interface language a new user picks at the very start of onboarding, before their record
// exists. It is transient and held in sessionStorage — per-tab, not per-install — so it drives the
// interface only within the tab running the new-user flow and can never bleed into another tab where
// a different user is current. It is applied to the user when they are created, and reset on app
// open so an abandoned flow never leaks into a later session in the same tab (see
// planning/internationalisation.md).
export function read_pending_onboarding_language(): string | null {
  return window.sessionStorage.getItem(pending_onboarding_language_storage_key);
}

export function write_pending_onboarding_language(language: string): void {
  window.sessionStorage.setItem(pending_onboarding_language_storage_key, language);
}

export function clear_pending_onboarding_language(): void {
  window.sessionStorage.removeItem(pending_onboarding_language_storage_key);
}
