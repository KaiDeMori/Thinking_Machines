import { keep_conversation_cache_alive } from "../otis/cache_keep_alive";
import { read_active_conversation_id } from "../storage/active_conversation_id_store";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { register_otis_console } from "./otis_console";

// `otis.cache_keep_alive()`: one keep-alive for the active conversation, by hand, with its result on the console. The proof of the technique on Otis's model, before anything schedules it.
async function cache_keep_alive(conversation_id: string | null = read_active_conversation_id()): Promise<void> {
  const api_key = read_stored_api_key();
  if (!api_key) {
    console.log("[keep-alive] no API key stored");
    return;
  }
  if (!conversation_id) {
    console.log("[keep-alive] no active conversation");
    return;
  }
  const result = await keep_conversation_cache_alive(api_key, conversation_id);
  if (result.kind !== "kept_alive") {
    console.log(`[keep-alive] ${result.kind}: ${result.detail}`);
    return;
  }
  const verdict = result.cache_read_tokens > 0 ? "read the cache, timer restarted" : "READ NOTHING: the prefix was cold or differs";
  console.log(
    `[keep-alive] ${verdict} · TTL=${result.cache_TTL} · reads=${result.cache_read_tokens} writes=${result.cache_creation_tokens}`,
  );
}

export function install_cache_keep_alive_console_helper(): void {
  register_otis_console({ cache_keep_alive });
}
