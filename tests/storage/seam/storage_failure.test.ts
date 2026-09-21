import { describe, it, expect, beforeEach } from "vitest";

import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
  report_storage_failure,
} from "@src/storage/seam/storage_failure";

describe("storage_failure — report_storage_failure", () => {
  beforeEach(() => {
    clear_storage_failure_handler();
  });

  it("throws a Storage_failure carrying the location and the detail in its message", () => {
    expect(() => report_storage_failure({ location: 'the storage entry "example"', detail: "is not valid JSON" })).toThrow(
      Storage_failure,
    );
    try {
      report_storage_failure({ location: 'the storage entry "example"', detail: "is not valid JSON" });
    } catch (error) {
      expect(error).toBeInstanceOf(Storage_failure);
      const failure = error as Storage_failure;
      expect(failure.message).toContain('the storage entry "example"');
      expect(failure.message).toContain("is not valid JSON");
    }
  });

  it("with a handler registered, calls it exactly once with the same error object it then throws", () => {
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    let thrown: unknown;
    try {
      report_storage_failure({ location: "the record", detail: "is unreadable" });
    } catch (error) {
      thrown = error;
    }

    expect(received).toHaveLength(1);
    expect(received[0]).toBe(thrown);
  });

  it("with no handler registered, after clear_storage_failure_handler, only throws", () => {
    expect(() => report_storage_failure({ location: "the record", detail: "is unreadable" })).toThrow(
      Storage_failure,
    );
  });

  it("a handler that itself throws does not change the error the caller sees", () => {
    register_storage_failure_handler(() => {
      throw new Error("handler exploded");
    });

    try {
      report_storage_failure({ location: "the record", detail: "is unreadable" });
      expect.unreachable("report_storage_failure must throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Storage_failure);
      expect((error as Storage_failure).message).toContain("is unreadable");
    }
  });
});
