import { describe, it, expect } from "vitest";

import {
  describe_error_event,
  describe_thrown_value,
} from "@src/diagnostics/uncaught_error_logging";

describe("uncaught_error_logging — describe_thrown_value", () => {
  it("uses the stack of an Error when it has one", () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n    at somewhere";
    expect(describe_thrown_value(error)).toBe("Error: boom\n    at somewhere");
  });

  it("falls back to name and message when an Error carries no stack", () => {
    const error = new TypeError("bad type");
    error.stack = undefined;
    expect(describe_thrown_value(error)).toBe("TypeError: bad type");
  });

  it("stringifies a thrown non-Error value", () => {
    expect(describe_thrown_value("plain string")).toBe("plain string");
    expect(describe_thrown_value(42)).toBe("42");
    expect(describe_thrown_value(undefined)).toBe("undefined");
  });
});

describe("uncaught_error_logging — describe_error_event", () => {
  it("appends the script location when the event names a file", () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n    at somewhere";
    const event = new ErrorEvent("error", {
      message: "Uncaught Error: boom",
      filename: "https://example.test/app.js",
      lineno: 12,
      colno: 5,
      error,
    });
    expect(describe_error_event(event)).toBe(
      "Error: boom\n    at somewhere\n(at https://example.test/app.js:12:5)",
    );
  });

  it("uses the event message when no error object rides along", () => {
    const event = new ErrorEvent("error", { message: "Script error." });
    expect(describe_error_event(event)).toBe("Script error.");
  });
});
