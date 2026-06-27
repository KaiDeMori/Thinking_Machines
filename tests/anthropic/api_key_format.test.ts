import { describe, it, expect } from "vitest";

import { is_well_formed_anthropic_api_key } from "@src/anthropic/api_key_format";

const prefix = "sk-ant-api03-";
// A canonical-length body (~95 base64url characters), and one exercising the whole base64url alphabet.
const plain_body = "A".repeat(95);
const mixed_body = "Ab9-_".repeat(19); // 95 chars: upper, lower, digit, dash, underscore
const valid_key = prefix + plain_body;

describe("api_key_format — is_well_formed_anthropic_api_key", () => {
  it("accepts a well-formed key", () => {
    expect(is_well_formed_anthropic_api_key(valid_key)).toBe(true);
    expect(is_well_formed_anthropic_api_key(prefix + mixed_body)).toBe(true);
  });

  it("pins the body to exactly 95 characters — no tolerance band", () => {
    expect(is_well_formed_anthropic_api_key(prefix + "A".repeat(95))).toBe(true);
    expect(is_well_formed_anthropic_api_key(prefix + "A".repeat(94))).toBe(false);
    expect(is_well_formed_anthropic_api_key(prefix + "A".repeat(96))).toBe(false);
  });

  it("tolerates surrounding whitespace (a paste artefact)", () => {
    expect(is_well_formed_anthropic_api_key(`  ${valid_key}\n`)).toBe(true);
    expect(is_well_formed_anthropic_api_key(`\t${valid_key} `)).toBe(true);
  });

  it("rejects a truncated key", () => {
    expect(is_well_formed_anthropic_api_key(prefix + "A".repeat(40))).toBe(false);
    expect(is_well_formed_anthropic_api_key(prefix)).toBe(false);
  });

  it("rejects an over-long value (e.g. two keys pasted together)", () => {
    expect(is_well_formed_anthropic_api_key(prefix + "A".repeat(200))).toBe(false);
  });

  it("rejects the wrong or missing prefix", () => {
    expect(is_well_formed_anthropic_api_key("sk-ant-api02-" + plain_body)).toBe(false);
    expect(is_well_formed_anthropic_api_key("sk-ant-" + plain_body)).toBe(false);
    expect(is_well_formed_anthropic_api_key(plain_body)).toBe(false);
  });

  it("rejects characters outside the base64url alphabet, including inner whitespace", () => {
    expect(is_well_formed_anthropic_api_key(prefix + "A".repeat(50) + " " + "A".repeat(44))).toBe(false);
    expect(is_well_formed_anthropic_api_key(prefix + "A".repeat(94) + "!")).toBe(false);
  });

  it("rejects an empty or whitespace-only value", () => {
    expect(is_well_formed_anthropic_api_key("")).toBe(false);
    expect(is_well_formed_anthropic_api_key("   ")).toBe(false);
  });
});
