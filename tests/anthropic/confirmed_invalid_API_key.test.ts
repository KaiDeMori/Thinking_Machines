import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import {
  anthropic_api_key_storage_key,
  read_API_key_removal_flag,
  read_stored_api_key,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import { create_user, update_current_user } from "@src/storage/user_store";

// APIError.makeMessage prefixes the given message with the status code whenever status is truthy, and status is the field remove_confirmed_invalid_API_key and classify_request_failure both read — the raw message text is never asserted on here.
function api_error(status: number | undefined, message = "denied"): APIError {
  return new Anthropic.APIError(status, undefined, message, undefined, null);
}

describe("remove_confirmed_invalid_API_key", () => {
  let alert_spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.localStorage.clear();
    alert_spy = vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    alert_spy.mockRestore();
  });

  it("clears the stored key entirely (not to an empty string) on a matching HTTP 401", () => {
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(read_stored_api_key()).toBeNull();
    expect(window.localStorage.getItem(anthropic_api_key_storage_key)).toBeNull();
  });

  it("alerts once with the English text for a current user whose language is English", () => {
    create_user("Robin");
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(alert_spy).toHaveBeenCalledTimes(1);
    expect(alert_spy).toHaveBeenCalledWith(UI_strings_english.technical_config.API_key_removed_alert);
  });

  it("alerts once with the German text for a current user whose language is deutsch", () => {
    create_user("Robin");
    update_current_user({ language: "deutsch" });
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(alert_spy).toHaveBeenCalledTimes(1);
    expect(alert_spy).toHaveBeenCalledWith(UI_strings_deutsch.technical_config.API_key_removed_alert);
  });

  it("leaves a different stored key untouched and alerts nothing when the caught key does not match it", () => {
    write_stored_api_key("K2");
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(read_stored_api_key()).toBe("K2");
    expect(alert_spy).not.toHaveBeenCalled();
  });

  it("stays null and alerts nothing when no key is stored", () => {
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(read_stored_api_key()).toBeNull();
    expect(alert_spy).not.toHaveBeenCalled();
  });

  it("leaves the stored key untouched and alerts nothing on HTTP 403", () => {
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(403));
    expect(read_stored_api_key()).toBe("K");
    expect(alert_spy).not.toHaveBeenCalled();
  });

  it.each([429, 500, 400, 404])(
    "leaves the stored key untouched and alerts nothing on HTTP %i",
    (status) => {
      write_stored_api_key("K");
      remove_confirmed_invalid_API_key("K", api_error(status));
      expect(read_stored_api_key()).toBe("K");
      expect(alert_spy).not.toHaveBeenCalled();
    },
  );

  it("leaves the stored key untouched and alerts nothing on an APIError with no HTTP status", () => {
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(undefined));
    expect(read_stored_api_key()).toBe("K");
    expect(alert_spy).not.toHaveBeenCalled();
  });

  it("leaves the stored key untouched and alerts nothing on a plain TypeError", () => {
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", new TypeError("not an APIError"));
    expect(read_stored_api_key()).toBe("K");
    expect(alert_spy).not.toHaveBeenCalled();
  });

  it("sets the API key removal flag on a matching HTTP 401", () => {
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(read_API_key_removal_flag()).toBe(true);
  });

  it("leaves the API key removal flag unset on HTTP 403", () => {
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(403));
    expect(read_API_key_removal_flag()).toBe(false);
  });

  it("leaves the API key removal flag unset on HTTP 401 for a key other than the stored one", () => {
    write_stored_api_key("K2");
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(read_API_key_removal_flag()).toBe(false);
  });

  it("removes the entry and alerts exactly once when two HTTP 401s for the same key arrive in a row", () => {
    write_stored_api_key("K");
    remove_confirmed_invalid_API_key("K", api_error(401));
    remove_confirmed_invalid_API_key("K", api_error(401));
    expect(read_stored_api_key()).toBeNull();
    expect(alert_spy).toHaveBeenCalledTimes(1);
  });
});
