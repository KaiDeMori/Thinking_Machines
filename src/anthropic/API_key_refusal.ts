import Anthropic from "@anthropic-ai/sdk";

import { current_UI_strings } from "../localisation/current_UI_strings";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { anthropic_is_reachable } from "./anthropic_reachability";
import { remove_confirmed_invalid_API_key } from "./confirmed_invalid_API_key";

let API_key_refusal_handler: (() => void) | null = null;
let refused_API_key: string | null = null;

export function register_API_key_refusal_handler(handler: () => void): void {
  API_key_refusal_handler = handler;
}

export function stored_API_key_refused(): boolean {
  return refused_API_key !== null && refused_API_key === read_stored_api_key();
}

/**
 * A failure without any HTTP status hides Anthropic's answer, so the probe tells a refusal from a missing connection. A refusal keeps the API key, since nothing confirms it invalid, and is announced once per API key and page session.
 * Resolves true when this call announced the refusal.
 */
export async function report_hidden_API_key_refusal(API_key: string, caught_error: unknown): Promise<boolean> {
  if (caught_error instanceof Anthropic.APIError && caught_error.status !== undefined) return false;
  if (refused_API_key === API_key || !(await anthropic_is_reachable())) return false;
  refused_API_key = API_key;
  window.alert(current_UI_strings().technical_config.API_key_refused_alert);
  return true;
}

/** No page waits on the catalog, so the handler opens the technical configuration itself, and only once per refusal, so every conversation stays readable afterwards. */
export async function report_model_catalog_failure(API_key: string, caught_error: unknown): Promise<void> {
  remove_confirmed_invalid_API_key(API_key, caught_error);
  const API_key_removed = read_stored_api_key() === null;
  if (API_key_removed || (await report_hidden_API_key_refusal(API_key, caught_error))) API_key_refusal_handler?.();
}
