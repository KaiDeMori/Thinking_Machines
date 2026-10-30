import { tabula_not_quite_rasa } from "./dev/storage_reset_console_helper";

/**
 * The pre-alpha way out of a halt notice: everything Otis stores goes except the API key, after the browser's own question, and the reload starts the app as a fresh install.
 * In English, like the notices it stands on.
 */
export function build_delete_all_data_button(): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "DELETE ALL DATA";
  button.addEventListener("click", async () => {
    if (await tabula_not_quite_rasa()) location.reload();
  });
  return button;
}
