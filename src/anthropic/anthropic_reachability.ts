const anthropic_API_origin = "https://api.anthropic.com";

/** A request in no-cors mode resolves on any answer, unreadable as it is, and rejects only when no answer comes, so it tells a hidden refusal from a missing connection. It carries no API key. */
export async function anthropic_is_reachable(): Promise<boolean> {
  try {
    await fetch(`${anthropic_API_origin}/v1/models`, { mode: "no-cors", cache: "no-store", credentials: "omit" });
    return true;
  } catch {
    return false;
  }
}
