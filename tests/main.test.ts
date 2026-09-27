import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import { locale_options } from "@src/localisation/locale";

describe("main — boot with an unreadable otis_dio_folded_categories entry", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.innerHTML = '<div id="app"></div>';
    window.localStorage.setItem("otis_dio_anthropic_api_key", "sk-ant-test");
    window.localStorage.setItem("otis_dio_folded_categories", "not json");
  });

  it("shows no heading 'Stored data could not be read', and the mount point shows one button per locale, the language step", async () => {
    await import("@src/main");

    const mount_point = document.getElementById("app")!;
    expect(
      Array.from(document.querySelectorAll("h1, h2")).some(
        (heading) => heading.textContent === "Stored data could not be read",
      ),
    ).toBe(false);
    expect(mount_point.querySelectorAll("button")).toHaveLength(locale_options.length);
  });
});
