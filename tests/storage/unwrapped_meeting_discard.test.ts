import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import { read_meeting, type Complete_meeting_turn } from "@src/storage/meeting_store";
import { commit_meeting_turn } from "@src/storage/meeting_turn_commit";
import { read_notebook, write_notebook_page } from "@src/storage/notebook_store";
import { read_person_information, write_person_information } from "@src/storage/person_information_store";
import { discard_unwrapped_meeting } from "@src/storage/unwrapped_meeting_discard";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

function turn(): Complete_meeting_turn {
  return {
    turn_id: "turn-1",
    user_message: "hello",
    wraps: false,
    created_at: "2026-01-01T00:00:00.000Z",
    messages: [{ role: "assistant", content: "hi" } as Message_param],
    message_id: "msg-1",
  };
}

// A meeting of one turn, wrapped or not, next to the person information and one notebook page.
async function seed_meeting_with_person_information_and_notebook(wrapped: boolean): Promise<void> {
  await commit_meeting_turn({
    meeting_kind: "meet_otis",
    turn: turn(),
    closes_meeting: wrapped,
    staged_steps: [],
  });
  await seed_person_information_and_notebook();
}

async function seed_person_information_and_notebook(): Promise<void> {
  await write_person_information("curious and warm");
  await write_notebook_page("Impressions", "first impressions");
}

describe("unwrapped_meeting_discard — discard_unwrapped_meeting", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("with no meeting stored, answers null", async () => {
    expect(await discard_unwrapped_meeting("meet_otis")).toBeNull();
  });

  it("deletes an unwrapped meeting together with the notebook and the person information, and returns null", async () => {
    await seed_meeting_with_person_information_and_notebook(false);

    expect(await discard_unwrapped_meeting("meet_otis")).toBeNull();

    expect(await read_meeting("meet_otis")).toBeNull();
    expect(await read_person_information()).toBeNull();
    expect(await read_notebook()).toBeNull();
  });

  it("returns a wrapped meeting and leaves it, the person information, and the notebook in place", async () => {
    await seed_meeting_with_person_information_and_notebook(true);

    const surviving_meeting = await discard_unwrapped_meeting("meet_otis");

    expect(surviving_meeting?.wrapped).toBe(true);
    expect(surviving_meeting?.turns).toHaveLength(1);
    expect((await read_meeting("meet_otis"))?.wrapped).toBe(true);
    expect(await read_person_information()).toBe("curious and warm");
    expect((await read_notebook())?.pages).toEqual({ Impressions: "first impressions" });
  });

  it("with no meeting record, returns null and leaves the person information and the notebook in place", async () => {
    await seed_person_information_and_notebook();

    expect(await discard_unwrapped_meeting("meet_otis")).toBeNull();

    expect(await read_person_information()).toBe("curious and warm");
    expect((await read_notebook())?.pages).toEqual({ Impressions: "first impressions" });
  });
});
