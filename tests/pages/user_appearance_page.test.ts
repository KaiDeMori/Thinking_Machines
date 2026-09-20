import { describe, it, expect, vi } from "vitest";

import { build_username_control } from "@src/pages/user_appearance_page";

describe("user_appearance_page — build_username_control", () => {
  it("carries the name as its value", () => {
    const input = build_username_control("Robin", vi.fn());
    expect(input.value).toBe("Robin");
  });

  it("a change with a new trimmed name calls back once with the trimmed value", () => {
    const on_rename = vi.fn();
    const input = build_username_control("Robin", on_rename);

    input.value = "  Sam  ";
    input.dispatchEvent(new Event("change"));

    expect(on_rename).toHaveBeenCalledTimes(1);
    expect(on_rename).toHaveBeenCalledWith("Sam");
  });

  it("a change with whitespace only restores the last committed value and does not call back", () => {
    const on_rename = vi.fn();
    const input = build_username_control("Robin", on_rename);

    input.value = "  Sam  ";
    input.dispatchEvent(new Event("change"));
    on_rename.mockClear();

    input.value = "   ";
    input.dispatchEvent(new Event("change"));

    expect(on_rename).not.toHaveBeenCalled();
    expect(input.value).toBe("Sam");
  });
});
