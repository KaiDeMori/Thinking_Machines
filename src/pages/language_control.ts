import { locale_options, type Locale_id } from "../localisation/locale";

/**
 * The language control: one button per interface language, each labelled in its own language, so a person who cannot read the interface language finds theirs. The language page of the first startup and the Language page of the Configuration hub compose it, and on_choose receives the chosen locale.
 * The button of selected_locale_id carries the selected mark; the language page of the first startup passes none, so it marks none.
 * The buttons come back unwrapped, so each page places them in its own flow.
 */
export function build_language_control(
  on_choose: (locale_id: Locale_id) => void,
  selected_locale_id?: Locale_id,
): HTMLButtonElement[] {
  return locale_options.map((locale) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = locale.endonym;
    button.classList.toggle("selected", locale.id === selected_locale_id);
    button.addEventListener("click", () => on_choose(locale.id));
    return button;
  });
}
