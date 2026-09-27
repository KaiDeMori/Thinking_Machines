import { describe, it, expect, vi } from "vitest";

import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { render_config_hub_page } from "@src/pages/config_hub_page";

const text = UI_strings_english;

function render(): HTMLElement {
  const mount_point = document.createElement("main");
  render_config_hub_page(mount_point, vi.fn());
  return mount_point;
}

describe("config_hub_page — render_config_hub_page", () => {
  it("renders the heading and every button, the Manual entry not among them", () => {
    const page = render();
    expect(page.querySelector("h1")?.textContent).toBe(text.config_hub.page_heading);
    const buttons = Array.from(page.querySelectorAll("button")).map((button) => button.textContent);
    expect(buttons).toEqual([
      text.config_hub.appearance,
      text.config_hub.technical_config,
      text.config_hub.backup_restore,
      text.config_hub.reread_intro,
      text.config_hub.diagnostics_log,
    ]);
  });

  it("renders the buttons and the Manual link in this order: Appearance, Technical Configuration, Backup and restore, Re-read the intro, the link Manual, then the button Diagnostics log", () => {
    const page = render();
    const entries = Array.from(page.children).filter(
      (element) => element.tagName === "BUTTON" || element.tagName === "A",
    );
    expect(entries.map((element) => element.textContent)).toEqual([
      text.config_hub.appearance,
      text.config_hub.technical_config,
      text.config_hub.backup_restore,
      text.config_hub.reread_intro,
      text.config_hub.manual,
      text.config_hub.diagnostics_log,
    ]);
  });

  it("renders the Manual entry as a link, not a button, opening the manual document in a new tab", () => {
    const page = render();
    const manual_link = page.querySelector<HTMLAnchorElement>(".config-hub-link")!;
    expect(manual_link.tagName).toBe("A");
    expect(manual_link.textContent).toBe(text.config_hub.manual);
    expect(manual_link.getAttribute("href")).toBe("Otis_Manual.html");
    expect(manual_link.target).toBe("_blank");
    expect(manual_link.rel).toBe("noopener");
  });
});
