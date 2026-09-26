import { describe, it, expect, beforeEach } from "vitest";

import { determine_initial_route } from "@src/initial_route";

const api_key_key = "otis_dio_anthropic_api_key";
const flag_key = "otis_dio_onboarding_completion_flag";
const resume_step_key = "otis_dio_onboarding_resume_step";
const active_conversation_id_key = "otis_dio_active_conversation_id";

function store_api_key(): void {
  window.localStorage.setItem(api_key_key, "sk-ant-test");
}

function set_flag(): void {
  window.localStorage.setItem(flag_key, "true");
}

function store_old_roster(): void {
  window.localStorage.setItem("otis_dio_users", JSON.stringify([{ user_id: "u1", username: "Ada" }]));
  window.localStorage.setItem("otis_dio_current_user_id", "u1");
}

describe("determine_initial_route", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("routes to technical_config with an empty localStorage", () => {
    expect(determine_initial_route()).toEqual({ name: "technical_config" });
  });

  it("routes to technical_config with the flag set and no API key stored", () => {
    set_flag();
    expect(determine_initial_route()).toEqual({ name: "technical_config" });
  });

  it("routes to onboarding at language with the API key stored", () => {
    store_api_key();
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  it("routes to onboarding at language with the API key stored and an old roster stored", () => {
    store_api_key();
    store_old_roster();
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  it("resumes at appearance", () => {
    store_api_key();
    window.localStorage.setItem(resume_step_key, "appearance");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "appearance" });
  });

  it("resumes at visual_representation", () => {
    store_api_key();
    window.localStorage.setItem(resume_step_key, "visual_representation");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "visual_representation" });
  });

  it("resumes at welcome", () => {
    store_api_key();
    window.localStorage.setItem(resume_step_key, "welcome");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "welcome" });
  });

  it("resumes at meet_otis", () => {
    store_api_key();
    window.localStorage.setItem(resume_step_key, "meet_otis");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "meet_otis" });
  });

  it('falls back to language for a resume step of "name"', () => {
    store_api_key();
    window.localStorage.setItem(resume_step_key, "name");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  it('falls back to language for a resume step of "language"', () => {
    store_api_key();
    window.localStorage.setItem(resume_step_key, "language");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  it("routes to home with the flag set, ignoring a saved resume step of meet_otis", () => {
    store_api_key();
    set_flag();
    window.localStorage.setItem(resume_step_key, "meet_otis");
    expect(determine_initial_route()).toEqual({ name: "home" });
  });

  it("routes to home with the API key stored and the flag set", () => {
    store_api_key();
    set_flag();
    expect(determine_initial_route()).toEqual({ name: "home" });
  });

  it("routes to the conversation with the flag set and an active conversation id stored", () => {
    store_api_key();
    set_flag();
    window.localStorage.setItem(active_conversation_id_key, "c1");
    expect(determine_initial_route()).toEqual({ name: "conversation" });
  });

  it("treats a flag value other than \"true\" as not set, even with an active conversation id stored", () => {
    store_api_key();
    window.localStorage.setItem(flag_key, "yes");
    window.localStorage.setItem(active_conversation_id_key, "c1");
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });
});
