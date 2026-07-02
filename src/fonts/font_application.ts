import { read_effective_current_user } from "../storage/user_store";
import { resolve_code_font_css, resolve_reading_font_css, resolve_size_percent } from "./font_catalog";

export function apply_current_user_font(): void {
  const user = read_effective_current_user();
  const root = document.documentElement;
  root.style.setProperty("--font-body", resolve_reading_font_css(user?.reading_font));
  root.style.setProperty("--font-mono", resolve_code_font_css(user?.code_font));
  root.style.fontSize = `${resolve_size_percent(user?.font_size)}%`;
}
