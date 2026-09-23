import { describe, it, expect } from "vitest";

import { check_API_key_input, is_well_formed_anthropic_api_key } from "@src/anthropic/api_key_format";

// "sk-ant-" followed by as many "A" as make the whole value `length` characters long.
function key_of_length(length: number): string {
  return "sk-ant-" + "A".repeat(length - 7);
}

const standard_key = "sk-ant-api03-" + "Ab9-_".repeat(19);

describe("api_key_format — check_API_key_input", () => {
  it("answers empty for an empty or whitespace-only value", () => {
    expect(check_API_key_input("")).toBe("empty");
    expect(check_API_key_input("   ")).toBe("empty");
  });

  it("answers leading_part_of_prefix while the value is a leading part of sk-ant-", () => {
    for (const value of ["s", "sk-", "sk-ant", "sk-ant-"]) {
      expect(check_API_key_input(value)).toBe("leading_part_of_prefix");
    }
  });

  it("recognises an OpenAI API key by its prefix or by its marker", () => {
    for (const value of ["sk-proj-abc", "sk-svcacct-abc", "sk-admin-abc", "xyzT3BlbkFJxyz"]) {
      expect(check_API_key_input(value)).toBe("OpenAI_API_key");
    }
  });

  it("answers not_Anthropic_API_key for a value that does not start with sk-ant- and is no OpenAI API key", () => {
    expect(check_API_key_input("hello")).toBe("not_Anthropic_API_key");
    expect(check_API_key_input("sk-p")).toBe("not_Anthropic_API_key");
  });

  it("answers wrong_length for an sk-ant- value of any length other than 108", () => {
    expect(check_API_key_input(key_of_length(107))).toBe("wrong_length");
    expect(check_API_key_input(key_of_length(109))).toBe("wrong_length");
    expect(check_API_key_input("sk-ant-admin01-" + "A".repeat(95))).toBe("wrong_length");
    expect(check_API_key_input("sk-ant-api03-")).toBe("wrong_length");
  });

  it("answers well_formed for any sk-ant- value of 108 characters, surrounding whitespace ignored", () => {
    expect(check_API_key_input(key_of_length(108))).toBe("well_formed");
    expect(check_API_key_input(standard_key)).toBe("well_formed");
    expect(check_API_key_input("sk-ant-api01-" + "A".repeat(95))).toBe("well_formed");
    expect(check_API_key_input(`  ${key_of_length(108)}\n `)).toBe("well_formed");
  });
});

describe("api_key_format — is_well_formed_anthropic_api_key", () => {
  it("accepts exactly the values check_API_key_input answers well_formed for", () => {
    const well_formed_values = [
      key_of_length(108),
      standard_key,
      "sk-ant-api01-" + "A".repeat(95),
      "sk-ant-api02-" + "A".repeat(95),
      `\t${standard_key} `,
    ];
    const other_values = [
      "",
      "   ",
      "sk-ant-",
      "sk-proj-abc",
      "hello",
      key_of_length(107),
      key_of_length(109),
      "sk-ant-api03-" + "A".repeat(200),
      "sk-ant-" + "A".repeat(95),
      "A".repeat(95),
    ];
    for (const value of well_formed_values) expect(is_well_formed_anthropic_api_key(value)).toBe(true);
    for (const value of other_values) expect(is_well_formed_anthropic_api_key(value)).toBe(false);
  });
});
