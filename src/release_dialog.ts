import { current_UI_strings } from "./localisation/current_UI_strings";
import { otis_client_version_VQXZKJ } from "./otis_version/otis_client_version";
import { read_onboarding_completion_flag } from "./storage/onboarding_completion_flag_store";
import { read_seen_otis_version, write_seen_otis_version } from "./storage/technical_config_storage";

export function mark_this_release_shown(): void {
  write_seen_otis_version(otis_client_version_VQXZKJ);
}

/** A person still in onboarding has no earlier version to compare with, so the release counts as shown. */
export function show_release_dialog_once(): void {
  const seen_version = read_seen_otis_version();
  if (seen_version === otis_client_version_VQXZKJ) return;
  mark_this_release_shown();
  if (!read_onboarding_completion_flag()) return;

  const text = current_UI_strings().update_notice;
  const dialog = document.createElement("dialog");
  dialog.className = "card-dialog";
  const card = document.createElement("form");
  card.method = "dialog";
  card.className = "card-dialog__card";
  const version_transition = document.createElement("p");
  version_transition.className = "card-dialog__version-transition";
  version_transition.textContent =
    seen_version === null ? otis_client_version_VQXZKJ : `${seen_version} ⟶ ${otis_client_version_VQXZKJ}`;
  const heading = document.createElement("h2");
  heading.textContent = text.page_heading;
  const release_words = document.createElement("p");
  release_words.textContent = text.release_words;
  const close_button = document.createElement("button");
  close_button.type = "submit";
  close_button.textContent = text.release_dialog_close;
  card.append(version_transition, heading, release_words, close_button);
  dialog.append(card);
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
