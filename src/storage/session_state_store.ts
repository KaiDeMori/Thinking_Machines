import { read_current_user_id } from "./user_store";

// localStorage, not IndexedDB, because both reads must be synchronous: the router reads the active-conversation pointer at boot before any async work runs, and the draft must survive a crash mid-keystroke.
const session_state_key_prefix = "thinking_machines.session_state.";

interface Stored_session_state {
  active_conversation_id?: string;
  turn_draft?: string;
  onboarding_resume_step?: string;
  folded_category_ids?: string[];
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

// Takes the id explicitly, unlike every other function here, because the user whose state goes is not necessarily the current one.
export function delete_session_state(user_id: string): void {
  window.localStorage.removeItem(session_state_key(user_id));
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
