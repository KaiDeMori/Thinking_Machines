import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { render_appearance_page } from "@src/pages/appearance_page";
import { write_stored_api_key } from "@src/storage/technical_config_storage";

describe("appearance_page — render_appearance_page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    write_stored_api_key("sk-ant-test");
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("never calls navigate and holds the h1 'Appearance'", () => {
    const mount_point = document.createElement("main");
    const navigate = vi.fn();

    render_appearance_page(mount_point, navigate);

    expect(navigate).not.toHaveBeenCalled();
    expect(mount_point.querySelector("h1")?.textContent).toBe("Appearance");
  });

  it("holds no element #username_input and no h2 with the text 'Username'", () => {
    const mount_point = document.createElement("main");

    render_appearance_page(mount_point, vi.fn());

    expect(mount_point.querySelector("#username_input")).toBeNull();
    expect(
      Array.from(mount_point.querySelectorAll("h2")).some((heading) => heading.textContent === "Username"),
    ).toBe(false);
  });
});
