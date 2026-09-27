import { describe, it, expect, beforeEach } from "vitest";

import {
  clear_active_conversation_id,
  read_active_conversation_id,
  set_active_conversation_id,
} from "@src/storage/active_conversation_id_store";

describe("active_conversation_id_store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("with the entry absent, read_active_conversation_id() answers null", () => {
    expect(read_active_conversation_id()).toBeNull();
  });

  it('set_active_conversation_id("c1") stores the string "c1", and read_active_conversation_id() answers it', () => {
    set_active_conversation_id("c1");
    expect(window.localStorage.getItem("otis_dio_active_conversation_id")).toBe("c1");
    expect(read_active_conversation_id()).toBe("c1");
  });

  it("set_active_conversation_id followed by clear_active_conversation_id leaves the entry absent", () => {
    set_active_conversation_id("c1");
    clear_active_conversation_id();
    expect(window.localStorage.getItem("otis_dio_active_conversation_id")).toBeNull();
  });
});
