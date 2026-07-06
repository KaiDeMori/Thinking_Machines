import "../styles/preload_page.css";
import { current_UI_strings } from "../localisation/current_UI_strings";

export function render_preload_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const container = document.createElement("div");
  container.className = "preload-screen";

  const message_line = document.createElement("p");
  message_line.className = "preload-message";
  message_line.textContent = current_UI_strings().preload.message;

  container.append(message_line);
  mount_point.append(container);
}
