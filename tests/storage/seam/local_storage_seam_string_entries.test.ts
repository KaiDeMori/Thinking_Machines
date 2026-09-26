import { describe, it, expect, beforeEach } from "vitest";

import { read_string_entry, remove_entry, write_string_entry } from "@src/storage/seam/local_storage_seam";

describe("local_storage_seam — string entries read and write localStorage only", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("read_string_entry ignores a value held only in sessionStorage", () => {
    window.sessionStorage.setItem("otis_dio_x", "s");
    expect(read_string_entry({ key: "otis_dio_x" })).toBeNull();
  });

  it("write_string_entry writes localStorage only", () => {
    write_string_entry({ key: "otis_dio_x", value: "v" });
    expect(window.localStorage.getItem("otis_dio_x")).toBe("v");
    expect(window.sessionStorage.getItem("otis_dio_x")).toBeNull();
  });

  it("remove_entry removes the key from localStorage", () => {
    window.localStorage.setItem("otis_dio_x", "v");
    remove_entry({ key: "otis_dio_x" });
    expect(window.localStorage.getItem("otis_dio_x")).toBeNull();
  });
});
