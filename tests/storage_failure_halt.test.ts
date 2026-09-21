import { describe, it, expect, beforeEach } from "vitest";

import { install_storage_failure_halt, storage_failure_notice_was_rendered } from "@src/storage_failure_halt";
import { clear_storage_failure_handler, report_storage_failure } from "@src/storage/seam/storage_failure";

describe("storage_failure_halt", () => {
  let application_root: HTMLElement;

  beforeEach(() => {
    application_root = document.createElement("div");
    clear_storage_failure_handler();
  });

  it("replaces an empty root with the boot wording", () => {
    install_storage_failure_halt(application_root);
    expect(storage_failure_notice_was_rendered()).toBe(false);

    expect(() => report_storage_failure({ location: "the record", detail: "is unreadable" })).toThrow();

    expect(storage_failure_notice_was_rendered()).toBe(true);
    expect(application_root.querySelector("p")?.textContent).toContain(
      "The application stopped before it did anything",
    );
  });

  it("renders the mid-session wording when the root already has content", () => {
    application_root.append(document.createElement("span"));
    install_storage_failure_halt(application_root);

    expect(() => report_storage_failure({ location: "the record", detail: "is unreadable" })).toThrow();

    expect(application_root.querySelector("p")?.textContent).toContain(
      "The application stopped at a storage operation that failed",
    );
  });

  it("shows the failure's message in the detail block", () => {
    install_storage_failure_halt(application_root);
    expect(() => report_storage_failure({ location: "the record", detail: "is unreadable" })).toThrow();

    const detail_block = application_root.querySelector("pre");
    expect(detail_block?.textContent).toContain("the record");
    expect(detail_block?.textContent).toContain("is unreadable");
  });

  it("a second install_storage_failure_halt resets the rendered flag", () => {
    install_storage_failure_halt(application_root);
    expect(() => report_storage_failure({ location: "the record", detail: "is unreadable" })).toThrow();
    expect(storage_failure_notice_was_rendered()).toBe(true);

    install_storage_failure_halt(application_root);
    expect(storage_failure_notice_was_rendered()).toBe(false);
  });
});
