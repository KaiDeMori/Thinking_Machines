import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { install_storage_reset_console_helper } from "@src/dev/storage_reset_console_helper";
import { install_otis_console } from "@src/dev/otis_console";

function otis_console(): { tabula_rasa: () => Promise<void> } {
  return (window as unknown as { otis: { tabula_rasa: () => Promise<void> } }).otis;
}

function stored_local_storage_keys(): string[] {
  const keys: string[] = [];
  for (let index = 0; index < window.localStorage.length; index++) {
    const key = window.localStorage.key(index);
    if (key !== null) keys.push(key);
  }
  return keys;
}

// A closed connection, so tabula_rasa's own deleteDatabase call is never blocked by the database this test set up.
function create_and_close_database(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onupgradeneeded = () => {};
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
    request.onerror = () => reject(request.error);
  });
}

describe("storage_reset_console_helper — otis.tabula_rasa", () => {
  let confirm_spy: ReturnType<typeof vi.spyOn>;
  let log_spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.localStorage.clear();
    install_storage_reset_console_helper();
    install_otis_console();
    confirm_spy = vi.spyOn(window, "confirm");
    log_spy = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls confirm once, with the exact message", async () => {
    confirm_spy.mockReturnValue(false);
    await otis_console().tabula_rasa();
    expect(confirm_spy).toHaveBeenCalledTimes(1);
    expect(confirm_spy).toHaveBeenCalledWith(
      "Delete every localStorage entry and every IndexedDB database whose name starts with otis_dio_? This cannot be undone.",
    );
  });

  it("when confirm returns false, every localStorage key is unchanged and console.log is called with Cancelled", async () => {
    window.localStorage.setItem("otis_dio_x", "v");
    confirm_spy.mockReturnValue(false);

    await otis_console().tabula_rasa();

    expect(window.localStorage.getItem("otis_dio_x")).toBe("v");
    expect(log_spy).toHaveBeenCalledWith("Cancelled");
  });

  it("when confirm returns false, every database is unchanged", async () => {
    await create_and_close_database("otis_dio_personal_data");
    confirm_spy.mockReturnValue(false);

    await otis_console().tabula_rasa();

    const names = (await indexedDB.databases()).map((database) => database.name);
    expect(names).toContain("otis_dio_personal_data");
  });

  describe("when confirm returns true", () => {
    beforeEach(async () => {
      window.localStorage.setItem("otis_dio_usage_records", "[]");
      window.localStorage.setItem("otis_dio_anthropic_api_key", "sk-ant-test");
      window.localStorage.setItem("otis_dio_logging_enabled", "false");
      window.localStorage.setItem("otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a", "{}");
      window.localStorage.setItem("unrelated_key", "x");
      await create_and_close_database("otis_dio_personal_data");
      await create_and_close_database("otis_dio_log");
      await create_and_close_database("unrelated_database");
      confirm_spy.mockReturnValue(true);
    });

    it("removes every localStorage key starting with otis_dio_", async () => {
      await otis_console().tabula_rasa();
      expect(stored_local_storage_keys().some((key) => key.startsWith("otis_dio_"))).toBe(false);
    });

    it("keeps unrelated_key", async () => {
      await otis_console().tabula_rasa();
      expect(window.localStorage.getItem("unrelated_key")).toBe("x");
    });

    it("leaves only unrelated_database in indexedDB.databases()", async () => {
      await otis_console().tabula_rasa();
      const names = (await indexedDB.databases()).map((database) => database.name);
      expect(names).toEqual(["unrelated_database"]);
    });

    it("logs the three completion lines in order", async () => {
      await otis_console().tabula_rasa();
      expect(log_spy.mock.calls.map((call: unknown[]) => call[0])).toEqual([
        "✓ 4 localStorage entries removed",
        "✓ 2 IndexedDB databases deleted",
        "tabula_rasa complete",
      ]);
    });
  });
});
