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
    const request = indexedDB.deleteDatabase("thinking_machines");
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

// A meeting of one turn, wrapped or not, next to the person information and one notebook page of the same user.
async function seed_meeting_with_person_information_and_notebook(user_id: string, wrapped: boolean): Promise<void> {
  await commit_meeting_turn({
    user_id,
    meeting_kind: "meet_otis",
    turn: turn(),
    closes_meeting: wrapped,
    staged_steps: [],
  });
  await seed_person_information_and_notebook(user_id);
}

async function seed_person_information_and_notebook(user_id: string): Promise<void> {
  await write_person_information(user_id, "curious and warm");
  await write_notebook_page(user_id, "Impressions", "first impressions");
}

describe("unwrapped_meeting_discard — discard_unwrapped_meeting", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("deletes an unwrapped meeting together with the user's person information and notebook, and returns null", async () => {
    await seed_meeting_with_person_information_and_notebook("u1", false);

    expect(await discard_unwrapped_meeting("u1", "meet_otis")).toBeNull();

    expect(await read_meeting("u1", "meet_otis")).toBeNull();
    expect(await read_person_information("u1")).toBeNull();
    expect(await read_notebook("u1")).toBeNull();
  });

  it("returns a wrapped meeting and leaves it, the person information, and the notebook in place", async () => {
    await seed_meeting_with_person_information_and_notebook("u1", true);

    const surviving_meeting = await discard_unwrapped_meeting("u1", "meet_otis");

    expect(surviving_meeting?.wrapped).toBe(true);
    expect(surviving_meeting?.turns).toHaveLength(1);
    expect((await read_meeting("u1", "meet_otis"))?.wrapped).toBe(true);
    expect(await read_person_information("u1")).toBe("curious and warm");
    expect((await read_notebook("u1"))?.pages).toEqual({ Impressions: "first impressions" });
  });

  it("with no meeting record, returns null and leaves the person information and the notebook in place", async () => {
    await seed_person_information_and_notebook("u1");

    expect(await discard_unwrapped_meeting("u1", "meet_otis")).toBeNull();

    expect(await read_person_information("u1")).toBe("curious and warm");
    expect((await read_notebook("u1"))?.pages).toEqual({ Impressions: "first impressions" });
  });

  it("leaves another user's unwrapped meeting, person information, and notebook in place", async () => {
    await seed_meeting_with_person_information_and_notebook("u1", false);
    await seed_meeting_with_person_information_and_notebook("u2", false);

    await discard_unwrapped_meeting("u1", "meet_otis");

    expect((await read_meeting("u2", "meet_otis"))?.turns).toHaveLength(1);
    expect(await read_person_information("u2")).toBe("curious and warm");
    expect((await read_notebook("u2"))?.pages).toEqual({ Impressions: "first impressions" });
  });
});
