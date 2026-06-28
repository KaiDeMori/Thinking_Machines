import { read_effective_current_user } from "../storage/user_store";
import { resolve_code_font_css, resolve_reading_font_css, resolve_size_percent } from "./font_catalog";

// Applies the current user's font choices to the document root: the reading font drives `--font-body`
// (prose), the code font drives `--font-mono` (`code`/`pre`), and the size step scales the root
// font-size so everything sized in rem/em follows. Called on every navigation (like the theme) and
// resolved through the effective current user, so a new user's picks take effect immediately and
// bleed-free. Unset fields resolve to the sensible defaults, so this is safe to call before any user
// exists and reproduces today's look when nothing has been chosen.
export function apply_current_user_font(): void {
  const user = read_effective_current_user();
  const root = document.documentElement;
  root.style.setProperty("--font-body", resolve_reading_font_css(user?.reading_font));
  root.style.setProperty("--font-mono", resolve_code_font_css(user?.code_font));
  root.style.fontSize = `${resolve_size_percent(user?.font_size)}%`;
}
