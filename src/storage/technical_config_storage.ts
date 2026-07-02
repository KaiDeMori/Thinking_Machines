const anthropic_api_key_storage_key = "thinking_machines.anthropic_api_key";

export function read_stored_api_key(): string | null {
  return window.localStorage.getItem(anthropic_api_key_storage_key);
}

export function write_stored_api_key(api_key: string): void {
  window.localStorage.setItem(anthropic_api_key_storage_key, api_key);
}

export function clear_stored_api_key(): void {
  window.localStorage.removeItem(anthropic_api_key_storage_key);
}
