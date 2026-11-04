import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";

/**
 * The archive layout:
 *
 * - `manifest.json` — format name, format version, the database version the records were read at, creation time.
 * - `local_storage.json` — the backed-up localStorage entries, key to raw string.
 * - `indexed_db/<store>.json` — every record of that object store, as JSON.
 * - `blobs/<index>.<extension>` — each Blob found inside a record, stored raw; the record holds a typed reference in its place.
 *
 * A record is walked completely: JSON values pass through, a Blob is externalised, and any other value the structured clone could hold is refused, so a new kind of stored value fails the backup loudly instead of being written out mangled.
 */

export const backup_format_name = "OTIS_backup";
// The format version names the layout and the manifest; the database version the manifest names gives the shapes of the records.
export const backup_format_version = 3;

// The format version written before the manifest named the database version. Its archives hold records of database version 1 or 2, and they count as version 1, which is safe for version 2 as well, since the archive step of version 2 leaves records of that version as they are.
const unversioned_backup_format_version = 2;

// The versions this build reads: its own, and the one written before the manifest named the database version.
const readable_backup_format_versions: readonly number[] = [unversioned_backup_format_version, backup_format_version];

const manifest_path = "manifest.json";
const local_storage_path = "local_storage.json";
const object_store_directory = "indexed_db/";
const object_store_file_extension = ".json";
const blob_directory = "blobs/";
const blob_reference_key = "OTIS_blob_reference";
const fallback_blob_extension = "bin";
const json_indentation = 2;

export interface Backup_manifest {
  format: string;
  format_version: number;
  database_version: number;
  created_at: string;
}

export interface Persisted_state {
  local_storage: Record<string, string>;
  object_stores: Record<string, unknown[]>;
}

export interface Parsed_backup {
  created_at: Date;
  /** The version the manifest names, one of the readable ones. */
  format_version: number;
  /** The database version the records were read at, which gives their shapes. */
  database_version: number;
  state: Persisted_state;
}

interface Blob_reference {
  [blob_reference_key]: string;
  media_type: string;
}

export type Backup_archive_failure = "unreadable" | "unsupported_value";

export class Backup_archive_error extends Error {
  constructor(
    public readonly failure: Backup_archive_failure,
    detail: string,
  ) {
    super(detail);
    this.name = "Backup_archive_error";
  }
}

/** Raised when a well-formed archive names a backup format version other than the one this build reads, which is a different statement from the file not being a backup at all. */
export class Backup_format_version_error extends Error {
  readonly archive_version: number;
  readonly supported_version: number;

  constructor(parts: { archive_version: number; supported_version: number }) {
    super(
      `The archive is written in backup format version ${String(parts.archive_version)} and this build reads backup format version ${String(parts.supported_version)}.`,
    );
    this.name = "Backup_format_version_error";
    this.archive_version = parts.archive_version;
    this.supported_version = parts.supported_version;
  }
}

export async function build_backup_archive(
  state: Persisted_state,
  created_at: Date,
  database_version: number,
): Promise<Uint8Array> {
  const manifest: Backup_manifest = {
    format: backup_format_name,
    format_version: backup_format_version,
    database_version,
    created_at: created_at.toISOString(),
  };
  const blob_sink = create_blob_sink();
  const entries: Zippable = {
    [manifest_path]: strToU8(to_json(manifest)),
    [local_storage_path]: strToU8(to_json(state.local_storage)),
  };
  for (const [store_name, records] of Object.entries(state.object_stores)) {
    const externalised = records.map((record, index) =>
      externalise_blobs(record, `${store_name}[${index}]`, blob_sink),
    );
    entries[object_store_path(store_name)] = strToU8(to_json(externalised));
  }
  for (const { path, blob } of blob_sink.entries) {
    // Images are compressed already; storing them as they are keeps the archive build quick.
    entries[path] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  return zipSync(entries);
}

export function parse_backup_archive(bytes: Uint8Array): Parsed_backup {
  const files = unzip_or_fail(bytes);
  const manifest = read_manifest(files);
  const created_at = new Date(manifest.created_at);
  if (Number.isNaN(created_at.getTime())) throw unreadable("The manifest carries no valid creation time.");

  const local_storage = read_local_storage_entries(files);
  const object_stores: Record<string, unknown[]> = {};
  for (const [path, file_bytes] of Object.entries(files)) {
    const store_name = object_store_name_of(path);
    if (store_name === null) continue;
    const records = parse_json(file_bytes, path);
    if (!Array.isArray(records)) throw unreadable(`${path} does not hold a list of records.`);
    object_stores[store_name] = records.map((record) => rehydrate_blobs(record, files));
  }
  return {
    created_at,
    format_version: manifest.format_version,
    database_version: manifest.database_version,
    state: { local_storage, object_stores },
  };
}

interface Blob_sink {
  entries: Array<{ path: string; blob: Blob }>;
  register(blob: Blob): Blob_reference;
}

function create_blob_sink(): Blob_sink {
  const entries: Array<{ path: string; blob: Blob }> = [];
  return {
    entries,
    register(blob) {
      const path = `${blob_directory}${String(entries.length + 1).padStart(4, "0")}.${blob_file_extension(blob)}`;
      entries.push({ path, blob });
      return { [blob_reference_key]: path, media_type: blob.type };
    },
  };
}

/** Exported for the tests: the walk is where a new kind of stored value would be refused. */
export function externalise_blobs(value: unknown, location: string, sink: Blob_sink): unknown {
  if (is_json_scalar(value)) return value;
  if (value instanceof Blob) return sink.register(value);
  if (Array.isArray(value)) {
    return value.map((item, index) => externalise_blobs(item, `${location}[${index}]`, sink));
  }
  if (is_plain_object(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = externalise_blobs(item, `${location}.${key}`, sink);
    }
    return result;
  }
  throw new Backup_archive_error(
    "unsupported_value",
    `${location} holds a ${describe_value_kind(value)}, which the backup cannot carry.`,
  );
}

function rehydrate_blobs(value: unknown, files: Record<string, Uint8Array>): unknown {
  if (Array.isArray(value)) return value.map((item) => rehydrate_blobs(item, files));
  if (!is_plain_object(value)) return value;
  if (is_blob_reference(value)) {
    const bytes = files[value[blob_reference_key]];
    if (!bytes) throw unreadable(`The archive is missing ${value[blob_reference_key]}.`);
    return new Blob([new Uint8Array(bytes)], { type: value.media_type });
  }
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) result[key] = rehydrate_blobs(item, files);
  return result;
}

function unzip_or_fail(bytes: Uint8Array): Record<string, Uint8Array> {
  try {
    return unzipSync(bytes);
  } catch {
    throw unreadable("The file is not a zip archive.");
  }
}

function read_manifest(files: Record<string, Uint8Array>): Backup_manifest {
  const manifest_bytes = files[manifest_path];
  if (!manifest_bytes) throw unreadable("The archive has no manifest.");
  const manifest = parse_json(manifest_bytes, manifest_path);
  if (!is_plain_object(manifest) || manifest.format !== backup_format_name) {
    throw unreadable("The manifest does not name this backup format.");
  }
  const archive_format_version = manifest.format_version;
  // A manifest naming no number at all is a malformed file rather than an archive from another generation, so the two are separated here and reported differently.
  if (typeof archive_format_version !== "number") throw unreadable("The manifest carries no backup format version.");
  if (!readable_backup_format_versions.includes(archive_format_version)) {
    throw new Backup_format_version_error({
      archive_version: archive_format_version,
      supported_version: backup_format_version,
    });
  }
  const database_version =
    archive_format_version === unversioned_backup_format_version ? 1 : manifest.database_version;
  if (typeof database_version !== "number" || !Number.isInteger(database_version) || database_version < 1) {
    throw unreadable("The manifest carries no database version.");
  }
  if (typeof manifest.created_at !== "string") throw unreadable("The manifest carries no creation time.");
  return {
    format: manifest.format,
    format_version: archive_format_version,
    database_version,
    created_at: manifest.created_at,
  };
}

function read_local_storage_entries(files: Record<string, Uint8Array>): Record<string, string> {
  const entries_bytes = files[local_storage_path];
  if (!entries_bytes) throw unreadable("The archive has no localStorage entries file.");
  const entries = parse_json(entries_bytes, local_storage_path);
  if (!is_plain_object(entries)) throw unreadable(`${local_storage_path} is not a key-to-value object.`);
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (typeof value !== "string") throw unreadable(`${local_storage_path}: ${key} is not a string.`);
    result[key] = value;
  }
  return result;
}

function parse_json(bytes: Uint8Array, path: string): unknown {
  try {
    return JSON.parse(strFromU8(bytes));
  } catch {
    throw unreadable(`${path} is not valid JSON.`);
  }
}

function to_json(value: unknown): string {
  return JSON.stringify(value, null, json_indentation);
}

function object_store_path(store_name: string): string {
  return `${object_store_directory}${store_name}${object_store_file_extension}`;
}

function object_store_name_of(path: string): string | null {
  if (!path.startsWith(object_store_directory) || !path.endsWith(object_store_file_extension)) return null;
  const store_name = path.slice(object_store_directory.length, -object_store_file_extension.length);
  return store_name.length > 0 && !store_name.includes("/") ? store_name : null;
}

function blob_file_extension(blob: Blob): string {
  const subtype = blob.type.split("/")[1] ?? "";
  return /^[a-z0-9]+$/.test(subtype) ? subtype : fallback_blob_extension;
}

function unreadable(detail: string): Backup_archive_error {
  return new Backup_archive_error("unreadable", detail);
}

function is_json_scalar(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function is_plain_object(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function is_blob_reference(value: Record<string, unknown>): value is Record<string, unknown> & Blob_reference {
  return typeof value[blob_reference_key] === "string" && typeof value.media_type === "string";
}

function describe_value_kind(value: unknown): string {
  if (value === null || typeof value !== "object") return typeof value;
  return value.constructor?.name ?? "object";
}
