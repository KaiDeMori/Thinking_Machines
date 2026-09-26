import "fake-indexeddb/auto";

import { describe, it, expect } from "vitest";

import {
  all_custom_styles,
  save_new_custom_style,
  select_world_styles,
  update_custom_style,
  type Custom_style_entry,
} from "@src/thinking_visuals/custom_styles";
import { custom_styles_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";

function entry(overrides: Partial<Custom_style_entry>): Custom_style_entry {
  return {
    style_id: "s",
    world_id: "clouds_in_the_sky",
    display_name: "n",
    created_at: "2026-01-01T00:00:00.000Z",
    origin: "custom",
    image_url: "",
    settings: {},
    ...overrides,
  };
}

describe("custom_styles — select_world_styles", () => {
  it("keeps only the given world's styles", () => {
    const all = [
      entry({ style_id: "a", world_id: "clouds_in_the_sky" }),
      entry({ style_id: "b", world_id: "fractal_clouds" }),
    ];
    expect(select_world_styles(all, "clouds_in_the_sky").map((selected) => selected.style_id)).toEqual([
      "a",
    ]);
  });

  it("orders by creation time ascending", () => {
    const all = [
      entry({ style_id: "late", created_at: "2026-02-01T00:00:00.000Z" }),
      entry({ style_id: "early", created_at: "2026-01-01T00:00:00.000Z" }),
    ];
    expect(select_world_styles(all, "clouds_in_the_sky").map((selected) => selected.style_id)).toEqual([
      "early",
      "late",
    ]);
  });
});

async function get_raw_record(key: IDBValidKey): Promise<Record<string, unknown>> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<Record<string, unknown>>((resolve, reject) => {
      const transaction = database.transaction(custom_styles_store_name, "readonly");
      const request = transaction.objectStore(custom_styles_store_name).get(key);
      request.onsuccess = () => resolve(request.result as Record<string, unknown>);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function saved_style(hotkey: string | undefined): Promise<Custom_style_entry> {
  return save_new_custom_style({
    user_id: "u1",
    world_id: "clouds_in_the_sky",
    display_name: "Flowery hill",
    hotkey,
    settings: { target_cloud_count: 9 },
    image_blob: new Blob(["x"], { type: "image/webp" }),
  });
}

function cached_entry(style_id: string): Custom_style_entry | undefined {
  return all_custom_styles().find((candidate) => candidate.style_id === style_id);
}

describe("custom_styles — the hotkey", () => {
  it("save_new_custom_style returns and stores the hotkey", async () => {
    const saved = await saved_style("q");
    expect(saved.hotkey).toBe("q");
    expect((await get_raw_record(saved.style_id)).hotkey).toBe("q");
  });

  it("update_custom_style with an undefined hotkey removes it from the stored record and the cache", async () => {
    const saved = await saved_style("q");
    await update_custom_style(saved.style_id, { hotkey: undefined, image_blob: new Blob(["y"], { type: "image/webp" }) });
    expect(Object.hasOwn(await get_raw_record(saved.style_id), "hotkey")).toBe(false);
    expect(cached_entry(saved.style_id)?.hotkey).toBeUndefined();
  });

  it("update_custom_style with a new hotkey stores it and shows it in the cache", async () => {
    const saved = await saved_style("q");
    await update_custom_style(saved.style_id, { hotkey: "z", image_blob: new Blob(["y"], { type: "image/webp" }) });
    expect((await get_raw_record(saved.style_id)).hotkey).toBe("z");
    expect(cached_entry(saved.style_id)?.hotkey).toBe("z");
  });
});
