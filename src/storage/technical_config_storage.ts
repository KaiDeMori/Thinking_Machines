import type { Cache_control } from "../anthropic/anthropic_types";

export const anthropic_api_key_storage_key = "thinking_machines.anthropic_api_key";

export function read_stored_api_key(): string | null {
  return window.localStorage.getItem(anthropic_api_key_storage_key);
}

export function write_stored_api_key(api_key: string): void {
  window.localStorage.setItem(anthropic_api_key_storage_key, api_key);
}

export function clear_stored_api_key(): void {
  window.localStorage.removeItem(anthropic_api_key_storage_key);
}

/**
 * The prompt-cache TTL — derived from the SDK's own cache-control type, so only values the API
 * actually accepts are assignable here, same as Otis_reasoning_effort in anthropic_models.ts.
 *
 * - 5m
 * - 1h
 */
export type Cache_TTL = NonNullable<Cache_control["ttl"]>;

const cache_enabled_storage_key = "thinking_machines.cache_enabled";
const cache_TTL_storage_key = "thinking_machines.cache_TTL";

// Enabled by default, matching prompt caching's previous always-on behavior.
export function read_cache_enabled(): boolean {
  return window.localStorage.getItem(cache_enabled_storage_key) !== "false";
}

// Independent of cache_TTL's storage entry, so toggling this can never disturb the configured TTL.
export function write_cache_enabled(cache_enabled: boolean): void {
  window.localStorage.setItem(cache_enabled_storage_key, String(cache_enabled));
}

// 1h by default, matching prompt caching's previous hard-coded TTL.
export function read_cache_TTL(): Cache_TTL {
  return window.localStorage.getItem(cache_TTL_storage_key) === "5m" ? "5m" : "1h";
}

// Independent of cache_enabled's storage entry, so this can be set while caching is disabled.
export function write_cache_TTL(cache_TTL: Cache_TTL): void {
  window.localStorage.setItem(cache_TTL_storage_key, cache_TTL);
}
