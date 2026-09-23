import { describe, it, expect, beforeEach } from "vitest";

import { determine_initial_route } from "@src/initial_route";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import {
  save_onboarding_resume_step,
  set_active_conversation_pointer,
} from "@src/storage/session_state_store";
import { create_user } from "@src/storage/user_store";

describe("determine_initial_route", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("requires the API key before anything else", () => {
    expect(determine_initial_route()).toEqual({ name: "technical_config" });
  });

  it("requires the API key ahead of a saved onboarding resume step", () => {
    create_user("Robin");
    save_onboarding_resume_step("meet_otis");
    expect(determine_initial_route()).toEqual({ name: "technical_config" });
  });

  it("begins onboarding at the language step once the key is set but no user exists", () => {
    write_stored_api_key("sk-ant-test");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  it("lands on Home with a key and a user but no active conversation", () => {
    write_stored_api_key("sk-ant-test");
    create_user("Robin");
    expect(determine_initial_route()).toEqual({ name: "home" });
  });

  it("resumes the conversation when the active-conversation pointer is set", () => {
    write_stored_api_key("sk-ant-test");
    create_user("Robin");
    set_active_conversation_pointer("conversation-123");
    expect(determine_initial_route()).toEqual({ name: "conversation" });
  });

  it("lands a promoted user back on their unfinished onboarding step", () => {
    write_stored_api_key("sk-ant-test");
    create_user("Robin");
    save_onboarding_resume_step("meet_otis");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "meet_otis" });
  });

  it("prefers the unfinished onboarding step over an active conversation", () => {
    write_stored_api_key("sk-ant-test");
    create_user("Robin");
    set_active_conversation_pointer("conversation-123");
    save_onboarding_resume_step("meet_otis");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "meet_otis" });
  });

  it("ignores a stored step that is not a real post-promotion onboarding step", () => {
    write_stored_api_key("sk-ant-test");
    create_user("Robin");
    save_onboarding_resume_step("language");
    expect(determine_initial_route()).toEqual({ name: "home" });
  });
});
