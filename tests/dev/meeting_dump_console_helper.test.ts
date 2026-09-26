import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import { install_meeting_dump_console_helper } from "@src/dev/meeting_dump_console_helper";
import { install_otis_console } from "@src/dev/otis_console";
import { meetings_store_name } from "@src/storage/indexed_db";
import { validate_stored_meeting } from "@src/storage/meeting_store";
import { put_record } from "@src/storage/seam/database_seam";

function otis_console(): { dump_meetings: () => Promise<void> } {
  return (window as unknown as { otis: { dump_meetings: () => Promise<void> } }).otis;
}

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("meeting_dump_console_helper — otis.dump_meetings", () => {
  beforeEach(async () => {
    await reset_database();
    install_meeting_dump_console_helper();
    install_otis_console();
  });

  it("with an unwrapped meeting of one turn stored, logs a text whose first line names it open", async () => {
    await put_record({
      store_name: meetings_store_name,
      record: {
        meeting_kind: "meet_otis",
        wrapped: false,
        created_at: "2026-01-01T00:00:00.000Z",
        turns: [
          {
            turn_id: "t1",
            user_message: "hi",
            wraps: false,
            created_at: "2026-01-01T00:00:00.000Z",
            messages: [{ role: "assistant", content: "hello" } as Message_param],
            message_id: "m1",
          },
        ],
      },
      validate: validate_stored_meeting,
    });
    const log_spy = vi.spyOn(console, "log").mockImplementation(() => {});

    await otis_console().dump_meetings();

    const logged_text = log_spy.mock.calls[0]![0] as string;
    expect(logged_text.split("\n")[0]).toBe("══ meet_otis — 1 turn(s), open ══");
    log_spy.mockRestore();
  });
});
