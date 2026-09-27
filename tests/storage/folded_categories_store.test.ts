import { describe, it, expect, beforeEach } from "vitest";

import { read_folded_categories, set_category_folded } from "@src/storage/folded_categories_store";
import { Storage_failure } from "@src/storage/seam/storage_failure";

describe("folded_categories_store — read_folded_categories", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("with the entry absent, answers an empty array", () => {
    expect(read_folded_categories()).toEqual([]);
  });

  it("with the entry holding [], answers an empty array", () => {
    window.localStorage.setItem("otis_dio_folded_categories", "[]");
    expect(read_folded_categories()).toEqual([]);
  });

  it('with the entry holding [1], throws Storage_failure at field "[0]"', () => {
    window.localStorage.setItem("otis_dio_folded_categories", "[1]");
    expect(() => read_folded_categories()).toThrow(Storage_failure);
    try {
      read_folded_categories();
      expect.unreachable("read_folded_categories must throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Storage_failure);
      expect((error as Storage_failure).location).toBe(
        'the storage entry "otis_dio_folded_categories", field "[0]"',
      );
    }
  });
});

describe("folded_categories_store — set_category_folded", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('set_category_folded("a", true) stores the JSON text ["a"]', () => {
    set_category_folded("a", true);
    expect(window.localStorage.getItem("otis_dio_folded_categories")).toBe(JSON.stringify(["a"]));
  });

  it('set_category_folded("a", true) called twice leaves "a" the sole folded category', () => {
    set_category_folded("a", true);
    set_category_folded("a", true);
    expect(read_folded_categories()).toEqual(["a"]);
  });

  it("folding a then b answers both in order", () => {
    set_category_folded("a", true);
    set_category_folded("b", true);
    expect(read_folded_categories()).toEqual(["a", "b"]);
  });

  it("folding a and b and then unfolding a leaves only b", () => {
    set_category_folded("a", true);
    set_category_folded("b", true);
    set_category_folded("a", false);
    expect(read_folded_categories()).toEqual(["b"]);
  });

  it("folding and then unfolding the only category leaves the entry absent", () => {
    set_category_folded("a", true);
    set_category_folded("a", false);
    expect(window.localStorage.getItem("otis_dio_folded_categories")).toBeNull();
  });

  it('set_category_folded("a", false) on an absent entry leaves it absent', () => {
    set_category_folded("a", false);
    expect(window.localStorage.getItem("otis_dio_folded_categories")).toBeNull();
  });

  it('with the entry holding "not json", set_category_folded throws Storage_failure and leaves the entry unchanged', () => {
    window.localStorage.setItem("otis_dio_folded_categories", "not json");
    expect(() => set_category_folded("a", true)).toThrow(Storage_failure);
    expect(window.localStorage.getItem("otis_dio_folded_categories")).toBe("not json");
  });
});
