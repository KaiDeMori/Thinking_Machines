import { stored_API_key_refused } from "../anthropic/API_key_refusal";
import { read_stored_api_key } from "../storage/technical_config_storage";

// Asked once the page's own handling of a request has finished, because the unload guard, an active thinking visual, and the taxonomy dialog hold state that render_route does not release. A page the person has left is detached from the document and never navigates.
export function API_key_entry_needed(page_element: HTMLElement): boolean {
  return page_element.isConnected && (read_stored_api_key() === null || stored_API_key_refused());
}
