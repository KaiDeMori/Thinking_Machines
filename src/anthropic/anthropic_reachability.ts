const anthropic_API_origin = "https://api.anthropic.com";

/** In no-cors mode, any answer resolves, even one the page cannot read; only a missing connection rejects. */
export async function anthropic_is_reachable(): Promise<boolean> {
  try {
    await fetch(`${anthropic_API_origin}/v1/models`, { mode: "no-cors", cache: "no-store", credentials: "omit" });
    return true;
  } catch {
    return false;
  }
}
