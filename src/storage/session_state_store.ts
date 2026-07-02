import { read_current_user_id } from "./user_store";

// Light per-user session state that must survive a hard reload synchronously: the active-Topic
// pointer (zero or one) and the in-progress turn draft. Kept in a small blob per user_id so nothing
// bleeds across the people who share one browser — a freshly-promoted or newly-switched-to user
// simply has an empty namespace, and switching away and back preserves each user's own resume-point
// and draft (see planning/data_and_storage.md). Synchronous localStorage is required on both counts:
// initial_route reads the pointer at boot before any async work, and the draft must not lose the
// last keystrokes to a crash. Keyed by the chosen user (read_current_user_id) — the pointer and
// draft are only ever written while a real current user exists, so an onboarding user never owns one.

const session_state_key_prefix = "thinking_machines.session_state.";

interface Stored_session_state {
  active_topic_id?: string;
  turn_draft?: string;
  onboarding_resume_step?: string;
}

function session_state_key(user_id: string): string {
  return session_state_key_prefix + user_id;
}

function read_session_state(user_id: string): Stored_session_state {
  const raw = window.localStorage.getItem(session_state_key(user_id));
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Stored_session_state;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

// Applies one change to the current user's session blob, or does nothing when no user is chosen
// (matching determine_initial_route, which only reads the pointer once a current user exists). An
// emptied blob is removed entirely rather than left as residue.
function update_current_session_state(change: (state: Stored_session_state) => void): void {
  const user_id = read_current_user_id();
  if (!user_id) return;
  const state = read_session_state(user_id);
  change(state);
  if (Object.keys(state).length === 0) {
    window.localStorage.removeItem(session_state_key(user_id));
    return;
  }
  window.localStorage.setItem(session_state_key(user_id), JSON.stringify(state));
}

export function read_active_topic_pointer(): string | null {
  const user_id = read_current_user_id();
  if (!user_id) return null;
  return read_session_state(user_id).active_topic_id ?? null;
}

export function set_active_topic_pointer(topic_id: string): void {
  update_current_session_state((state) => {
    state.active_topic_id = topic_id;
  });
}

export function clear_active_topic_pointer(): void {
  update_current_session_state((state) => {
    delete state.active_topic_id;
  });
}

// The post-promotion stretch of onboarding records its current step here, so a reload lands the
// user back on that step instead of Home — without this, determine_initial_route would silently
// truncate onboarding for an already-promoted user (skipping e.g. the meet-Otis conversation).
// Cleared when onboarding completes — i.e. when the meet-Otis step finishes. Stored as a plain string; the router
// validates it against the real steps at read time.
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
