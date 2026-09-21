import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// fileURLToPath is called on the plain string, not on a URL object built with the global URL constructor: under the jsdom test environment that constructor resolves a relative reference against its own fake document location instead of the given file: base, discarding it.
const source_root = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");

interface Forbidden_pattern {
  name: string;
  pattern: RegExp;
}

const forbidden_patterns: readonly Forbidden_pattern[] = [
  { name: "localStorage", pattern: /\blocalStorage\b/ },
  { name: "sessionStorage", pattern: /\bsessionStorage\b/ },
  { name: "indexedDB", pattern: /\bindexedDB\b/ },
  { name: "an IDB type name", pattern: /\bIDB[A-Z]\w*/ },
  { name: "open_thinking_machines_database", pattern: /\bopen_thinking_machines_database\b/ },
  { name: "a Stored_ cast", pattern: /\bas\s+Stored_/ },
];

const seam_path_prefix = "src/storage/seam/";

// Twenty-one files, grouped by the step that removes them from this list.
const allowlist: readonly string[] = [
  // Permanent: src/backup/ enumerates storage at runtime by design, src/diagnostics/ owns the separate log database and the logging flag, src/dev/ holds the reset helper, the dump helpers, and the gallery.
  "src/backup/backup_archive.ts",
  "src/backup/persistence_sweep.ts",
  "src/diagnostics/browser_log_store.ts",
  "src/diagnostics/otis_log.ts",
  "src/dev/meeting_dump_console_helper.ts",
  "src/dev/notebook_dump_console_helper.ts",
  "src/dev/storage_reset_console_helper.ts",
  "src/dev/thinking_visuals_gallery.ts",

  // Removed by Step 2.
  "src/storage/person_information_store.ts",

  // Removed by Step 3.
  "src/storage/conversation_store.ts",

  // Removed by Step 4.
  "src/storage/session_state_store.ts",
  "src/storage/user_store.ts",

  // Removed by Step 5.
  "src/storage/conversation_category_store.ts",
  "src/storage/custom_style_store.ts",
  "src/storage/meeting_store.ts",
  "src/storage/notebook_store.ts",
  "src/storage/technical_config_storage.ts",
  "src/storage/tool_result_store.ts",
  "src/storage/user_database_deletion.ts",

  // Removed by Step 6.
  "src/storage/usage_records_store.ts",

  // Permanent for as long as the schema stays in this module.
  "src/storage/indexed_db.ts",
];

function list_source_files(): string[] {
  return readdirSync(source_root, { recursive: true })
    .map((entry) => entry.toString().replace(/\\/g, "/"))
    .filter((entry) => entry.endsWith(".ts"))
    .map((entry) => `src/${entry}`);
}

function absolute_path_for(file_path: string): string {
  return resolve(source_root, file_path.slice("src/".length));
}

function read_source_text(file_path: string): string {
  return readFileSync(absolute_path_for(file_path), "utf8");
}

function is_comment_line(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*");
}

function matching_lines(text: string, pattern: RegExp): string[] {
  return text
    .split("\n")
    .filter((line) => !is_comment_line(line))
    .filter((line) => pattern.test(line));
}

describe("seam_boundary", () => {
  const source_files = list_source_files();

  it("matches no forbidden pattern outside src/storage/seam/ and outside the allowlist", () => {
    const allowlist_set = new Set(allowlist);
    const violations: string[] = [];
    for (const file_path of source_files) {
      if (file_path.startsWith(seam_path_prefix)) continue;
      if (allowlist_set.has(file_path)) continue;
      const text = read_source_text(file_path);
      for (const forbidden_pattern of forbidden_patterns) {
        for (const line of matching_lines(text, forbidden_pattern.pattern)) {
          violations.push(`${file_path}: ${forbidden_pattern.name} — "${line.trim()}"`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("has every allowlist entry present on disk", () => {
    const source_file_set = new Set(source_files);
    const missing = allowlist.filter((entry) => !source_file_set.has(entry));
    expect(missing).toEqual([]);
  });

  it("has every allowlist entry still matching at least one forbidden pattern", () => {
    const unmatched: string[] = [];
    for (const entry of allowlist) {
      const text = read_source_text(entry);
      const matches_any = forbidden_patterns.some(
        (forbidden_pattern) => matching_lines(text, forbidden_pattern.pattern).length > 0,
      );
      if (!matches_any) unmatched.push(entry);
    }
    expect(unmatched).toEqual([]);
  });
});
