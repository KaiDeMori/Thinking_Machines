import { read_code_font, read_font_size, read_reading_font } from "../storage/preference_store";
import { resolve_code_font_css, resolve_reading_font_css, resolve_size_percent } from "./font_catalog";

export function apply_font(): void {
  const root = document.documentElement;
  root.style.setProperty("--font-body", resolve_reading_font_css(read_reading_font()));
  root.style.setProperty("--font-mono", resolve_code_font_css(read_code_font()));
  root.style.fontSize = `${resolve_size_percent(read_font_size())}%`;
}
