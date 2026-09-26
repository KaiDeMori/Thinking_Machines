import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import {
  build_thinking_visual_context,
  parse_salient_words,
  read_listener_taste,
} from "@src/thinking_visuals/thinking_visual_content";
import { write_notebook_page } from "@src/storage/notebook_store";
import { write_person_information } from "@src/storage/person_information_store";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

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
  beforeEach(async () => {
    window.localStorage.clear();
    await reset_database();
  });

  it("reads no taste with an empty localStorage and a fresh database", async () => {
    expect(await read_listener_taste()).toBe("");
  });

  it("with the person information 'P' stored and an empty localStorage, resolves to 'P'", async () => {
    await write_person_information("P");

    expect(await read_listener_taste()).toBe("P");
  });

  it("joins the person information and the Listening page", async () => {
    await write_person_information("calm");
    await write_notebook_page("Listening", "jazz");
    await write_notebook_page("Other", "x");

    expect(await read_listener_taste()).toBe("calm\n\njazz");
  });
});
