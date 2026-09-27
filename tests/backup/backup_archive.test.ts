import { describe, it, expect } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

import {
  Backup_archive_error,
  Backup_format_version_error,
  backup_format_name,
  backup_format_version,
  build_backup_archive,
  parse_backup_archive,
  type Persisted_state,
} from "@src/backup/backup_archive";

const created_at = new Date("2026-09-18T12:05:00.000Z");
const png_bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

function sample_state(): Persisted_state {
  return {
    local_storage: {
      otis_dio_theme: "dark",
      otis_dio_wide_column: "true",
    },
    object_stores: {
      conversations: [
        {
          conversation_id: "t1",
          turns: [{ turn_id: "x", messages: [{ role: "user", content: "hi ☁ 😀" }], message_id: null }],
        },
      ],
      notebooks: [],
      custom_styles: [
        {
          style_id: "s1",
          image_blob: new Blob([png_bytes], { type: "image/png" }),
          settings: { density: 0.5, layers: [1, 2] },
        },
        { style_id: "s2", image_blob: new Blob([new Uint8Array([9, 9])], { type: "" }), settings: {} },
      ],
    },
  };
}

function manifest_bytes(overrides: Record<string, unknown> = {}): Uint8Array {
  return strToU8(
    JSON.stringify({
      format: backup_format_name,
      format_version: backup_format_version,
      created_at: created_at.toISOString(),
      ...overrides,
    }),
  );
}

function archive_with(files: Record<string, Uint8Array>): Uint8Array {
  return zipSync({ "manifest.json": manifest_bytes(), "local_storage.json": strToU8("{}"), ...files });
}

async function caught(action: () => unknown): Promise<unknown> {
  try {
    await action();
  } catch (error) {
    return error;
  }
  throw new Error("expected the action to throw");
}

function expect_archive_error(error: unknown, failure: Backup_archive_error["failure"]): Backup_archive_error {
  expect(error).toBeInstanceOf(Backup_archive_error);
  expect((error as Backup_archive_error).failure).toBe(failure);
  return error as Backup_archive_error;
}

async function bytes_of(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

describe("backup_archive — build_backup_archive", () => {
  it("lays the archive out as a manifest, the localStorage entries, one file per store, and one file per blob", async () => {
    const files = unzipSync(await build_backup_archive(sample_state(), created_at));
    expect(Object.keys(files).sort()).toEqual([
      "blobs/0001.png",
      "blobs/0002.bin",
      "indexed_db/conversations.json",
      "indexed_db/custom_styles.json",
      "indexed_db/notebooks.json",
      "local_storage.json",
      "manifest.json",
    ]);
  });

  it("writes the manifest with the format name, the format version, and the creation time", async () => {
    const files = unzipSync(await build_backup_archive(sample_state(), created_at));
    expect(JSON.parse(strFromU8(files["manifest.json"]!))).toEqual({
      format: backup_format_name,
      format_version: backup_format_version,
      created_at: created_at.toISOString(),
    });
  });

  it("stores a blob verbatim under its media subtype and leaves a typed reference in the record", async () => {
    const files = unzipSync(await build_backup_archive(sample_state(), created_at));
    expect(Array.from(files["blobs/0001.png"]!)).toEqual(Array.from(png_bytes));
    const styles = JSON.parse(strFromU8(files["indexed_db/custom_styles.json"]!)) as Array<Record<string, unknown>>;
    expect(styles[0]!.image_blob).toEqual({ OTIS_blob_reference: "blobs/0001.png", media_type: "image/png" });
    expect(styles[0]!.settings).toEqual({ density: 0.5, layers: [1, 2] });
  });

  it("falls back to a .bin name for a blob without a media type", async () => {
    const files = unzipSync(await build_backup_archive(sample_state(), created_at));
    const styles = JSON.parse(strFromU8(files["indexed_db/custom_styles.json"]!)) as Array<Record<string, unknown>>;
    expect(styles[1]!.image_blob).toEqual({ OTIS_blob_reference: "blobs/0002.bin", media_type: "" });
  });

  it("drops undefined and keeps null inside a record, as JSON does", async () => {
    const state: Persisted_state = {
      local_storage: {},
      object_stores: { tool_results: [{ turn_id: "x", result: { a: undefined, b: null } }] },
    };
    const files = unzipSync(await build_backup_archive(state, created_at));
    expect(JSON.parse(strFromU8(files["indexed_db/tool_results.json"]!))).toEqual([
      { turn_id: "x", result: { b: null } },
    ]);
  });

  it("refuses a Date inside a record, naming where it sits", async () => {
    const state: Persisted_state = {
      local_storage: {},
      object_stores: { conversations: [{ conversation_id: "t", created: new Date() }] },
    };
    const error = expect_archive_error(await caught(() => build_backup_archive(state, created_at)), "unsupported_value");
    expect(error.message).toContain("conversations[0].created");
    expect(error.message).toContain("Date");
  });

  it("refuses a Map nested deep inside a record, naming the path", async () => {
    const state: Persisted_state = {
      local_storage: {},
      object_stores: { conversations: [{ nested: { list: [new Map()] } }] },
    };
    const error = expect_archive_error(await caught(() => build_backup_archive(state, created_at)), "unsupported_value");
    expect(error.message).toContain("conversations[0].nested.list[0]");
  });
});

function state_naming_the_whole_schema(): Persisted_state {
  return {
    local_storage: { otis_dio_theme: "dark" },
    object_stores: {
      conversations: [
        {
          conversation_id: "c1",
          intent_id: "learn_about",
          created_at: "2026-01-01T00:00:00.000Z",
          conversation_opening: { role: "user", content: "opening" },
          turns: [],
        },
      ],
      conversation_categories: [],
      notebooks: [],
      person_information: [],
      meetings: [],
      custom_styles: [],
      tool_results: [],
    },
  };
}

describe("backup_archive — parse_backup_archive", () => {
  it("answers a state deep-equal to one naming every store of the schema", async () => {
    const state = state_naming_the_whole_schema();
    const parsed = parse_backup_archive(await build_backup_archive(state, new Date("2026-01-01T00:00:00.000Z")));
    expect(parsed.state).toEqual(state);
  });

  it("answers the creation time it was built with", async () => {
    const state = state_naming_the_whole_schema();
    const parsed = parse_backup_archive(await build_backup_archive(state, new Date("2026-01-01T00:00:00.000Z")));
    expect(parsed.created_at).toEqual(new Date("2026-01-01T00:00:00.000Z"));
  });

  it("round-trips the localStorage entries, the records, and the creation time", async () => {
    const state = sample_state();
    const parsed = parse_backup_archive(await build_backup_archive(state, created_at));
    expect(parsed.created_at.getTime()).toBe(created_at.getTime());
    expect(parsed.state.local_storage).toEqual(state.local_storage);
    expect(Object.keys(parsed.state.object_stores).sort()).toEqual(Object.keys(state.object_stores).sort());
    expect(parsed.state.object_stores.conversations).toEqual(state.object_stores.conversations);
    expect(parsed.state.object_stores.notebooks).toEqual([]);
  });

  it("rehydrates a blob with its bytes and media type, alongside the record's other fields", async () => {
    const parsed = parse_backup_archive(await build_backup_archive(sample_state(), created_at));
    const [first, second] = parsed.state.object_stores.custom_styles as Array<Record<string, unknown>>;
    expect(first!.image_blob).toBeInstanceOf(Blob);
    expect((first!.image_blob as Blob).type).toBe("image/png");
    expect(Array.from(await bytes_of(first!.image_blob as Blob))).toEqual(Array.from(png_bytes));
    expect(first!.settings).toEqual({ density: 0.5, layers: [1, 2] });
    expect(Array.from(await bytes_of(second!.image_blob as Blob))).toEqual([9, 9]);
  });

  it("reads only top-level store files and ignores anything else in the archive", () => {
    const parsed = parse_backup_archive(
      archive_with({
        "indexed_db/conversations.json": strToU8("[]"),
        "indexed_db/nested/other.json": strToU8("[]"),
        "readme.txt": strToU8("hello"),
      }),
    );
    expect(Object.keys(parsed.state.object_stores)).toEqual(["conversations"]);
  });

  it("refuses a file that is not a zip", async () => {
    expect_archive_error(await caught(() => parse_backup_archive(strToU8("plain text, not a zip"))), "unreadable");
  });

  it("refuses a zip without a manifest", async () => {
    const error = expect_archive_error(
      await caught(() => parse_backup_archive(zipSync({ "readme.txt": strToU8("x") }))),
      "unreadable",
    );
    expect(error.message).toContain("manifest");
  });

  it("refuses a manifest naming another format", async () => {
    const archive = zipSync({ "manifest.json": manifest_bytes({ format: "other" }), "local_storage.json": strToU8("{}") });
    expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
  });

  it("refuses another format version", async () => {
    const archive = zipSync({
      "manifest.json": manifest_bytes({ format_version: backup_format_version + 1 }),
      "local_storage.json": strToU8("{}"),
    });
    const error = await caught(() => parse_backup_archive(archive));
    expect(error).toBeInstanceOf(Backup_format_version_error);
    expect((error as Backup_format_version_error).archive_version).toBe(backup_format_version + 1);
    expect((error as Backup_format_version_error).supported_version).toBe(backup_format_version);
  });

  it("refuses a manifest whose format version is not a number", async () => {
    const archive = zipSync({
      "manifest.json": manifest_bytes({ format_version: "one" }),
      "local_storage.json": strToU8("{}"),
    });
    expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
  });

  it("refuses a manifest without a valid creation time", async () => {
    const archive = zipSync({ "manifest.json": manifest_bytes({ created_at: "yesterday" }), "local_storage.json": strToU8("{}") });
    expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
  });

  it("refuses an archive missing the localStorage entries file", async () => {
    const archive = zipSync({ "manifest.json": manifest_bytes() });
    expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
  });

  it("refuses a localStorage entry that is not a string", async () => {
    const archive = zipSync({
      "manifest.json": manifest_bytes(),
      "local_storage.json": strToU8(JSON.stringify({ otis_dio_x: [] })),
    });
    expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
  });

  it("refuses a store file that does not hold a list", async () => {
    const archive = archive_with({ "indexed_db/conversations.json": strToU8("{}") });
    expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
  });

  it("refuses a store file that is not valid JSON", async () => {
    const archive = archive_with({ "indexed_db/conversations.json": strToU8("[not json") });
    expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
  });

  it("refuses a record referencing a blob the archive does not carry", async () => {
    const archive = archive_with({
      "indexed_db/custom_styles.json": strToU8(
        JSON.stringify([{ image_blob: { OTIS_blob_reference: "blobs/0001.png", media_type: "image/png" } }]),
      ),
    });
    const error = expect_archive_error(await caught(() => parse_backup_archive(archive)), "unreadable");
    expect(error.message).toContain("blobs/0001.png");
  });
});
