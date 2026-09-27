import { describe, it, expect, beforeEach } from "vitest";

import {
  accumulate_watch_time,
  add_watch_time,
  read_watch_time_by_world,
} from "@src/storage/watch_time_by_world_store";
import { Storage_failure } from "@src/storage/seam/storage_failure";

describe("watch_time_by_world_store — read_watch_time_by_world", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("with the entry absent, answers an empty object", () => {
    expect(read_watch_time_by_world()).toEqual({});
  });

  it('with the entry holding {"clouds_in_the_sky":"a"}, throws Storage_failure at field "clouds_in_the_sky"', () => {
    window.localStorage.setItem("otis_dio_watch_time_by_world", JSON.stringify({ clouds_in_the_sky: "a" }));
    expect(() => read_watch_time_by_world()).toThrow(Storage_failure);
    try {
      read_watch_time_by_world();
      expect.unreachable("read_watch_time_by_world must throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Storage_failure);
      expect((error as Storage_failure).location).toBe(
        'the storage entry "otis_dio_watch_time_by_world", field "clouds_in_the_sky"',
      );
    }
  });
});

describe("watch_time_by_world_store — add_watch_time", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("after adding 500 ms, read_watch_time_by_world answers that total", () => {
    add_watch_time("clouds_in_the_sky", 500);
    expect(read_watch_time_by_world()).toEqual({ clouds_in_the_sky: 500 });
  });

  it("after adding 500 ms and then 250 ms, the total is 750", () => {
    add_watch_time("clouds_in_the_sky", 500);
    add_watch_time("clouds_in_the_sky", 250);
    expect(read_watch_time_by_world()).toEqual({ clouds_in_the_sky: 750 });
  });

  it("adding 0 ms to an absent entry leaves the entry absent", () => {
    add_watch_time("clouds_in_the_sky", 0);
    expect(window.localStorage.getItem("otis_dio_watch_time_by_world")).toBeNull();
  });

  it("adding -10 ms after adding 500 ms leaves the total at 500", () => {
    add_watch_time("clouds_in_the_sky", 500);
    add_watch_time("clouds_in_the_sky", -10);
    expect(read_watch_time_by_world()).toEqual({ clouds_in_the_sky: 500 });
  });

  it("accumulating watch time for two worlds keeps their totals separate", () => {
    add_watch_time("clouds_in_the_sky", 5000);
    add_watch_time("clouds_in_the_sky", 2000);
    add_watch_time("away", 1000);
    expect(read_watch_time_by_world()).toEqual({ clouds_in_the_sky: 7000, away: 1000 });
  });

  it('with the entry holding "not json", add_watch_time throws Storage_failure and leaves the entry unchanged', () => {
    window.localStorage.setItem("otis_dio_watch_time_by_world", "not json");
    expect(() => add_watch_time("clouds_in_the_sky", 500)).toThrow(Storage_failure);
    expect(window.localStorage.getItem("otis_dio_watch_time_by_world")).toBe("not json");
  });
});

describe("watch_time_by_world_store — accumulate_watch_time", () => {
  it("returns the same reference when the duration is 0", () => {
    const totals = { x: 100 };
    expect(accumulate_watch_time(totals, "x", 0)).toBe(totals);
  });

  it("returns the same reference when the duration is negative", () => {
    const totals = { clouds_in_the_sky: 10000 };
    expect(accumulate_watch_time(totals, "clouds_in_the_sky", -500)).toBe(totals);
  });

  it("adds a new world to an empty totals object", () => {
    expect(accumulate_watch_time({}, "clouds_in_the_sky", 5000)).toEqual({ clouds_in_the_sky: 5000 });
  });

  it("adds to an existing world's total and leaves another world untouched", () => {
    const totals = { clouds_in_the_sky: 10000, away: 2000 };
    expect(accumulate_watch_time(totals, "clouds_in_the_sky", 3000)).toEqual({
      clouds_in_the_sky: 13000,
      away: 2000,
    });
  });
});
