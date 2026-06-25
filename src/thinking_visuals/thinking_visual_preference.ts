import { read_current_user } from "../storage/user_store";
import { resolve_known_thinking_visual_mode_id } from "./thinking_visual_modes";

// The thinking-visual mode is chosen per turn, with the previous turn's choice as the default
// (planning/thinking_time.md). We remember that choice per user — small, ephemeral preference
// state, so it lives in localStorage keyed by user id rather than the heavier IndexedDB data.
// Before any user exists there is nothing to remember and the default simply stands.
const preferred_mode_storage_key_prefix = "thinking_machines.thinking_visual_mode.";

function preferred_mode_storage_key(): string | null {
  const current_user = read_current_user();
  return current_user ? `${preferred_mode_storage_key_prefix}${current_user.user_id}` : null;
}

export function read_preferred_thinking_visual_mode_id(): string {
  const storage_key = preferred_mode_storage_key();
  const stored_mode_id = storage_key ? window.localStorage.getItem(storage_key) : null;
  return resolve_known_thinking_visual_mode_id(stored_mode_id);
}

export function remember_thinking_visual_mode_id(mode_id: string): void {
  const storage_key = preferred_mode_storage_key();
  if (storage_key) window.localStorage.setItem(storage_key, mode_id);
}
