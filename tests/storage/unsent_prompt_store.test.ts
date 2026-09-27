import { describe, it, expect, beforeEach } from "vitest";

import {
  read_unsent_prompt,
  remove_unsent_prompt,
  save_unsent_prompt,
} from "@src/storage/unsent_prompt_store";

describe("unsent_prompt_store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('save_unsent_prompt("c1", "hello") stores the string "hello", and read_unsent_prompt("c1") answers it', () => {
    save_unsent_prompt("c1", "hello");
    expect(window.localStorage.getItem("otis_dio_unsent_prompt_c1")).toBe("hello");
    expect(read_unsent_prompt("c1")).toBe("hello");
  });

  it("with no entry for a conversation, read_unsent_prompt answers null", () => {
    expect(read_unsent_prompt("c1")).toBeNull();
  });

  it("saving a whitespace-only text after a real one removes the entry", () => {
    save_unsent_prompt("c1", "hello");
    save_unsent_prompt("c1", "   ");
    expect(window.localStorage.getItem("otis_dio_unsent_prompt_c1")).toBeNull();
  });

  it("save_unsent_prompt followed by remove_unsent_prompt leaves the entry absent", () => {
    save_unsent_prompt("c1", "hello");
    remove_unsent_prompt("c1");
    expect(window.localStorage.getItem("otis_dio_unsent_prompt_c1")).toBeNull();
  });

  it("removing one conversation's unsent prompt leaves another conversation's entry untouched", () => {
    save_unsent_prompt("c1", "one");
    save_unsent_prompt("c2", "two");
    remove_unsent_prompt("c1");
    expect(window.localStorage.getItem("otis_dio_unsent_prompt_c2")).toBe("two");
  });
});
