import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import { direct_otis_tool_storage } from "@src/otis/otis_tool_storage";
import { read_notebook } from "@src/storage/notebook_store";
import { read_person_information } from "@src/storage/person_information_store";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("otis_tool_storage — direct_otis_tool_storage", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("read_notebook_pages answers {} on an empty store", async () => {
    expect(await direct_otis_tool_storage.read_notebook_pages()).toEqual({});
  });

  it("apply_notebook_effect writes the page immediately, with no turn to commit it", async () => {
    await direct_otis_tool_storage.apply_notebook_effect({ kind: "write", page_title: "A", content: "1" });

    expect((await read_notebook())?.pages).toEqual({ A: "1" });
  });

  it("write_person_information writes immediately, with no turn to commit it", async () => {
    await direct_otis_tool_storage.write_person_information("x");

    expect(await read_person_information()).toBe("x");
  });
});
