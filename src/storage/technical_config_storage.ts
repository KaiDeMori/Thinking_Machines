// Where the per-install Anthropic API key lives in the browser. localStorage is the
// decided home for the key: the app is a static client with no backend, and the key is
// bring-your-own (see planning/technology.md and planning/model_providers.md).

const anthropic_api_key_storage_key = "thinking_machines.anthropic_api_key";
const last_intent_id_storage_key = "thinking_machines.last_intent_id";

export function read_stored_api_key(): string | null {
  return window.localStorage.getItem(anthropic_api_key_storage_key);
}

export function write_stored_api_key(api_key: string): void {
  window.localStorage.setItem(anthropic_api_key_storage_key, api_key);
}

export function clear_stored_api_key(): void {
  window.localStorage.removeItem(anthropic_api_key_storage_key);
}

export function read_stored_last_intent_id(): string | null {
  return window.localStorage.getItem(last_intent_id_storage_key);
}

export function write_stored_last_intent_id(intent_id: string): void {
  window.localStorage.setItem(last_intent_id_storage_key, intent_id);
}
