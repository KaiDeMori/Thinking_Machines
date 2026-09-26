import "fake-indexeddb/auto";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@src/thinking_visuals/custom_style_dialog", () => ({ open_custom_style_dialog: vi.fn() }));

import { begin_save_new } from "@src/thinking_visuals/custom_style_controller";
import { open_custom_style_dialog } from "@src/thinking_visuals/custom_style_dialog";
import { custom_styles_store_name, open_personal_data_database } from "@src/storage/indexed_db";

const dialog_mock = vi.mocked(open_custom_style_dialog);

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

// Reads the raw records, bypassing validate_stored_custom_style: jsdom's fake-indexeddb does not hand a stored Blob back as an instance of Blob, so a validated read of a real image_blob always fails here, independent of this store or this step.
async function get_all_raw_records(): Promise<Record<string, unknown>[]> {
  const database = await open_personal_data_database();
  try {
    return await new Promise<Record<string, unknown>[]>((resolve, reject) => {
      const transaction = database.transaction(custom_styles_store_name, "readonly");
      const request = transaction.objectStore(custom_styles_store_name).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

describe("custom_style_controller — begin_save_new lands a real record", () => {
  beforeEach(async () => {
    await reset_database();
    dialog_mock.mockReset();
  });

  it("answers a saved outcome whose style_id matches the one raw record landed in the store", async () => {
    dialog_mock.mockResolvedValue({
      action: "save",
      display_name: "Mine",
      hotkey: undefined,
      image_blob: new Blob(["x"], { type: "image/webp" }),
    });

    const outcome = await begin_save_new(document.body, "fractal_clouds", {});

    expect(outcome.kind).toBe("saved");
    const stored = await get_all_raw_records();
    expect(stored).toHaveLength(1);
    expect((outcome as { kind: "saved"; style_id: string }).style_id).toBe(stored[0].style_id);
  });
});
