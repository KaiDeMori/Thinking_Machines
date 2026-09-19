import { describe, it, expect, beforeEach } from "vitest";

import {
  build_thinking_visual_context,
  parse_salient_words,
  read_listener_taste,
} from "@src/thinking_visuals/thinking_visual_content";

describe("thinking_visual_content — parse_salient_words", () => {
  it("splits a one-per-line list into clean words", () => {
    expect(parse_salient_words("dawn\nharbour\nslow tide\n")).toEqual(["dawn", "harbour", "slow tide"]);
  });

  it("tolerates list markers, commas, and blank lines", () => {
    expect(parse_salient_words("1. dawn\n- harbour,  tide\n\n* salt")).toEqual([
      "dawn",
      "harbour",
      "tide",
      "salt",
    ]);
  });

  it("caps the number of words so the scene stays calm", () => {
    const many = Array.from({ length: 12 }, (_unused, index) => `word${index}`).join("\n");
    expect(parse_salient_words(many).length).toBe(7);
  });
});

describe("thinking_visual_content — graceful degradation", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("yields no salient words with no API key or active conversation", async () => {
    const context = build_thinking_visual_context();
    expect(await context.request_salient_words()).toEqual([]);
  });

  it("always offers a static away invitation", async () => {
    const context = build_thinking_visual_context();
    expect(await context.request_away_hint()).toBeTruthy();
  });

  it("always offers a static soundscape suggestion", async () => {
    const context = build_thinking_visual_context();
    expect(await context.request_soundscape()).toBeTruthy();
  });
});

describe("thinking_visual_content — read_listener_taste", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads no taste with no current user", async () => {
    expect(await read_listener_taste()).toBe("");
  });
});
