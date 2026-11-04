import Anthropic from "@anthropic-ai/sdk";

import { current_UI_strings } from "../localisation/current_UI_strings";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { anthropic_is_reachable } from "./anthropic_reachability";
import { remove_confirmed_invalid_API_key } from "./confirmed_invalid_API_key";

let API_key_refusal_handler: (() => void) | null = null;
let reported_refused_API_key: string | null = null;

export function register_API_key_refusal_handler(handler: () => void): void {
  API_key_refusal_handler = handler;
}

/**
 * A readable HTTP 401 confirms the API key invalid. A failure without any HTTP status hides Anthropic's answer, so the probe tells a refusal from a missing connection, and a refusal keeps the API key, since nothing confirms it invalid.
 * A refusal is reported once per API key and page session, so a person who keeps the key is not sent back from every page.
 */
export async function report_model_catalog_failure(API_key: string, caught_error: unknown): Promise<void> {
  if (caught_error instanceof Anthropic.APIError && caught_error.status !== undefined) {
    remove_confirmed_invalid_API_key(API_key, caught_error);
    if (read_stored_api_key() === null) API_key_refusal_handler?.();
    return;
  }
  if (reported_refused_API_key === API_key || !(await anthropic_is_reachable())) return;
  reported_refused_API_key = API_key;
  window.alert(current_UI_strings().technical_config.API_key_refused_alert);
  API_key_refusal_handler?.();
}
