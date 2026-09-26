import { read_theme } from "../storage/preference_store";

export function apply_theme(): void {
  document.documentElement.dataset.theme = read_theme();
}
