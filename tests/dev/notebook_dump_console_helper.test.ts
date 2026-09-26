import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach } from "vitest";

import { install_notebook_dump_console_helper } from "@src/dev/notebook_dump_console_helper";
import { install_otis_console } from "@src/dev/otis_console";
import { write_notebook_page } from "@src/storage/notebook_store";
import { write_person_information } from "@src/storage/person_information_store";

function otis_console(): { dump_notebook: () => Promise<void> } {
  return (window as unknown as { otis: { dump_notebook: () => Promise<void> } }).otis;
}

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("notebook_dump_console_helper — otis.dump_notebook", () => {
  beforeEach(async () => {
    await reset_database();
    install_notebook_dump_console_helper();
    install_otis_console();
  });

  it("with the notebook page A stored, logs the notebook header, the page count, and the pages", async () => {
    await write_notebook_page("A", "1");
    const log_spy = vi.spyOn(console, "log").mockImplementation(() => {});

    await otis_console().dump_notebook();

    expect(log_spy).toHaveBeenCalledWith("══ notebook ══", { page_count: 1 }, { A: "1" });
    log_spy.mockRestore();
  });

  it("with the person information 'x' stored, logs the person information header and its content", async () => {
    await write_person_information("x");
    const log_spy = vi.spyOn(console, "log").mockImplementation(() => {});

    await otis_console().dump_notebook();

    expect(log_spy).toHaveBeenCalledWith("══ Who I'm thinking with ══", "x");
    log_spy.mockRestore();
  });

  it("with nothing stored, logs the two empty-store messages, in order", async () => {
    const log_spy = vi.spyOn(console, "log").mockImplementation(() => {});

    await otis_console().dump_notebook();

    expect(log_spy.mock.calls[0]).toEqual(["No 'Who I'm thinking with' stored yet."]);
    expect(log_spy.mock.calls[1]).toEqual(["No notebooks stored yet."]);
    log_spy.mockRestore();
  });
});
