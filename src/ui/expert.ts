import { read_expert, write_expert } from "../storage/preference_store";

/**
 * Expert is a preference, off by default. While it is on, the root element carries
 * `data-expert`, and the stylesheet shows the elements of the class `expert`: the controls and
 * readings a person who pays for their own key wants in view. The preference rides on the root
 * element, like the wide column, so the stylesheet and the pages need no wiring.
 */
export function apply_expert(): void {
  if (read_expert()) {
    document.documentElement.dataset.expert = "";
  } else {
    delete document.documentElement.dataset.expert;
  }
}

export function toggle_expert(): boolean {
  const next = !read_expert();
  write_expert(next);
  apply_expert();
  return next;
}
