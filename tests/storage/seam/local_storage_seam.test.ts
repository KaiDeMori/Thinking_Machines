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
    expect(read_JSON_entry({ key: "otis_dio_missing", validate: validate_test_record })).toBeNull();
  });

  it("raises Storage_failure on an unparseable value, naming the entry, and calls the handler once", () => {
    window.localStorage.setItem("otis_dio_broken", "not json");
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    expect(() => read_JSON_entry({ key: "otis_dio_broken", validate: validate_test_record })).toThrow(Storage_failure);
    expect(received).toHaveLength(1);
    expect(received[0].message).toContain('"otis_dio_broken"');
  });

  it("raises Storage_failure on a value that fails the validator, naming the entry and the field, and calls the handler once", () => {
    window.localStorage.setItem("otis_dio_invalid", JSON.stringify({ name: 5 }));
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    expect(() => read_JSON_entry({ key: "otis_dio_invalid", validate: validate_test_record })).toThrow(Storage_failure);
    expect(received).toHaveLength(1);
    expect(received[0].message).toContain('"otis_dio_invalid"');
    expect(received[0].message).toContain("name");
  });

  it("write_JSON_entry raises on a value that fails the validator and writes nothing", () => {
    expect(() =>
      write_JSON_entry({ key: "otis_dio_rejected", value: { name: 5 } as unknown as Test_record, validate: validate_test_record }),
    ).toThrow(Storage_failure);
    expect(window.localStorage.getItem("otis_dio_rejected")).toBeNull();
  });

  it("mutate_JSON_entry returns written for a changed answer and the new value reads back", () => {
    write_JSON_entry({ key: "otis_dio_entry", value: { name: "before" }, validate: validate_test_record });
    const outcome = mutate_JSON_entry({
      key: "otis_dio_entry",
      validate: validate_test_record,
      change: (value) => {
        value.name = "after";
        return "changed";
      },
    });
    expect(outcome).toBe("written");
    expect(read_JSON_entry({ key: "otis_dio_entry", validate: validate_test_record })).toEqual({ name: "after" });
  });

  it("mutate_JSON_entry returns unchanged for an unchanged answer and leaves the stored value untouched", () => {
    write_JSON_entry({ key: "otis_dio_entry", value: { name: "before" }, validate: validate_test_record });
    const stored_before = window.localStorage.getItem("otis_dio_entry");
    const outcome = mutate_JSON_entry({
      key: "otis_dio_entry",
      validate: validate_test_record,
      change: () => "unchanged",
    });
    expect(outcome).toBe("unchanged");
    expect(window.localStorage.getItem("otis_dio_entry")).toBe(stored_before);
  });

  it("mutate_JSON_entry returns absent with no create, writing nothing", () => {
    const outcome = mutate_JSON_entry({
      key: "otis_dio_missing",
      validate: validate_test_record,
      change: () => "changed",
    });
    expect(outcome).toBe("absent");
    expect(window.localStorage.getItem("otis_dio_missing")).toBeNull();
  });

  it("mutate_JSON_entry returns created with create, and the created value reads back", () => {
    const outcome = mutate_JSON_entry({
      key: "otis_dio_missing",
      validate: validate_test_record,
      create: () => ({ name: "seed" }),
      change: (value) => {
        value.name = "seeded";
        return "changed";
      },
    });
    expect(outcome).toBe("created");
    expect(read_JSON_entry({ key: "otis_dio_missing", validate: validate_test_record })).toEqual({ name: "seeded" });
  });

  it("mutate_JSON_entry returns written for a remove answer, with the key gone afterwards", () => {
    write_JSON_entry({ key: "otis_dio_entry", value: { name: "before" }, validate: validate_test_record });
    const outcome = mutate_JSON_entry({
      key: "otis_dio_entry",
      validate: validate_test_record,
      change: () => "remove",
    });
    expect(outcome).toBe("written");
    expect(window.localStorage.getItem("otis_dio_entry")).toBeNull();
  });

  it("raises Storage_failure for a key that is not a non-empty string", () => {
    // @ts-expect-error the runtime guard is exercised with a key the type refuses
    expect(() => read_JSON_entry({ key: "", validate: validate_test_record })).toThrow(Storage_failure);
  });
});

describe("local_storage_seam — key type safety", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("a key without the storage prefix is a type error for every entry function", () => {
    // @ts-expect-error the prefix is enforced by the type system, not by the runtime guard
    read_JSON_entry({ key: "unprefixed_key", validate: validate_test_record });
    // @ts-expect-error the prefix is enforced by the type system, not by the runtime guard
    write_JSON_entry({ key: "unprefixed_key", value: { name: "x" }, validate: validate_test_record });
    // @ts-expect-error the prefix is enforced by the type system, not by the runtime guard
    mutate_JSON_entry({ key: "unprefixed_key", validate: validate_test_record, change: () => "unchanged" });
    // @ts-expect-error the prefix is enforced by the type system, not by the runtime guard
    read_string_entry({ key: "unprefixed_key" });
    // @ts-expect-error the prefix is enforced by the type system, not by the runtime guard
    write_string_entry({ key: "unprefixed_key", value: "v" });
    // @ts-expect-error the prefix is enforced by the type system, not by the runtime guard
    remove_entry({ key: "unprefixed_key" });
  });
});

describe("local_storage_seam — string entries", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clear_storage_failure_handler();
  });

  it("round-trips in localStorage", () => {
    write_string_entry({ key: "otis_dio_greeting", value: "hello" });
    expect(read_string_entry({ key: "otis_dio_greeting" })).toBe("hello");
  });

  it("remove_entry on an absent key is not an error", () => {
    expect(() => remove_entry({ key: "otis_dio_never_written" })).not.toThrow();
  });
});
