import { describe, it, expect } from "vitest";

import {
  Record_validation_error,
  expect_array,
  expect_blob,
  expect_boolean,
  expect_non_empty_string,
  expect_number,
  expect_object,
  expect_one_of,
  expect_optional_array,
  expect_optional_blob,
  expect_optional_boolean,
  expect_optional_non_empty_string,
  expect_optional_number,
  expect_optional_object,
  expect_optional_string,
  expect_string,
  expectation_allowing_absence,
  expectation_allowing_null,
  join_field_path,
} from "@src/storage/seam/record_validation";

describe("record_validation — the seven expectations", () => {
  it("expect_string accepts a string and returns it", () => {
    expect(expect_string("hello", "field")).toBe("hello");
  });

  it("expect_string rejects undefined, null, and a wrong type", () => {
    expect(() => expect_string(undefined, "field")).toThrow(Record_validation_error);
    expect(() => expect_string(null, "field")).toThrow(Record_validation_error);
    expect(() => expect_string(5, "field")).toThrow(Record_validation_error);
    try {
      expect_string(5, "field.path");
    } catch (error) {
      expect(error).toBeInstanceOf(Record_validation_error);
      expect((error as Record_validation_error).field_path).toBe("field.path");
    }
  });

  it("expect_non_empty_string accepts a non-empty string and rejects the empty string", () => {
    expect(expect_non_empty_string("hello", "field")).toBe("hello");
    expect(() => expect_non_empty_string("", "field")).toThrow(Record_validation_error);
    expect(() => expect_non_empty_string(undefined, "field")).toThrow(Record_validation_error);
    expect(() => expect_non_empty_string(null, "field")).toThrow(Record_validation_error);
    expect(() => expect_non_empty_string(5, "field")).toThrow(Record_validation_error);
  });

  it("expect_boolean accepts a boolean and rejects undefined, null, and a wrong type", () => {
    expect(expect_boolean(true, "field")).toBe(true);
    expect(expect_boolean(false, "field")).toBe(false);
    expect(() => expect_boolean(undefined, "field")).toThrow(Record_validation_error);
    expect(() => expect_boolean(null, "field")).toThrow(Record_validation_error);
    expect(() => expect_boolean("true", "field")).toThrow(Record_validation_error);
  });

  it("expect_number accepts a number, rejects NaN, and rejects undefined, null, and a wrong type", () => {
    expect(expect_number(42, "field")).toBe(42);
    expect(() => expect_number(Number.NaN, "field")).toThrow(Record_validation_error);
    expect(() => expect_number(undefined, "field")).toThrow(Record_validation_error);
    expect(() => expect_number(null, "field")).toThrow(Record_validation_error);
    expect(() => expect_number("42", "field")).toThrow(Record_validation_error);
  });

  it("expect_array accepts an array, accepts the empty array, and rejects undefined, null, and a wrong type", () => {
    expect(expect_array([1, 2], "field")).toEqual([1, 2]);
    expect(expect_array([], "field")).toEqual([]);
    expect(() => expect_array(undefined, "field")).toThrow(Record_validation_error);
    expect(() => expect_array(null, "field")).toThrow(Record_validation_error);
    expect(() => expect_array({}, "field")).toThrow(Record_validation_error);
  });

  it("expect_object accepts an object, rejects an array, and rejects undefined, null, and a wrong type", () => {
    expect(expect_object({ a: 1 }, "field")).toEqual({ a: 1 });
    expect(() => expect_object([1, 2], "field")).toThrow(Record_validation_error);
    expect(() => expect_object(undefined, "field")).toThrow(Record_validation_error);
    expect(() => expect_object(null, "field")).toThrow(Record_validation_error);
    expect(() => expect_object("hello", "field")).toThrow(Record_validation_error);
  });

  it("expect_blob accepts a Blob and rejects undefined, null, and a wrong type", () => {
    const blob = new Blob(["hello"]);
    expect(expect_blob(blob, "field")).toBe(blob);
    expect(() => expect_blob(undefined, "field")).toThrow(Record_validation_error);
    expect(() => expect_blob(null, "field")).toThrow(Record_validation_error);
    expect(() => expect_blob("hello", "field")).toThrow(Record_validation_error);
  });
});

describe("record_validation — expect_one_of", () => {
  it("returns the value when it is one of the allowed values, typed as the union rather than as string", () => {
    const allowed_values = ["reply_truncated", "reply_empty"] as const;
    const value: "reply_truncated" | "reply_empty" = expect_one_of("reply_truncated", allowed_values, "field");
    expect(value).toBe("reply_truncated");
  });

  it("throws a Record_validation_error for a string outside the list, a non-string, undefined, and null", () => {
    const allowed_values = ["reply_truncated", "reply_empty"] as const;
    expect(() => expect_one_of("refused", allowed_values, "field")).toThrow(Record_validation_error);
    expect(() => expect_one_of(5, allowed_values, "field")).toThrow(Record_validation_error);
    expect(() => expect_one_of(undefined, allowed_values, "field")).toThrow(Record_validation_error);
    expect(() => expect_one_of(null, allowed_values, "field")).toThrow(Record_validation_error);
  });

  it("names the given field_path and the message names the allowed values and the received value", () => {
    const allowed_values = ["reply_truncated", "reply_empty"] as const;
    try {
      expect_one_of("refused", allowed_values, "turns[0].resolved_status.status");
    } catch (error) {
      expect(error).toBeInstanceOf(Record_validation_error);
      expect((error as Record_validation_error).field_path).toBe("turns[0].resolved_status.status");
      expect((error as Record_validation_error).message).toContain('"reply_truncated"');
      expect((error as Record_validation_error).message).toContain('"reply_empty"');
      expect((error as Record_validation_error).message).toContain('"refused"');
    }
  });
});

describe("record_validation — the optional variants", () => {
  it("expect_optional_string accepts undefined and otherwise behaves as expect_string", () => {
    expect(expect_optional_string(undefined, "field")).toBeUndefined();
    expect(expect_optional_string("hello", "field")).toBe("hello");
    expect(() => expect_optional_string(5, "field")).toThrow(Record_validation_error);
  });

  it("expect_optional_non_empty_string accepts undefined and otherwise behaves as expect_non_empty_string", () => {
    expect(expect_optional_non_empty_string(undefined, "field")).toBeUndefined();
    expect(expect_optional_non_empty_string("hello", "field")).toBe("hello");
    expect(() => expect_optional_non_empty_string("", "field")).toThrow(Record_validation_error);
  });

  it("expect_optional_boolean accepts undefined and otherwise behaves as expect_boolean", () => {
    expect(expect_optional_boolean(undefined, "field")).toBeUndefined();
    expect(expect_optional_boolean(true, "field")).toBe(true);
    expect(() => expect_optional_boolean("true", "field")).toThrow(Record_validation_error);
  });

  it("expect_optional_number accepts undefined and otherwise behaves as expect_number", () => {
    expect(expect_optional_number(undefined, "field")).toBeUndefined();
    expect(expect_optional_number(42, "field")).toBe(42);
    expect(() => expect_optional_number(Number.NaN, "field")).toThrow(Record_validation_error);
  });

  it("expect_optional_array accepts undefined and otherwise behaves as expect_array", () => {
    expect(expect_optional_array(undefined, "field")).toBeUndefined();
    expect(expect_optional_array([1], "field")).toEqual([1]);
    expect(() => expect_optional_array({}, "field")).toThrow(Record_validation_error);
  });

  it("expect_optional_object accepts undefined and otherwise behaves as expect_object", () => {
    expect(expect_optional_object(undefined, "field")).toBeUndefined();
    expect(expect_optional_object({ a: 1 }, "field")).toEqual({ a: 1 });
    expect(() => expect_optional_object([1], "field")).toThrow(Record_validation_error);
  });

  it("expect_optional_blob accepts undefined and otherwise behaves as expect_blob", () => {
    const blob = new Blob(["hello"]);
    expect(expect_optional_blob(undefined, "field")).toBeUndefined();
    expect(expect_optional_blob(blob, "field")).toBe(blob);
    expect(() => expect_optional_blob("hello", "field")).toThrow(Record_validation_error);
  });
});

describe("record_validation — the combinators", () => {
  it("expectation_allowing_null accepts null and otherwise delegates", () => {
    const expectation = expectation_allowing_null(expect_string);
    expect(expectation(null, "field")).toBeNull();
    expect(expectation("hello", "field")).toBe("hello");
    expect(() => expectation(5, "field")).toThrow(Record_validation_error);
  });

  it("expectation_allowing_absence composed with expectation_allowing_null accepts both undefined and null", () => {
    const expectation = expectation_allowing_absence(expectation_allowing_null(expect_string));
    expect(expectation(undefined, "field")).toBeUndefined();
    expect(expectation(null, "field")).toBeNull();
    expect(expectation("hello", "field")).toBe("hello");
    expect(() => expectation(5, "field")).toThrow(Record_validation_error);
  });
});

describe("record_validation — join_field_path", () => {
  it("returns the field name alone with an empty prefix", () => {
    expect(join_field_path("", "turn_id")).toBe("turn_id");
  });

  it("returns the dotted path with a non-empty prefix", () => {
    expect(join_field_path("turns[0]", "turn_id")).toBe("turns[0].turn_id");
  });
});
