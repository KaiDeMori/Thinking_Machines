import { describe, it, expect, beforeEach } from "vitest";

import {
  mutate_JSON_entry,
  read_JSON_entry,
  read_string_entry,
  remove_entry,
  write_JSON_entry,
  write_string_entry,
} from "@src/storage/seam/local_storage_seam";
import { expect_string, expect_object, type Record_validator } from "@src/storage/seam/record_validation";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

interface Test_record {
  name: string;
}

const validate_test_record: Record_validator<Test_record> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix || "record");
  return { name: expect_string(record.name, field_path_prefix ? `${field_path_prefix}.name` : "name") };
};

describe("local_storage_seam — JSON entries", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clear_storage_failure_handler();
  });

  it("read_JSON_entry returns null for an absent key", () => {
    expect(read_JSON_entry({ key: "missing", validate: validate_test_record })).toBeNull();
  });

  it("raises Storage_failure on an unparseable value, naming the entry, and calls the handler once", () => {
    window.localStorage.setItem("broken", "not json");
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    expect(() => read_JSON_entry({ key: "broken", validate: validate_test_record })).toThrow(Storage_failure);
    expect(received).toHaveLength(1);
    expect(received[0].message).toContain('"broken"');
  });

  it("raises Storage_failure on a value that fails the validator, naming the entry and the field, and calls the handler once", () => {
    window.localStorage.setItem("invalid", JSON.stringify({ name: 5 }));
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    expect(() => read_JSON_entry({ key: "invalid", validate: validate_test_record })).toThrow(Storage_failure);
    expect(received).toHaveLength(1);
    expect(received[0].message).toContain('"invalid"');
    expect(received[0].message).toContain("name");
  });

  it("write_JSON_entry raises on a value that fails the validator and writes nothing", () => {
    expect(() =>
      write_JSON_entry({ key: "rejected", value: { name: 5 } as unknown as Test_record, validate: validate_test_record }),
    ).toThrow(Storage_failure);
    expect(window.localStorage.getItem("rejected")).toBeNull();
  });

  it("mutate_JSON_entry returns written for a changed answer and the new value reads back", () => {
    write_JSON_entry({ key: "entry", value: { name: "before" }, validate: validate_test_record });
    const outcome = mutate_JSON_entry({
      key: "entry",
      validate: validate_test_record,
      change: (value) => {
        value.name = "after";
        return "changed";
      },
    });
    expect(outcome).toBe("written");
    expect(read_JSON_entry({ key: "entry", validate: validate_test_record })).toEqual({ name: "after" });
  });

  it("mutate_JSON_entry returns unchanged for an unchanged answer and leaves the stored value untouched", () => {
    write_JSON_entry({ key: "entry", value: { name: "before" }, validate: validate_test_record });
    const stored_before = window.localStorage.getItem("entry");
    const outcome = mutate_JSON_entry({
      key: "entry",
      validate: validate_test_record,
      change: () => "unchanged",
    });
    expect(outcome).toBe("unchanged");
    expect(window.localStorage.getItem("entry")).toBe(stored_before);
  });

  it("mutate_JSON_entry returns absent with no create, writing nothing", () => {
    const outcome = mutate_JSON_entry({
      key: "missing",
      validate: validate_test_record,
      change: () => "changed",
    });
    expect(outcome).toBe("absent");
    expect(window.localStorage.getItem("missing")).toBeNull();
  });

  it("mutate_JSON_entry returns created with create, and the created value reads back", () => {
    const outcome = mutate_JSON_entry({
      key: "missing",
      validate: validate_test_record,
      create: () => ({ name: "seed" }),
      change: (value) => {
        value.name = "seeded";
        return "changed";
      },
    });
    expect(outcome).toBe("created");
    expect(read_JSON_entry({ key: "missing", validate: validate_test_record })).toEqual({ name: "seeded" });
  });

  it("mutate_JSON_entry returns written for a remove answer, with the key gone afterwards", () => {
    write_JSON_entry({ key: "entry", value: { name: "before" }, validate: validate_test_record });
    const outcome = mutate_JSON_entry({
      key: "entry",
      validate: validate_test_record,
      change: () => "remove",
    });
    expect(outcome).toBe("written");
    expect(window.localStorage.getItem("entry")).toBeNull();
  });

  it("raises Storage_failure for a key that is not a non-empty string", () => {
    expect(() => read_JSON_entry({ key: "", validate: validate_test_record })).toThrow(Storage_failure);
  });
});

describe("local_storage_seam — string entries", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    clear_storage_failure_handler();
  });

  it("round-trips in localStorage", () => {
    write_string_entry({ area: "local_storage", key: "greeting", value: "hello" });
    expect(read_string_entry({ area: "local_storage", key: "greeting" })).toBe("hello");
  });

  it("round-trips in sessionStorage", () => {
    write_string_entry({ area: "session_storage", key: "greeting", value: "hello" });
    expect(read_string_entry({ area: "session_storage", key: "greeting" })).toBe("hello");
  });

  it("keeps the two areas separate", () => {
    write_string_entry({ area: "local_storage", key: "greeting", value: "local" });
    write_string_entry({ area: "session_storage", key: "greeting", value: "session" });
    expect(read_string_entry({ area: "local_storage", key: "greeting" })).toBe("local");
    expect(read_string_entry({ area: "session_storage", key: "greeting" })).toBe("session");
  });

  it("remove_entry removes the key in the given area only", () => {
    write_string_entry({ area: "local_storage", key: "greeting", value: "local" });
    write_string_entry({ area: "session_storage", key: "greeting", value: "session" });
    remove_entry({ area: "local_storage", key: "greeting" });
    expect(read_string_entry({ area: "local_storage", key: "greeting" })).toBeNull();
    expect(read_string_entry({ area: "session_storage", key: "greeting" })).toBe("session");
  });

  it("remove_entry on an absent key is not an error", () => {
    expect(() => remove_entry({ area: "local_storage", key: "never-written" })).not.toThrow();
  });
});
