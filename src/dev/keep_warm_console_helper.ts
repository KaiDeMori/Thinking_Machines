import { keep_conversation_cache_warm } from "../otis/cache_keep_warm";
import { read_active_conversation_id } from "../storage/active_conversation_id_store";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { register_otis_console } from "./otis_console";

// `otis.cache_keep_warm()`: one keep-warm for the active conversation, by hand, with its result on the console. The proof of the technique on Otis's model, before anything schedules it.
async function cache_keep_warm(conversation_id: string | null = read_active_conversation_id()): Promise<void> {
  const api_key = read_stored_api_key();
  if (!api_key) {
    console.log("[keep-warm] no API key stored");
    return;
  }
  if (!conversation_id) {
    console.log("[keep-warm] no active conversation");
    return;
  }
  const result = await keep_conversation_cache_warm(api_key, conversation_id);
  if (result.kind !== "kept_warm") {
    console.log(`[keep-warm] ${result.kind}: ${result.detail}`);
    return;
  }
  const verdict = result.cache_read_tokens > 0 ? "read the cache, timer restarted" : "READ NOTHING: the prefix was cold or differs";
  console.log(
    `[keep-warm] ${verdict} · TTL=${result.cache_TTL} · reads=${result.cache_read_tokens} writes=${result.cache_creation_tokens}`,
  );
}

export function install_keep_warm_console_helper(): void {
  register_otis_console({ cache_keep_warm });
}
