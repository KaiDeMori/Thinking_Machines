import { describe, it, expect } from "vitest";

import {
  find_category_by_name,
  normalise_category_name,
  type Stored_conversation_category,
} from "@src/storage/conversation_category_store";

function category(category_id: string, name: string): Stored_conversation_category {
  return { category_id, user_id: "u1", name, created_at: "2026-01-01T00:00:00.000Z" };
}

const categories = [category("c1", "Physics"), category("c2", "Family history"), category("c3", "Äpfel und Birnen")];

describe("conversation_category_store — find_category_by_name", () => {
  it("finds an exact name", () => {
    expect(find_category_by_name(categories, "Physics")?.category_id).toBe("c1");
  });

  it("ignores case", () => {
    expect(find_category_by_name(categories, "physics")?.category_id).toBe("c1");
    expect(find_category_by_name(categories, "FAMILY HISTORY")?.category_id).toBe("c2");
  });

  it("ignores surrounding whitespace and collapses inner whitespace", () => {
    expect(find_category_by_name(categories, "  Family \t history \n")?.category_id).toBe("c2");
  });

  it("applies the same rule to the stored name", () => {
    const untidy = [category("c9", "  Deep   Sea ")];
    expect(find_category_by_name(untidy, "deep sea")?.category_id).toBe("c9");
  });

  it("matches non-ASCII letters case-insensitively", () => {
    expect(find_category_by_name(categories, "ÄPFEL UND BIRNEN")?.category_id).toBe("c3");
    expect(find_category_by_name(categories, "äpfel und birnen")?.category_id).toBe("c3");
  });

  it("returns null for an unknown name", () => {
    expect(find_category_by_name(categories, "Cooking")).toBeNull();
  });

  it("returns null for a blank name", () => {
    expect(find_category_by_name(categories, "")).toBeNull();
    expect(find_category_by_name(categories, "   ")).toBeNull();
  });

  it("returns null when there are no categories", () => {
    expect(find_category_by_name([], "Physics")).toBeNull();
  });
});

describe("conversation_category_store — normalise_category_name", () => {
  it("trims and collapses whitespace while keeping the case", () => {
    expect(normalise_category_name("  Family \t  history \n")).toBe("Family history");
  });

  it("leaves a tidy name unchanged", () => {
    expect(normalise_category_name("Physics")).toBe("Physics");
  });
});
