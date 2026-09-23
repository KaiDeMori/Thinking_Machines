import Anthropic from "@anthropic-ai/sdk";

import { current_UI_strings } from "../localisation/current_UI_strings";
import { clear_stored_api_key, read_stored_api_key, set_API_key_removal_flag } from "../storage/technical_config_storage";

// Only HTTP 401 marks the API key itself as invalid; HTTP 403 is a valid API key denied a resource. The entry is removed only while it still holds the API key the request was made with, so concurrent failures of one API key remove it once and alert once.
export function remove_confirmed_invalid_API_key(API_key: string, caught_error: unknown): void {
  if (!(caught_error instanceof Anthropic.APIError) || caught_error.status !== 401) return;
  if (read_stored_api_key() !== API_key) return;
  clear_stored_api_key();
  set_API_key_removal_flag();
  window.alert(current_UI_strings().technical_config.API_key_removed_alert);
}
