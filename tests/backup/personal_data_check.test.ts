import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import { is_any_personal_data_stored } from "@src/backup/personal_data_check";
import { validate_stored_meeting } from "@src/storage/meeting_store";
import { put_record } from "@src/storage/seam/database_seam";
import { meetings_store_name } from "@src/storage/indexed_db";
import { write_person_information } from "@src/storage/person_information_store";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("personal_data_check — is_any_personal_data_stored", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await reset_database();
  });

  it("resolves to false with an empty localStorage and a fresh database", async () => {
    expect(await is_any_personal_data_stored()).toBe(false);
  });

  it("resolves to false with the technical configuration keys stored", async () => {
    window.localStorage.setItem("otis_dio_anthropic_api_key", "sk-ant-test");
    window.localStorage.setItem("otis_dio_API_key_removal_flag", "true");
    window.localStorage.setItem("otis_dio_cache_enabled", "true");
    window.localStorage.setItem("otis_dio_cache_TTL", "5m");
    window.localStorage.setItem("otis_dio_otis_model", "x");
    window.localStorage.setItem("otis_dio_otis_reasoning_effort", "x");
    window.localStorage.setItem("otis_dio_model_selection_revealed", "true");
    expect(await is_any_personal_data_stored()).toBe(false);
  });

  it("resolves to false with the console logging flag and a dev gallery key stored", async () => {
    window.localStorage.setItem("otis_dio_logging_enabled", "true");
    window.localStorage.setItem("otis_dio_thinking_visuals_gallery/settings/x", "{}");
    expect(await is_any_personal_data_stored()).toBe(false);
  });

  it("resolves to true with the language preference stored", async () => {
    window.localStorage.setItem("otis_dio_language", "en");
    expect(await is_any_personal_data_stored()).toBe(true);
  });

  it("resolves to true with the onboarding completion flag set", async () => {
    window.localStorage.setItem("otis_dio_onboarding_completion_flag", "true");
    expect(await is_any_personal_data_stored()).toBe(true);
  });

  it("resolves to true with an onboarding resume step stored", async () => {
    window.localStorage.setItem("otis_dio_onboarding_resume_step", "appearance");
    expect(await is_any_personal_data_stored()).toBe(true);
  });

  it("resolves to true with an old roster stored", async () => {
    window.localStorage.setItem("otis_dio_users", JSON.stringify([{ user_id: "u1", username: "Ada" }]));
    window.localStorage.setItem("otis_dio_current_user_id", "u1");
    expect(await is_any_personal_data_stored()).toBe(true);
  });

  it("resolves to true with a wrapped meeting stored and an empty localStorage", async () => {
    await put_record({
      store_name: meetings_store_name,
      record: {
        meeting_kind: "meet_otis",
        wrapped: true,
        created_at: "2026-01-01T00:00:00.000Z",
        turns: [
          {
            turn_id: "t1",
            wraps: true,
            created_at: "2026-01-01T00:00:00.000Z",
            user_message: "hi",
            messages: [],
            message_id: null,
          },
        ],
      },
      validate: validate_stored_meeting,
    });
    expect(await is_any_personal_data_stored()).toBe(true);
  });

  it("resolves to true with the person information stored as an empty string, and an empty localStorage", async () => {
    await write_person_information("");
    expect(await is_any_personal_data_stored()).toBe(true);
  });

  it("resolves to false with a localStorage key lacking the storage prefix", async () => {
    window.localStorage.setItem("otis_x", "1");
    expect(await is_any_personal_data_stored()).toBe(false);
  });
});
