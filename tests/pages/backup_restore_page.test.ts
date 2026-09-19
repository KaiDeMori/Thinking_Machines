import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@src/backup/create_backup", () => ({ create_backup_download: vi.fn() }));

import { create_backup_download } from "@src/backup/create_backup";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { render_backup_restore_page } from "@src/pages/backup_restore_page";

const create_backup_mock = vi.mocked(create_backup_download);
const text = UI_strings_english;

function render(): HTMLElement {
  const mount_point = document.createElement("main");
  render_backup_restore_page(mount_point);
  return mount_point;
}

function button_labelled(root: HTMLElement, label: string): HTMLButtonElement {
  const button = Array.from(root.querySelectorAll("button")).find((candidate) => candidate.textContent === label);
  if (!button) throw new Error(`no button labelled ${label}`);
  return button;
}

function status_after(button: HTMLButtonElement): HTMLParagraphElement {
  return button.nextElementSibling as HTMLParagraphElement;
}

describe("backup_restore_page — render_backup_restore_page", () => {
  beforeEach(() => {
    create_backup_mock.mockReset();
  });

  it("renders the heading, both sections with their explanations, and both actions", () => {
    const page = render();
    expect(page.querySelector("h1")?.textContent).toBe(text.backup_restore.page_heading);
    expect(Array.from(page.querySelectorAll("h2")).map((heading) => heading.textContent)).toEqual([
      text.backup_restore.backup_heading,
      text.backup_restore.restore_heading,
    ]);
    const paragraphs = Array.from(page.querySelectorAll("p")).map((paragraph) => paragraph.textContent);
    expect(paragraphs).toContain(text.backup_restore.backup_explanation);
    expect(paragraphs).toContain(text.backup_restore.restore_explanation);
    expect(button_labelled(page, text.backup_restore.create_backup)).toBeDefined();
    expect(button_labelled(page, text.backup_restore.restore_from_file)).toBeDefined();
  });

  it("reports the download's filename once the backup is handed to the browser", async () => {
    create_backup_mock.mockResolvedValue("OTIS_backup_2026-09-18_09-07.zip");
    const page = render();
    const create_button = button_labelled(page, text.backup_restore.create_backup);
    create_button.click();
    expect(create_button.disabled).toBe(true);
    await vi.waitFor(() =>
      expect(status_after(create_button).textContent).toBe(
        text.common.download_started("OTIS_backup_2026-09-18_09-07.zip"),
      ),
    );
    expect(create_button.disabled).toBe(false);
  });

  it("reports a failed backup with its detail", async () => {
    create_backup_mock.mockRejectedValue(new Error("conversations[3].created holds a Date, which the backup cannot carry."));
    const page = render();
    const create_button = button_labelled(page, text.backup_restore.create_backup);
    create_button.click();
    await vi.waitFor(() =>
      expect(status_after(create_button).textContent).toBe(
        text.backup_restore.backup_failed("conversations[3].created holds a Date, which the backup cannot carry."),
      ),
    );
    expect(create_button.disabled).toBe(false);
  });
});
