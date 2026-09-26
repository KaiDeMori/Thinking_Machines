import { describe, it, expect, beforeEach } from "vitest";

import {
  read_onboarding_completion_flag,
  set_onboarding_completion_flag,
} from "@src/storage/onboarding_completion_flag_store";
import { read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";

describe("onboarding_completion_flag_store — read_onboarding_completion_flag", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("answers false with an empty localStorage", () => {
    expect(read_onboarding_completion_flag()).toBe(false);
  });

  it("answers true with the flag set", () => {
    window.localStorage.setItem("otis_dio_onboarding_completion_flag", "true");
    expect(read_onboarding_completion_flag()).toBe(true);
  });

  it('answers false for the stored value "yes"', () => {
    window.localStorage.setItem("otis_dio_onboarding_completion_flag", "yes");
    expect(read_onboarding_completion_flag()).toBe(false);
  });

  it('answers false for the stored value "TRUE"', () => {
    window.localStorage.setItem("otis_dio_onboarding_completion_flag", "TRUE");
    expect(read_onboarding_completion_flag()).toBe(false);
  });
});

describe("onboarding_completion_flag_store — set_onboarding_completion_flag", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('writes "true" to the storage entry', () => {
    set_onboarding_completion_flag();
    expect(window.localStorage.getItem("otis_dio_onboarding_completion_flag")).toBe("true");
  });

  it("is picked up by the Backup", () => {
    set_onboarding_completion_flag();
    expect(read_backed_up_local_storage()).toMatchObject({ otis_dio_onboarding_completion_flag: "true" });
  });
});
